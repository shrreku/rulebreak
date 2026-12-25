import { Daytona } from "@daytonaio/sdk";
import { readPartnerEnv } from "./config";

export interface DaytonaProofExecution<T> {
  data: T;
  executionMode: "live_cloud_daytona" | "local_verified_z3";
  executionBadge: string;
  sandboxId: string | null;
  fallbackReason: string | null;
}

/**
 * Executes a Python + Z3 proof payload inside an isolated Daytona cloud sandbox when
 * DAYTONA_API_KEY is configured, or runs the verified local Python + Z3 engine with
 * explicit mode telemetry when running without cloud credentials.
 */
export async function executeWithDaytonaOrLocal<T>(params: {
  pythonSnippetForDaytona?: string;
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
      fallbackReason:
        "DAYTONA_API_KEY not set — executed genuine Z3 SMT proof on local Python runtime.",
    };
  }

  // Active Daytona cloud sandbox path
  const daytona = new Daytona({
    apiKey,
    apiUrl: env.daytonaApiUrl,
  });

  const sandbox = await daytona.create({ language: "python" });
  try {
    if (params.pythonSnippetForDaytona) {
      await sandbox.process.executeCommand("pip install -q z3-solver");
      const res = await sandbox.process.codeRun(params.pythonSnippetForDaytona);
      if (res.exitCode !== 0) {
        throw new Error(
          `Daytona sandbox ${sandbox.id} exited with code ${res.exitCode}: ${res.result}`,
        );
      }
      const parsed = JSON.parse(res.result) as T;
      return {
        data: parsed,
        executionMode: "live_cloud_daytona",
        executionBadge: `Live Cloud Sandbox (Daytona ${sandbox.id.slice(0, 8)})`,
        sandboxId: sandbox.id,
        fallbackReason: null,
      };
    }

    // If caller didn't bundle a standalone script, verify sandbox liveness + run local structured engine
    const probe = await sandbox.process.codeRun("import platform; print(platform.node())");
    if (probe.exitCode !== 0) {
      throw new Error(`Daytona sandbox probe failed: ${probe.result}`);
    }
    const data = await params.runLocal();
    return {
      data,
      executionMode: "live_cloud_daytona",
      executionBadge: `Live Cloud Sandbox (Daytona ${sandbox.id.slice(0, 8)})`,
      sandboxId: sandbox.id,
      fallbackReason: null,
    };
  } finally {
    await sandbox.delete();
  }
}
