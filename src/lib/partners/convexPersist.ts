import { ConvexHttpClient } from "convex/browser";
import { makeFunctionReference } from "convex/server";
import type { AuditResponseData } from "@/lib/types";
import { readPartnerEnv } from "./config";
import { reportRuleBreakError } from "./sentry";

const recordCompletedAuditRef = makeFunctionReference<"mutation">(
  "audits:recordCompletedAudit",
);

/**
 * Persists a completed audit into the configured Convex deployment so connected
 * clients receive real-time `useQuery(audits:listAudits)` updates and verbatim
 * clauses are indexed in `clauses.search_quote`.
 */
export async function persistAuditToConvex(
  payload: AuditResponseData,
): Promise<string | null> {
  const { convexUrl } = readPartnerEnv();
  if (!convexUrl) return null;

  try {
    const client = new ConvexHttpClient(convexUrl);
    const maxExposurePer10k = payload.exploits.reduce(
      (max, e) => Math.max(max, e.exposure_per_10k_orders_usd),
      0,
    );

    const auditId = await client.mutation(recordCompletedAuditRef, {
      presetId: payload.preset_id,
      title: payload.name,
      domain: payload.category,
      sourceUrl: payload.source_url,
      sourceText: payload.source_text,
      executionMode: payload.execution_mode,
      crawlProvider: payload.crawl_mode,
      engineVersion: payload.engine_version,
      v1Code: payload.v1_code,
      verbatimGatePassed: payload.provenance.gate_passed,
      verbatimAccuracy: payload.provenance.verbatim_accuracy,
      totalExposurePer10kUsd: maxExposurePer10k,
      clauses: payload.provenance.clauses.map((c) => ({
        ruleId: c.rule_id,
        title: c.title,
        quote: c.quote,
        mode: c.mode,
        section: c.section,
        spanStart: c.span_start ?? undefined,
        spanEnd: c.span_end ?? undefined,
        verified: c.verified,
        mismatchReason: c.mismatch_reason ?? undefined,
      })),
      exploits: payload.exploits.map((e) => ({
        exploitId: e.exploit_id,
        title: e.title,
        severity: e.severity,
        z3Status: e.z3_status,
        solveMs: e.solve_ms,
        summary: e.summary,
        counterexampleJson: JSON.stringify(e.counterexample_input),
        policyOutputJson: JSON.stringify(e.policy_output),
        economicsJson: JSON.stringify(e.economics),
        triggeredRules: e.triggered_rules,
        exposurePerOrderUsd: e.exposure_per_order_usd,
        exposurePer10kOrdersUsd: e.exposure_per_10k_orders_usd,
        solverEngine: e.solver_engine,
      })),
    });
    return typeof auditId === "string" ? auditId : null;
  } catch (error) {
    reportRuleBreakError(error, {
      stage: "persistAuditToConvex",
      convexUrl,
      title: payload.name,
    });
    return null;
  }
}
