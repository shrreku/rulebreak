import { NextResponse } from "next/server";
import { runLocalPythonEngine } from "@/lib/localEngine";
import { reportRuleBreakError } from "@/lib/partners/sentry";
import type { PresetSummary } from "@/lib/types";

export const runtime = "nodejs";

export async function GET() {
  try {
    const res = await runLocalPythonEngine<{
      ok: boolean;
      engine_version: string;
      presets: PresetSummary[];
    }>("list");
    return NextResponse.json(res);
  } catch (error) {
    reportRuleBreakError(error, { route: "/api/presets" });
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    );
  }
}
