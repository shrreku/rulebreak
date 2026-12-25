import { NextRequest, NextResponse } from "next/server";
import { runLocalPythonEngine } from "@/lib/localEngine";
import { executeWithDaytonaOrLocal } from "@/lib/partners/daytona";
import { reportRuleBreakError, traceRuleBreakSpan } from "@/lib/partners/sentry";
import type { PatchResponseData } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      presetId?: string;
      orderCount?: number;
      seed?: number;
    };
    const presetId = body.presetId || "ecommerce_promo";
    const orderCount = Math.min(25_000, Math.max(100, Number(body.orderCount ?? 10_000)));
    const seed = Number(body.seed ?? 20261225);

    return await traceRuleBreakSpan(
      "rulebreak.patch.unsat",
      "http.server",
      { presetId, orderCount },
      async () => {
        const exec = await executeWithDaytonaOrLocal({
          runLocal: () =>
            runLocalPythonEngine<PatchResponseData>("patch", {
              preset_id: presetId,
              order_count: orderCount,
              seed,
            }),
        });

        const payload: PatchResponseData = {
          ...exec.data,
          execution_mode: exec.executionMode,
          execution_badge: exec.executionBadge,
          fallback_reason: exec.fallbackReason,
        };
        return NextResponse.json(payload);
      },
    );
  } catch (error) {
    reportRuleBreakError(error, { route: "/api/patch" });
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 400 },
    );
  }
}
