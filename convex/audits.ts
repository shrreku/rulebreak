import { v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import type { Id } from "./_generated/dataModel";

export const listAudits = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = Math.min(30, Math.max(1, args.limit ?? 12));
    return await ctx.db
      .query("audits")
      .withIndex("by_createdAt")
      .order("desc")
      .take(limit);
  },
});

export const getAuditDetail = query({
  args: { auditId: v.id("audits") },
  handler: async (ctx, args) => {
    const audit = await ctx.db.get("audits", args.auditId);
    if (!audit) return null;

    const [clauses, exploits, patches, events] = await Promise.all([
      ctx.db
        .query("clauses")
        .withIndex("by_audit", (q) => q.eq("auditId", args.auditId))
        .take(50),
      ctx.db
        .query("exploits")
        .withIndex("by_audit", (q) => q.eq("auditId", args.auditId))
        .take(20),
      ctx.db
        .query("patches")
        .withIndex("by_audit", (q) => q.eq("auditId", args.auditId))
        .take(10),
      ctx.db
        .query("events")
        .withIndex("by_audit_time", (q) => q.eq("auditId", args.auditId))
        .order("asc")
        .take(50),
    ]);

    const sourceArtifactUrl = audit.sourceStorageId
      ? await ctx.storage.getUrl(audit.sourceStorageId)
      : null;

    const latestPatch = patches.length > 0 ? patches[patches.length - 1] : null;
    const proofBundleUrl = latestPatch?.proofBundleStorageId
      ? await ctx.storage.getUrl(latestPatch.proofBundleStorageId)
      : null;

    return {
      audit,
      clauses,
      exploits,
      patch: latestPatch,
      events,
      sourceArtifactUrl,
      proofBundleUrl,
    };
  },
});

export const searchClauses = query({
  args: {
    searchTerm: v.string(),
    auditId: v.optional(v.id("audits")),
    domain: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const term = args.searchTerm.trim();
    if (!term) return [];

    const hits = await ctx.db
      .query("clauses")
      .withSearchIndex("search_quote", (q) => {
        let builder = q.search("quote", term);
        if (args.auditId) {
          builder = builder.eq("auditId", args.auditId);
        }
        if (args.domain) {
          builder = builder.eq("domain", args.domain);
        }
        return builder;
      })
      .take(20);

    const uniqueAuditIds = Array.from(new Set(hits.map((h) => h.auditId)));
    const auditPairs = await Promise.all(
      uniqueAuditIds.map(async (id) => [id, await ctx.db.get("audits", id)] as const),
    );
    const auditMap = new Map(auditPairs);

    return hits.map((c) => {
      const parent = auditMap.get(c.auditId);
      return {
        ...c,
        auditTitle: parent?.title ?? "Policy Audit",
        auditSourceUrl: parent?.sourceUrl ?? "",
        auditStatus: parent?.status ?? "exploits_found",
      };
    });
  },
});

/**
 * Persists a completed Z3 SMT audit (preset or live URL) into Convex tables and
 * stores the verbatim source policy snapshot in Convex file storage (`ctx.storage`).
 */
export const recordCompletedAudit = mutation({
  args: {
    presetId: v.optional(v.string()),
    title: v.string(),
    domain: v.string(),
    domainLabel: v.optional(v.string()),
    compilerBadge: v.optional(v.string()),
    sourceUrl: v.string(),
    sourceText: v.string(),
    executionMode: v.union(
      v.literal("live_cloud_daytona"),
      v.literal("local_verified_z3"),
    ),
    crawlProvider: v.union(
      v.literal("preset"),
      v.literal("firecrawl_live"),
      v.literal("anchorbrowser_live"),
      v.literal("local_direct_http"),
    ),
    engineVersion: v.string(),
    v1Code: v.string(),
    verbatimGatePassed: v.boolean(),
    verbatimAccuracy: v.number(),
    totalExposurePer10kUsd: v.number(),
    clauses: v.array(
      v.object({
        ruleId: v.string(),
        title: v.string(),
        quote: v.string(),
        mode: v.union(v.literal("deterministic"), v.literal("escalate")),
        section: v.string(),
        spanStart: v.optional(v.number()),
        spanEnd: v.optional(v.number()),
        verified: v.boolean(),
        mismatchReason: v.optional(v.string()),
      }),
    ),
    exploits: v.array(
      v.object({
        exploitId: v.string(),
        title: v.string(),
        severity: v.union(
          v.literal("CRITICAL"),
          v.literal("HIGH"),
          v.literal("MEDIUM"),
        ),
        z3Status: v.string(),
        solveMs: v.number(),
        summary: v.string(),
        counterexampleJson: v.string(),
        policyOutputJson: v.string(),
        economicsJson: v.string(),
        triggeredRules: v.array(v.string()),
        exposurePerOrderUsd: v.number(),
        exposurePer10kOrdersUsd: v.number(),
        solverEngine: v.string(),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const sourceStorageId = await ctx.storage.store(
      new Blob([args.sourceText], { type: "text/markdown; charset=utf-8" }),
    );

    const auditId = await ctx.db.insert("audits", {
      presetId: args.presetId,
      title: args.title,
      domain: args.domain,
      domainLabel: args.domainLabel,
      compilerBadge: args.compilerBadge,
      sourceUrl: args.sourceUrl,
      sourceText: args.sourceText.slice(0, 16_000),
      sourceStorageId,
      status: args.exploits.length > 0 ? "exploits_found" : "verified_safe",
      executionMode: args.executionMode,
      crawlProvider: args.crawlProvider,
      engineVersion: args.engineVersion,
      v1Code: args.v1Code.slice(0, 16_000),
      verbatimGatePassed: args.verbatimGatePassed,
      verbatimAccuracy: args.verbatimAccuracy,
      totalExposurePer10kUsd: args.totalExposurePer10kUsd,
      createdAt: now,
      updatedAt: now,
    });

    for (const c of args.clauses.slice(0, 25)) {
      await ctx.db.insert("clauses", {
        auditId,
        domain: args.domain,
        ...c,
      });
    }

    for (const exp of args.exploits.slice(0, 10)) {
      await ctx.db.insert("exploits", {
        auditId,
        ...exp,
        createdAt: now,
      });
    }

    await ctx.db.insert("events", {
      auditId,
      stage: "z3_exploit",
      status: "completed",
      partner:
        args.executionMode === "live_cloud_daytona" ? "Daytona" : "RuleBreak Z3",
      modeLabel:
        args.executionMode === "live_cloud_daytona"
          ? "Live Cloud Sandbox"
          : "Local Verified Engine (Z3)",
      durationMs: args.exploits[0]?.solveMs,
      message:
        args.exploits.length > 0
          ? `Proved ${args.exploits.length} loophole(s) — max $${args.totalExposurePer10kUsd.toLocaleString()} per 10k orders`
          : "Audit verified clean with zero stacking loopholes",
      createdAt: now,
    });

    const sourceArtifactUrl = await ctx.storage.getUrl(sourceStorageId);
    return { auditId, sourceStorageId, sourceArtifactUrl };
  },
});

/**
 * Persists a completed Auto-Patch (v2 rule code, UNSAT proofs, 10k shadow replay)
 * and atomically writes the verifiable JSON proof bundle to Convex file storage (`ctx.storage`).
 */
export const recordCompletedPatch = mutation({
  args: {
    auditId: v.optional(v.id("audits")),
    presetId: v.optional(v.string()),
    v2Text: v.string(),
    v2Code: v.string(),
    codeDiff: v.string(),
    patchSummary: v.array(v.string()),
    allUnsat: v.boolean(),
    solveMs: v.number(),
    invariantsPassed: v.number(),
    invariantsTotal: v.number(),
    proofsJson: v.string(),
    replayOrderCount: v.number(),
    replayElapsedMs: v.number(),
    v1TotalExposureUsd: v.number(),
    v2TotalExposureUsd: v.number(),
    netSavingsUsd: v.number(),
    replayDetailsJson: v.string(),
    proofBundleJson: v.string(),
    executionPartner: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    let targetAuditId: Id<"audits"> | null = args.auditId ?? null;

    if (targetAuditId) {
      const existing = await ctx.db.get("audits", targetAuditId);
      if (!existing) targetAuditId = null;
    }

    if (!targetAuditId && args.presetId) {
      const latestForPreset = await ctx.db
        .query("audits")
        .withIndex("by_preset", (q) => q.eq("presetId", args.presetId))
        .order("desc")
        .first();
      targetAuditId = latestForPreset?._id ?? null;
    }

    if (!targetAuditId) {
      const latestAny = await ctx.db
        .query("audits")
        .withIndex("by_createdAt")
        .order("desc")
        .first();
      targetAuditId = latestAny?._id ?? null;
    }

    if (!targetAuditId) {
      throw new Error("No persisted audit found to attach patch proof bundle.");
    }

    const now = Date.now();
    const proofBundleStorageId = await ctx.storage.store(
      new Blob([args.proofBundleJson], {
        type: "application/json; charset=utf-8",
      }),
    );

    const patchId = await ctx.db.insert("patches", {
      auditId: targetAuditId,
      v2Text: args.v2Text.slice(0, 16_000),
      v2Code: args.v2Code.slice(0, 16_000),
      codeDiff: args.codeDiff.slice(0, 16_000),
      patchSummary: args.patchSummary,
      allUnsat: args.allUnsat,
      solveMs: args.solveMs,
      invariantsPassed: args.invariantsPassed,
      invariantsTotal: args.invariantsTotal,
      proofsJson: args.proofsJson,
      replayOrderCount: args.replayOrderCount,
      replayElapsedMs: args.replayElapsedMs,
      v1TotalExposureUsd: args.v1TotalExposureUsd,
      v2TotalExposureUsd: args.v2TotalExposureUsd,
      netSavingsUsd: args.netSavingsUsd,
      replayDetailsJson: args.replayDetailsJson,
      proofBundleStorageId,
      createdAt: now,
    });

    await ctx.db.patch("audits", targetAuditId, {
      status: args.allUnsat ? "verified_safe" : "exploits_found",
      updatedAt: now,
    });

    await ctx.db.insert("events", {
      auditId: targetAuditId,
      stage: "patch_unsat",
      status: args.allUnsat ? "completed" : "failed",
      partner: args.executionPartner ?? "Daytona",
      modeLabel: `${args.invariantsPassed}/${args.invariantsTotal} UNSAT`,
      durationMs: args.solveMs,
      message: `Persisted v2 patch + proof bundle to Convex Storage — $${args.netSavingsUsd.toLocaleString()} saved across ${args.replayOrderCount.toLocaleString()} replayed orders.`,
      createdAt: now,
    });

    const proofBundleUrl = await ctx.storage.getUrl(proofBundleStorageId);
    return {
      patchId,
      auditId: targetAuditId,
      proofBundleStorageId,
      proofBundleUrl,
    };
  },
});

export const ingestExternalProof = internalMutation({
  args: {
    auditId: v.id("audits"),
    stage: v.union(v.literal("z3_exploit"), v.literal("patch_unsat")),
    message: v.string(),
    durationMs: v.number(),
    partner: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("events", {
      auditId: args.auditId,
      stage: args.stage,
      status: "completed",
      partner: args.partner,
      modeLabel: "Live Cloud Partner (Webhook)",
      durationMs: args.durationMs,
      message: args.message,
      createdAt: Date.now(),
    });
  },
});
