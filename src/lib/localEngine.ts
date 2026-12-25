import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export function resolvePythonBinary(): string {
  const custom = process.env.RULEBREAK_PYTHON_BIN?.trim();
  if (custom && fs.existsSync(custom)) {
    return custom;
  }
  const venvPython = path.join(process.cwd(), ".venv", "bin", "python");
  if (fs.existsSync(venvPython)) {
    return venvPython;
  }
  return "python3";
}

export async function runLocalPythonEngine<T>(
  command:
    | "list"
    | "audit"
    | "patch"
    | "drift"
    | "audit_markdown"
    | "test_hallucination",
  stdinPayload?: Record<string, unknown>,
  extraArgs: string[] = [],
): Promise<T> {
  const pyBin = resolvePythonBinary();
  const args = ["-m", "rulebreak_engine.cli", command, ...extraArgs];
  if (stdinPayload) {
    args.push("--stdin-json");
  }

  return await new Promise<T>((resolve, reject) => {
    const child = execFile(
      pyBin,
      args,
      {
        cwd: process.cwd(),
        maxBuffer: 16 * 1024 * 1024,
        timeout: 30_000,
        env: {
          ...process.env,
          PYTHONPATH: [
            path.join(process.cwd(), "engine"),
            process.env.PYTHONPATH ?? "",
          ]
            .filter(Boolean)
            .join(path.delimiter),
        },
      },
      (error, stdout, stderr) => {
        const trimmedOut = (stdout ?? "").trim();
        if (trimmedOut) {
          try {
            const parsed = JSON.parse(trimmedOut) as T & {
              ok?: boolean;
              error?: string;
              error_type?: string;
            };
            if (parsed && typeof parsed === "object" && parsed.ok === false) {
              reject(
                new Error(
                  `${parsed.error_type ?? "EngineError"}: ${parsed.error ?? "Unknown Python engine error"}`,
                ),
              );
              return;
            }
            resolve(parsed);
            return;
          } catch (parseErr) {
            reject(
              new Error(
                `Failed to parse RuleBreak engine JSON: ${String(parseErr)}. stdout=${trimmedOut.slice(0, 300)} stderr=${stderr.slice(0, 300)}`,
              ),
            );
            return;
          }
        }
        if (error) {
          reject(
            new Error(
              `RuleBreak Python engine failed (${error.message}): ${stderr.slice(0, 400)}`,
            ),
          );
          return;
        }
        reject(new Error(`RuleBreak Python engine returned empty output. stderr=${stderr.slice(0, 300)}`));
      },
    );

    if (stdinPayload && child.stdin) {
      child.stdin.write(JSON.stringify(stdinPayload));
      child.stdin.end();
    }
  });
}

export async function probePythonZ3Version(): Promise<{
  available: boolean;
  z3Version: string | null;
}> {
  try {
    const pyBin = resolvePythonBinary();
    const { stdout } = await execFileAsync(
      pyBin,
      ["-c", "import z3; print(z3.get_version_string())"],
      { cwd: process.cwd(), timeout: 8_000 },
    );
    const version = stdout.trim();
    return { available: Boolean(version), z3Version: version || null };
  } catch {
    return { available: false, z3Version: null };
  }
}
