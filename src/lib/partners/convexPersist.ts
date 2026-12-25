import { ConvexHttpClient } from "convex/browser";
import { makeFunctionReference } from "convex/server";
import type { AuditResponseData, PatchResponseData } from "@/lib/types";
import { readPartnerEnv } from "./config";
import { reportRuleBreakError } from "./sentry";

const recordCompletedAuditRef = makeFunctionReference<"mutation">(
  "audits:recordCompletedAudit",
);

const recordCompletedPatchRef = makeFunctionReference<"mutation">(
  "audits:recordCompletedPatch",
);

export interface PersistedAuditReceipt {
  auditId: string | null;
  sourceArtifactUrl: string | null;
}

export interface PersistedPatchReceipt {
  patchId: string | null;
  auditId: string | null;
  proofBundleUrl: string | null;
}

/**
 * Persists a completed audit into Convex tables + `ctx.storage` so connected clients
 * receive live `useQuery(audits:listAudits)` updates and verbatim clauses become
 * searchable through `clauses.search_quote`.
 */
export async function persistAuditToConvex(
  payload: AuditResponseData,
): Promise<PersistedAuditReceipt> {
  const { convexUrl } = readPartnerEnv();
  if (!convexUrl) return { auditId: null, sourceArtifactUrl: null };

  try {
    const client = new ConvexHttpClient(convexUrl);
    const maxExposurePer10k = payload.exploits.reduce(
      (max, e) => Math.max(max, e.exposure_per_10k_orders_usd),
      0,
    );

    const res = (await client.mutation(recordCompletedAuditRef, {
      presetId: payload.preset_id,
      title: payload.name,
      domain: payload.domain_label ?? payload.category,
      domainLabel: payload.domain_label,
      compilerBadge: payload.compiler_badge,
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
    })) as
      | string
      | { auditId?: string; sourceArtifactUrl?: string | null }
      | null;

    if (typeof res === "string") {
      return { auditId: res, sourceArtifactUrl: null };
    }
    return {
      auditId: typeof res?.auditId === "string" ? res.auditId : null,
      sourceArtifactUrl:
        typeof res?.sourceArtifactUrl === "string" ? res.sourceArtifactUrl : null,
    };
  } catch (error) {
    reportRuleBreakError(error, {
      stage: "persistAuditToConvex",
      convexUrl,
      title: payload.name,
    });
    return { auditId: null, sourceArtifactUrl: null };
  }
}

/**
 * Persists a completed v2 auto-patch + UNSAT proofs + 10k shadow replay into the
 * Convex `patches` table and writes the downloadable JSON proof bundle to `ctx.storage`.
 */
export async function persistPatchToConvex(
  patch: PatchResponseData,
  auditId?: string | null,
): Promise<PersistedPatchReceipt> {
  const { convexUrl } = readPartnerEnv();
  if (!convexUrl) {
    return { patchId: null, auditId: auditId ?? null, proofBundleUrl: null };
  }

  try {
    const client = new ConvexHttpClient(convexUrl);
    const proofBundle = {
      schema_version: "rulebreak-proof-bundle-v1",
      generated_at: new Date().toISOString(),
      preset_id: patch.preset_id,
      engine_version: patch.engine_version,
      execution_mode: patch.execution_mode,
      execution_badge: patch.execution_badge,
      patch_summary: patch.patch_summary,
      patch_verification: patch.patch_verification,
      replay_10k: patch.replay_10k,
      v2_provenance: patch.v2_provenance,
      code_diff: patch.code_diff,
      v2_code: patch.v2_code,
    };

    const res = (await client.mutation(recordCompletedPatchRef, {
      auditId: auditId || undefined,
      presetId: patch.preset_id,
      v2Text: patch.v2_text,
      v2Code: patch.v2_code,
      codeDiff: patch.code_diff,
      patchSummary: patch.patch_summary,
      allUnsat: patch.patch_verification.all_unsat,
      solveMs: patch.patch_verification.solve_ms,
      invariantsPassed: patch.patch_verification.invariants_passed,
      invariantsTotal: patch.patch_verification.invariants_total,
      proofsJson: JSON.stringify(patch.patch_verification.proofs),
      replayOrderCount: patch.replay_10k.order_count,
      replayElapsedMs: patch.replay_10k.elapsed_ms,
      v1TotalExposureUsd: patch.replay_10k.v1_total_exposure_usd,
      v2TotalExposureUsd: patch.replay_10k.v2_total_exposure_usd,
      netSavingsUsd: patch.replay_10k.net_savings_usd,
      replayDetailsJson: JSON.stringify(patch.replay_10k),
      proofBundleJson: JSON.stringify(proofBundle, null, 2),
      executionPartner:
        patch.execution_mode === "live_cloud_daytona" ? "Daytona" : "RuleBreak Z3",
    })) as {
      patchId?: string;
      auditId?: string;
      proofBundleUrl?: string | null;
    } | null;

    return {
      patchId: typeof res?.patchId === "string" ? res.patchId : null,
      auditId: typeof res?.auditId === "string" ? res.auditId : (auditId ?? null),
      proofBundleUrl:
        typeof res?.proofBundleUrl === "string" ? res.proofBundleUrl : null,
    };
  } catch (error) {
    reportRuleBreakError(error, {
      stage: "persistPatchToConvex",
      convexUrl,
      presetId: patch.preset_id,
    });
    return { patchId: null, auditId: auditId ?? null, proofBundleUrl: null };
  }
}
