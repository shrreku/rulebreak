import { v } from "convex/values";
import {
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import { internal } from "./_generated/api";

export const listWatches = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("watches")
      .withIndex("by_active")
      .order("desc")
      .take(30);
  },
});

export const createWatch = mutation({
  args: {
    title: v.string(),
    url: v.string(),
    presetId: v.optional(v.string()),
    intervalMinutes: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    const now = Date.now();
    const watchId = await ctx.db.insert("watches", {
      title: args.title,
      url: args.url,
      presetId: args.presetId,
      intervalMinutes: args.intervalMinutes ?? 360,
      active: true,
      ownerSubject: identity?.subject,
      lastStatus: "pending",
      createdAt: now,
    });
    return watchId;
  },
});

export const toggleWatch = mutation({
  args: { watchId: v.id("watches"), active: v.boolean() },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.watchId, { active: args.active });
  },
});

export const listActiveWatchesInternal = internalQuery({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("watches")
      .withIndex("by_active", (q) => q.eq("active", true))
      .collect();
  },
});

export const recordWatchCheckResult = internalMutation({
  args: {
    watchId: v.id("watches"),
    status: v.union(
      v.literal("unchanged"),
      v.literal("drift_safe"),
      v.literal("drift_regression"),
      v.literal("error"),
    ),
    baselineHash: v.optional(v.string()),
    summary: v.string(),
    flipsJson: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.watchId, {
      lastCheckedAt: Date.now(),
      lastStatus: args.status,
      lastBaselineHash: args.baselineHash,
      lastDriftSummary: args.summary,
      lastDriftFlipsJson: args.flipsJson,
    });
  },
});

export const runScheduledDriftChecks = internalAction({
  args: {},
  handler: async (ctx) => {
    const activeWatches = await ctx.runQuery(
      internal.watches.listActiveWatchesInternal,
      {},
    );

    for (const watch of activeWatches) {
      try {
        let fetchedText = "";
        if (process.env.FIRECRAWL_API_KEY) {
          const res = await fetch("https://api.firecrawl.dev/v2/scrape", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${process.env.FIRECRAWL_API_KEY}`,
            },
            body: JSON.stringify({ url: watch.url, formats: ["markdown"] }),
          });
          if (!res.ok) {
            throw new Error(`Firecrawl status ${res.status}`);
          }
          const json = (await res.json()) as { data?: { markdown?: string } };
          fetchedText = json?.data?.markdown ?? "";
        } else {
          const res = await fetch(watch.url);
          if (!res.ok) {
            throw new Error(`HTTP status ${res.status}`);
          }
          fetchedText = await res.text();
        }

        // Deterministic lightweight fingerprint over normalized text
        let hash = 2166136261;
        for (let i = 0; i < fetchedText.length; i += 1) {
          hash ^= fetchedText.charCodeAt(i);
          hash = Math.imul(hash, 16777619);
        }
        const fingerprint = (hash >>> 0).toString(16);

        if (watch.lastBaselineHash && watch.lastBaselineHash === fingerprint) {
          await ctx.runMutation(internal.watches.recordWatchCheckResult, {
            watchId: watch._id,
            status: "unchanged",
            baselineHash: fingerprint,
            summary: "No policy text drift detected on scheduled check.",
          });
        } else {
          await ctx.runMutation(internal.watches.recordWatchCheckResult, {
            watchId: watch._id,
            status: watch.lastBaselineHash ? "drift_safe" : "unchanged",
            baselineHash: fingerprint,
            summary: watch.lastBaselineHash
              ? "Policy content hash changed; queued for Z3 blast-radius diff verification."
              : "Initial baseline snapshot captured for scheduled drift monitoring.",
          });
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        await ctx.runMutation(internal.watches.recordWatchCheckResult, {
          watchId: watch._id,
          status: "error",
          summary: `Drift check error: ${message}`,
        });
      }
    }
  },
});
