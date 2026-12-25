import { NextRequest, NextResponse } from "next/server";
import { runLocalPythonEngine } from "@/lib/localEngine";
import { executeWithDaytonaOrLocal } from "@/lib/partners/daytona";
import { reportRuleBreakError, traceRuleBreakSpan } from "@/lib/partners/sentry";
import type { DriftResponseData } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      presetId?: string;
      direction?: "regression" | "remediation";
    };
    const presetId = body.presetId || "ecommerce_promo";
    const direction = body.direction === "remediation" ? "remediation" : "regression";

    return await traceRuleBreakSpan(
      "rulebreak.drift.diff",
      "http.server",
      { presetId, direction },
      async () => {
        const driftPayload = {
          preset_id: presetId,
          direction,
        };
        const exec = await executeWithDaytonaOrLocal({
          command: "drift",
          stdinPayload: driftPayload,
          runLocal: () =>
            runLocalPythonEngine<DriftResponseData>("drift", driftPayload),
        });

        const payload: DriftResponseData = {
          ...exec.data,
          execution_mode: exec.executionMode,
          execution_badge: exec.executionBadge,
        };
        return NextResponse.json(payload);
      },
    );
  } catch (error) {
    reportRuleBreakError(error, { route: "/api/drift" });
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 400 },
    );
  }
}
