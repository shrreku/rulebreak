import { NextRequest, NextResponse } from "next/server";
import { runLocalPythonEngine } from "@/lib/localEngine";
import { persistPatchToConvex } from "@/lib/partners/convexPersist";
import { executeWithDaytonaOrLocal } from "@/lib/partners/daytona";
import { reportRuleBreakError, traceRuleBreakSpan } from "@/lib/partners/sentry";
import type { PatchResponseData } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      presetId?: string;
      auditId?: string | null;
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
        const patchPayload = {
          preset_id: presetId,
          order_count: orderCount,
          seed,
        };
        const exec = await executeWithDaytonaOrLocal({
          command: "patch",
          stdinPayload: patchPayload,
          runLocal: () =>
            runLocalPythonEngine<PatchResponseData>("patch", patchPayload),
        });

        const payload: PatchResponseData = {
          ...exec.data,
          execution_mode: exec.executionMode,
          execution_badge: exec.executionBadge,
          fallback_reason: exec.fallbackReason,
        };

        const persisted = await persistPatchToConvex(payload, body.auditId ?? null);
        payload.convex_patch_id = persisted.patchId;
        payload.convex_audit_id = persisted.auditId;
        payload.proof_bundle_url = persisted.proofBundleUrl;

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
