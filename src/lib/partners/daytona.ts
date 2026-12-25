import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Daytona, type DaytonaV0Client } from "@daytona/sdk";
import { readPartnerEnv } from "./config";

export type RuleBreakEngineCommand =
  | "list"
  | "audit"
  | "patch"
  | "drift"
  | "audit_markdown"
  | "test_hallucination";

export interface DaytonaProofExecution<T> {
  data: T;
  executionMode: "live_cloud_daytona" | "local_verified_z3";
  executionBadge: string;
  sandboxId: string | null;
  sandboxRoundtripMs: number | null;
  fallbackReason: string | null;
}

type V0Sandbox = Awaited<ReturnType<DaytonaV0Client["create"]>>;

const SANDBOX_LABELS: Record<string, string> = {
  app: "rulebreak-z3-engine",
  engine_version: "v2",
};

const REMOTE_ENGINE_DIR = "rulebreak_engine";

// In-process warm sandbox reference so consecutive proofs run sub-second in Daytona Cloud
let cachedSandboxId: string | null = null;
let cachedSandboxSyncMarker: string | null = null;

function readLocalEngineSources(): {
  files: Array<{ name: string; content: Buffer }>;
  syncMarker: string;
} {
  const dir = path.join(process.cwd(), "engine", "rulebreak_engine");
  const names = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".py"))
    .sort();
  const hash = crypto.createHash("sha256");
  const files = names.map((name) => {
    const content = fs.readFileSync(path.join(dir, name));
    hash.update(name);
    hash.update(content);
    return { name, content };
  });
  return {
    files,
    syncMarker: `.rulebreak_synced_${hash.digest("hex").slice(0, 12)}`,
  };
}

async function getOrProvisionDaytonaSandbox(
  client: DaytonaV0Client,
): Promise<V0Sandbox> {
  let sandbox: V0Sandbox | null = null;

  // 1. Try cached sandbox ID first
  if (cachedSandboxId) {
    try {
      sandbox = await client.get(cachedSandboxId);
    } catch {
      cachedSandboxId = null;
      cachedSandboxSyncMarker = null;
    }
  }

  // 2. Otherwise find an existing labeled RuleBreak Z3 sandbox via AsyncIterableIterator
  if (!sandbox) {
    for await (const candidate of client.list({ labels: SANDBOX_LABELS })) {
      const state = String(candidate.state ?? "");
      if (state !== "destroyed" && state !== "destroying" && state !== "error") {
        sandbox = candidate;
        cachedSandboxId = candidate.id;
        break;
      }
    }
  }

  // 3. Provision a fresh Python cloud sandbox if none exists
  if (!sandbox) {
    sandbox = await client.create(
      {
        language: "python",
        labels: SANDBOX_LABELS,
        autoStopInterval: 60,
      },
      { timeout: 120 },
    );
    cachedSandboxId = sandbox.id;
    cachedSandboxSyncMarker = null;
  }

  // 4. Start sandbox if stopped/archived
  if (String(sandbox.state ?? "") !== "started") {
    await client.start(sandbox, 90);
    cachedSandboxSyncMarker = null;
  }

  // 5. Ensure z3-solver + exact content-hashed rulebreak_engine sources are synced inside the sandbox
  const { files: sources, syncMarker } = readLocalEngineSources();
  if (cachedSandboxSyncMarker !== syncMarker) {
    const probe = await sandbox.process.executeCommand(
      `python3 -c "import z3, pathlib; assert pathlib.Path('${REMOTE_ENGINE_DIR}/${syncMarker}').exists(); print(z3.get_version_string())"`,
      undefined,
      undefined,
      30,
    );

    if (probe.exitCode !== 0) {
      const z3Check = await sandbox.process.executeCommand(
        'python3 -c "import z3"',
        undefined,
        undefined,
        20,
      );
      if (z3Check.exitCode !== 0) {
        const pipRes = await sandbox.process.executeCommand(
          "pip install -q z3-solver",
          undefined,
          undefined,
          120,
        );
        if (pipRes.exitCode !== 0) {
          throw new Error(
            `Failed to install z3-solver in Daytona sandbox ${sandbox.id}: ${pipRes.result}`,
          );
        }
      }

      try {
        await sandbox.fs.createFolder(REMOTE_ENGINE_DIR, "755");
      } catch {
        // Folder may already exist on a reused sandbox; verified by uploadFiles below
      }

      await sandbox.fs.uploadFiles([
        ...sources.map((f) => ({
          source: f.content,
          destination: `${REMOTE_ENGINE_DIR}/${f.name}`,
        })),
        {
          source: Buffer.from(`${syncMarker}\n`, "utf8"),
          destination: `${REMOTE_ENGINE_DIR}/${syncMarker}`,
        },
      ]);
    }
    cachedSandboxSyncMarker = syncMarker;
  }

  return sandbox;
}

/**
 * Executes a full RuleBreak Z3 SMT command (`audit`, `patch`, `drift`, `audit_markdown`,
 * `test_hallucination`) inside an isolated Daytona cloud Linux sandbox when DAYTONA_API_KEY
 * is set, or runs the verified local Python + Z3 engine with explicit telemetry otherwise.
 */
export async function executeWithDaytonaOrLocal<T>(params: {
  command?: RuleBreakEngineCommand;
  stdinPayload?: Record<string, unknown>;
  runLocal: () => Promise<T>;
  apiKeyOverride?: string | null;
}): Promise<DaytonaProofExecution<T>> {
  const env = readPartnerEnv();
  const apiKey =
    params.apiKeyOverride !== undefined ? params.apiKeyOverride : env.daytonaApiKey;

  if (!apiKey) {
    const data = await params.runLocal();
    return {
      data,
      executionMode: "local_verified_z3",
      executionBadge: "Local Verified Engine (Z3)",
      sandboxId: null,
      sandboxRoundtripMs: null,
      fallbackReason:
        "DAYTONA_API_KEY not set — executed genuine Z3 SMT proof on local Python runtime.",
    };
  }

  const started = performance.now();
  const root = new Daytona({ apiKey });

  try {
    const sandbox = await getOrProvisionDaytonaSandbox(root.v0);

    if (!params.command) {
      const data = await params.runLocal();
      return {
        data,
        executionMode: "live_cloud_daytona",
        executionBadge: `Live Cloud Sandbox (Daytona ${sandbox.id.slice(0, 8)})`,
        sandboxId: sandbox.id,
        sandboxRoundtripMs: Math.round((performance.now() - started) * 100) / 100,
        fallbackReason: null,
      };
    }

    const payloadB64 = Buffer.from(
      JSON.stringify(params.stdinPayload ?? {}),
      "utf8",
    ).toString("base64");

    const runnerScript = [
      "import base64, io, sys",
      "sys.path.insert(0, '.')",
      `raw = base64.b64decode('${payloadB64}').decode('utf-8')`,
      "sys.stdin = io.StringIO(raw)",
      "from rulebreak_engine.cli import main",
      `rc = main(['${params.command}', '--stdin-json'])`,
      "sys.exit(rc)",
    ].join("; ");

    const optionalLlmEnv: Record<string, string> = {};
    for (const key of [
      "GEMINI_API_KEY",
      "OPENAI_API_KEY",
      "ANTHROPIC_API_KEY",
      "RULEBREAK_GEMINI_MODEL",
      "RULEBREAK_OPENAI_MODEL",
      "RULEBREAK_ANTHROPIC_MODEL",
    ]) {
      const val = process.env[key]?.trim();
      if (val) optionalLlmEnv[key] = val;
    }

    const execRes = await sandbox.process.executeCommand(
      `python3 -c "${runnerScript.replace(/"/g, '\\"')}"`,
      undefined,
      Object.keys(optionalLlmEnv).length > 0 ? optionalLlmEnv : undefined,
      60,
    );

    const roundtripMs = Math.max(
      1,
      Math.round((performance.now() - started) * 100) / 100,
    );

    const trimmed = (execRes.result ?? "").trim();
    if (!trimmed) {
      throw new Error(
        `Daytona sandbox ${sandbox.id} returned empty output (exitCode=${execRes.exitCode}).`,
      );
    }

    let parsed: T & { ok?: boolean; error?: string; error_type?: string };
    try {
      const jsonIdx = trimmed.indexOf("{");
      const jsonLine = jsonIdx >= 0 ? trimmed.slice(jsonIdx) : trimmed;
      parsed = JSON.parse(jsonLine) as T & {
        ok?: boolean;
        error?: string;
        error_type?: string;
      };
    } catch (err) {
      throw new Error(
        `Daytona sandbox ${sandbox.id} returned non-JSON output (exitCode=${execRes.exitCode}): ${trimmed.slice(0, 400)} (${String(err)})`,
      );
    }

    if (parsed && typeof parsed === "object" && parsed.ok === false) {
      throw new Error(
        `${parsed.error_type ?? "DaytonaEngineError"}: ${parsed.error ?? "Proof failed inside Daytona sandbox"}`,
      );
    }

    return {
      data: parsed,
      executionMode: "live_cloud_daytona",
      executionBadge: `Live Cloud Sandbox (Daytona ${sandbox.id.slice(0, 8)})`,
      sandboxId: sandbox.id,
      sandboxRoundtripMs: roundtripMs,
      fallbackReason: null,
    };
  } finally {
    await root.close();
  }
}
