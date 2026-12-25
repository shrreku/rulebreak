import { v } from "convex/values";
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import { internal } from "./_generated/api";

export const listAudits = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = Math.min(50, Math.max(1, args.limit ?? 20));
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
    const audit = await ctx.db.get(args.auditId);
    if (!audit) return null;

    const [clauses, exploits, patches, events] = await Promise.all([
      ctx.db
        .query("clauses")
        .withIndex("by_audit", (q) => q.eq("auditId", args.auditId))
        .collect(),
      ctx.db
        .query("exploits")
        .withIndex("by_audit", (q) => q.eq("auditId", args.auditId))
        .collect(),
      ctx.db
        .query("patches")
        .withIndex("by_audit", (q) => q.eq("auditId", args.auditId))
        .collect(),
      ctx.db
        .query("events")
        .withIndex("by_audit_time", (q) => q.eq("auditId", args.auditId))
        .order("asc")
        .collect(),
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

    return await ctx.db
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
      .take(25);
  },
});

export const startAudit = mutation({
  args: {
    presetId: v.optional(v.string()),
    title: v.string(),
    domain: v.string(),
    sourceUrl: v.string(),
    useAnchorBrowser: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    const now = Date.now();
    const auditId = await ctx.db.insert("audits", {
      presetId: args.presetId,
      title: args.title,
      domain: args.domain,
      sourceUrl: args.sourceUrl,
      sourceText: "",
      status: "queued",
      executionMode: "local_verified_z3",
      crawlProvider: args.presetId
        ? "preset"
        : args.useAnchorBrowser
          ? "anchorbrowser_live"
          : "firecrawl_live",
      verbatimGatePassed: false,
      verbatimAccuracy: 0,
      totalExposurePer10kUsd: 0,
      ownerSubject: identity?.subject,
      createdAt: now,
      updatedAt: now,
    });

    await ctx.db.insert("events", {
      auditId,
      stage: "crawl",
      status: "started",
      partner: args.presetId
        ? "Convex"
        : args.useAnchorBrowser
          ? "Anchor Browser"
          : "Firecrawl",
      modeLabel: "Convex Scheduled Pipeline",
      message: `Queued audit for ${args.sourceUrl}`,
      createdAt: now,
    });

    await ctx.scheduler.runAfter(0, internal.pipeline.executeAuditPipeline, {
      auditId,
      presetId: args.presetId,
      sourceUrl: args.sourceUrl,
      useAnchorBrowser: Boolean(args.useAnchorBrowser),
    });

    return auditId;
  },
});

export const triggerPatch = mutation({
  args: { auditId: v.id("audits") },
  handler: async (ctx, args) => {
    const audit = await ctx.db.get(args.auditId);
    if (!audit) {
      throw new Error(`Audit ${args.auditId} not found`);
    }
    const now = Date.now();
    await ctx.db.patch(args.auditId, {
      status: "patching",
      updatedAt: now,
    });
    await ctx.db.insert("events", {
      auditId: args.auditId,
      stage: "patch_unsat",
      status: "started",
      partner: "Daytona",
      modeLabel: "Convex Scheduled Pipeline",
      message: "Dispatching v2 auto-patch UNSAT prover & 10,000-order replay",
      createdAt: now,
    });
    await ctx.scheduler.runAfter(0, internal.pipeline.executePatchPipeline, {
      auditId: args.auditId,
    });
    return { scheduled: true };
  },
});

export const getAuditInternal = internalQuery({
  args: { auditId: v.id("audits") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.auditId);
  },
});

export const recordStageEvent = internalMutation({
  args: {
    auditId: v.id("audits"),
    stage: v.union(
      v.literal("crawl"),
      v.literal("compile_provenance"),
      v.literal("z3_exploit"),
      v.literal("patch_unsat"),
      v.literal("drift_watch"),
      v.literal("error"),
    ),
    status: v.union(
      v.literal("started"),
      v.literal("completed"),
      v.literal("failed"),
    ),
    partner: v.string(),
    modeLabel: v.string(),
    durationMs: v.optional(v.number()),
    message: v.string(),
    nextAuditStatus: v.optional(
      v.union(
        v.literal("queued"),
        v.literal("crawling"),
        v.literal("compiling"),
        v.literal("proving"),
        v.literal("exploits_found"),
        v.literal("patching"),
        v.literal("verified_safe"),
        v.literal("failed"),
      ),
    ),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    await ctx.db.insert("events", {
      auditId: args.auditId,
      stage: args.stage,
      status: args.status,
      partner: args.partner,
      modeLabel: args.modeLabel,
      durationMs: args.durationMs,
      message: args.message,
      createdAt: now,
    });
    if (args.nextAuditStatus) {
      await ctx.db.patch(args.auditId, {
        status: args.nextAuditStatus,
        updatedAt: now,
        ...(args.nextAuditStatus === "failed"
          ? { errorMessage: args.message }
          : {}),
      });
    }
  },
});

export const storeAuditResults = internalMutation({
  args: {
    auditId: v.id("audits"),
    sourceText: v.string(),
    sourceStorageId: v.optional(v.id("_storage")),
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
    const audit = await ctx.db.get(args.auditId);
    if (!audit) throw new Error(`Audit ${args.auditId} missing`);
    const now = Date.now();

    await ctx.db.patch(args.auditId, {
      sourceText: args.sourceText,
      sourceStorageId: args.sourceStorageId,
      executionMode: args.executionMode,
      crawlProvider: args.crawlProvider,
      engineVersion: args.engineVersion,
      v1Code: args.v1Code,
      verbatimGatePassed: args.verbatimGatePassed,
      verbatimAccuracy: args.verbatimAccuracy,
      totalExposurePer10kUsd: args.totalExposurePer10kUsd,
      status: args.exploits.length > 0 ? "exploits_found" : "verified_safe",
      updatedAt: now,
    });

    for (const c of args.clauses) {
      await ctx.db.insert("clauses", {
        auditId: args.auditId,
        domain: audit.domain,
        ...c,
      });
    }

    for (const exp of args.exploits) {
      await ctx.db.insert("exploits", {
        auditId: args.auditId,
        ...exp,
        createdAt: now,
      });
    }
  },
});

export const storePatchResults = internalMutation({
  args: {
    auditId: v.id("audits"),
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
    proofBundleStorageId: v.optional(v.id("_storage")),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    await ctx.db.insert("patches", {
      auditId: args.auditId,
      v2Text: args.v2Text,
      v2Code: args.v2Code,
      codeDiff: args.codeDiff,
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
      proofBundleStorageId: args.proofBundleStorageId,
      createdAt: now,
    });

    await ctx.db.patch(args.auditId, {
      status: args.allUnsat ? "verified_safe" : "exploits_found",
      updatedAt: now,
    });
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

/**
 * Persists a completed Z3 SMT audit (preset or live URL) into Convex tables so
 * `audits:listAudits` streams live updates to connected clients via `useQuery`
 * and verbatim clauses become searchable via `clauses.search_quote`.
 */
export const recordCompletedAudit = mutation({
  args: {
    presetId: v.optional(v.string()),
    title: v.string(),
    domain: v.string(),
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
    const auditId = await ctx.db.insert("audits", {
      presetId: args.presetId,
      title: args.title,
      domain: args.domain,
      sourceUrl: args.sourceUrl,
      sourceText: args.sourceText.slice(0, 16_000),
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
          : "Audit completed with zero negative-margin exploits",
      createdAt: now,
    });

    return auditId;
  },
});
