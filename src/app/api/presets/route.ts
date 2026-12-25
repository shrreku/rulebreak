import { NextResponse } from "next/server";
import { runLocalPythonEngine } from "@/lib/localEngine";
import { executeWithDaytonaOrLocal } from "@/lib/partners/daytona";
import { reportRuleBreakError } from "@/lib/partners/sentry";
import type { PresetSummary } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET() {
  try {
    const exec = await executeWithDaytonaOrLocal<{
      ok: boolean;
      engine_version: string;
      presets: PresetSummary[];
    }>({
      command: "list",
      runLocal: () =>
        runLocalPythonEngine<{
          ok: boolean;
          engine_version: string;
          presets: PresetSummary[];
        }>("list"),
    });
    return NextResponse.json({
      ...exec.data,
      execution_mode: exec.executionMode,
      execution_badge: exec.executionBadge,
    });
  } catch (error) {
    reportRuleBreakError(error, { route: "/api/presets" });
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    );
  }
}
