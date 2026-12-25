import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  audits: defineTable({
    presetId: v.optional(v.string()),
    title: v.string(),
    domain: v.string(),
    domainLabel: v.optional(v.string()),
    compilerBadge: v.optional(v.string()),
    sourceUrl: v.string(),
    sourceText: v.string(),
    sourceStorageId: v.optional(v.id("_storage")),
    status: v.union(
      v.literal("queued"),
      v.literal("crawling"),
      v.literal("compiling"),
      v.literal("proving"),
      v.literal("exploits_found"),
      v.literal("patching"),
      v.literal("verified_safe"),
      v.literal("failed"),
    ),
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
    engineVersion: v.optional(v.string()),
    v1Code: v.optional(v.string()),
    verbatimGatePassed: v.boolean(),
    verbatimAccuracy: v.number(),
    totalExposurePer10kUsd: v.number(),
    errorMessage: v.optional(v.string()),
    ownerSubject: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_createdAt", ["createdAt"])
    .index("by_preset", ["presetId", "createdAt"])
    .index("by_owner", ["ownerSubject", "createdAt"]),

  clauses: defineTable({
    auditId: v.id("audits"),
    domain: v.string(),
    ruleId: v.string(),
    title: v.string(),
    quote: v.string(),
    mode: v.union(v.literal("deterministic"), v.literal("escalate")),
    section: v.string(),
    spanStart: v.optional(v.number()),
    spanEnd: v.optional(v.number()),
    verified: v.boolean(),
    mismatchReason: v.optional(v.string()),
  })
    .index("by_audit", ["auditId"])
    .searchIndex("search_quote", {
      searchField: "quote",
      filterFields: ["auditId", "domain"],
    }),

  exploits: defineTable({
    auditId: v.id("audits"),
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
    createdAt: v.number(),
  }).index("by_audit", ["auditId"]),

  patches: defineTable({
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
    createdAt: v.number(),
  }).index("by_audit", ["auditId"]),

  watches: defineTable({
    title: v.string(),
    url: v.string(),
    presetId: v.optional(v.string()),
    intervalMinutes: v.number(),
    active: v.boolean(),
    ownerSubject: v.optional(v.string()),
    lastCheckedAt: v.optional(v.number()),
    lastStatus: v.union(
      v.literal("pending"),
      v.literal("unchanged"),
      v.literal("drift_safe"),
      v.literal("drift_regression"),
      v.literal("error"),
    ),
    lastBaselineHash: v.optional(v.string()),
    lastDriftSummary: v.optional(v.string()),
    lastDriftFlipsJson: v.optional(v.string()),
    lastSnapshotStorageId: v.optional(v.id("_storage")),
    lastCrawlProvider: v.optional(v.string()),
    lastCharCount: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_createdAt", ["createdAt"])
    .index("by_url", ["url"])
    .index("by_active", ["active", "lastCheckedAt"])
    .index("by_owner", ["ownerSubject", "createdAt"]),

  events: defineTable({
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
    createdAt: v.number(),
  }).index("by_audit_time", ["auditId", "createdAt"]),
});
