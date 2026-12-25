import { v } from "convex/values";
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import { internal } from "./_generated/api";

function assertPublicWatchUrl(raw: string): string {
  const trimmed = raw.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Invalid watch URL: "${trimmed}"`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Watch URL must use http:// or https://");
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "0.0.0.0" ||
    host.endsWith(".local") ||
    host.startsWith("169.254.") ||
    host.startsWith("10.") ||
    host.startsWith("192.168.")
  ) {
    throw new Error(`Cannot watch private or loopback host "${host}"`);
  }
  return parsed.toString();
}

export const listWatches = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db
      .query("watches")
      .withIndex("by_createdAt")
      .order("desc")
      .take(20);

    return await Promise.all(
      rows.map(async (w) => ({
        ...w,
        snapshotUrl: w.lastSnapshotStorageId
          ? await ctx.storage.getUrl(w.lastSnapshotStorageId)
          : null,
      })),
    );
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
    const normalizedUrl = assertPublicWatchUrl(args.url);
    const identity = await ctx.auth.getUserIdentity();
    const now = Date.now();

    // Avoid duplicate rows for the same URL: reactivate & schedule an immediate check
    const existing = await ctx.db
      .query("watches")
      .withIndex("by_url", (q) => q.eq("url", normalizedUrl))
      .first();

    let watchId = existing?._id;
    if (existing) {
      await ctx.db.patch("watches", existing._id, {
        title: args.title.trim() || existing.title,
        active: true,
        intervalMinutes: args.intervalMinutes ?? existing.intervalMinutes,
      });
    } else {
      watchId = await ctx.db.insert("watches", {
        title: args.title.trim() || new URL(normalizedUrl).hostname,
        url: normalizedUrl,
        presetId: args.presetId,
        intervalMinutes: args.intervalMinutes ?? 360,
        active: true,
        ownerSubject: identity?.subject,
        lastStatus: "pending",
        createdAt: now,
      });
    }

    if (watchId) {
      await ctx.scheduler.runAfter(0, internal.pipeline.runSingleWatchCheck, {
        watchId,
      });
    }

    return watchId;
  },
});

export const toggleWatch = mutation({
  args: { watchId: v.id("watches"), active: v.boolean() },
  handler: async (ctx, args) => {
    await ctx.db.patch("watches", args.watchId, { active: args.active });
  },
});

export const deleteWatch = mutation({
  args: { watchId: v.id("watches") },
  handler: async (ctx, args) => {
    await ctx.db.delete("watches", args.watchId);
  },
});

export const getWatchInternal = internalQuery({
  args: { watchId: v.id("watches") },
  handler: async (ctx, args) => {
    return await ctx.db.get("watches", args.watchId);
  },
});

export const listActiveWatchesInternal = internalQuery({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("watches")
      .withIndex("by_active", (q) => q.eq("active", true))
      .take(50);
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
    snapshotStorageId: v.optional(v.id("_storage")),
    crawlProvider: v.optional(v.string()),
    charCount: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch("watches", args.watchId, {
      lastCheckedAt: Date.now(),
      lastStatus: args.status,
      ...(args.baselineHash !== undefined
        ? { lastBaselineHash: args.baselineHash }
        : {}),
      lastDriftSummary: args.summary,
      ...(args.flipsJson !== undefined
        ? { lastDriftFlipsJson: args.flipsJson }
        : {}),
      ...(args.snapshotStorageId !== undefined
        ? { lastSnapshotStorageId: args.snapshotStorageId }
        : {}),
      ...(args.crawlProvider !== undefined
        ? { lastCrawlProvider: args.crawlProvider }
        : {}),
      ...(args.charCount !== undefined ? { lastCharCount: args.charCount } : {}),
    });
  },
});
