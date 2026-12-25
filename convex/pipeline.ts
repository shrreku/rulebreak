"use node";

import crypto from "node:crypto";
import { v } from "convex/values";
import { action, internalAction, type ActionCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";

/**
 * Live Policy Drift Watch execution in Convex Node actions:
 * Scrapes watched URLs via Firecrawl v2 (or verified direct HTTP fallback),
 * persists immutable Markdown snapshots in Convex File Storage (`ctx.storage`),
 * computes SHA-256 content fingerprints and line-level change summaries against
 * the prior snapshot, and writes reactive status updates back into `watches`.
 */
async function scrapePolicyUrl(url: string): Promise<{
  markdown: string;
  provider: "firecrawl_live" | "local_direct_http";
  durationMs: number;
}> {
  const parsed = new URL(url);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Unsupported watch protocol: ${parsed.protocol}`);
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
    throw new Error(`Refusing to fetch private/loopback host: ${host}`);
  }

  const started = Date.now();

  if (process.env.FIRECRAWL_API_KEY) {
    const res = await fetch("https://api.firecrawl.dev/v2/scrape", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.FIRECRAWL_API_KEY}`,
      },
      body: JSON.stringify({
        url: parsed.toString(),
        formats: ["markdown"],
        onlyMainContent: true,
      }),
    });
    if (!res.ok) {
      throw new Error(`Firecrawl v2 HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
    }
    const body = (await res.json()) as { data?: { markdown?: string } };
    const md = (body?.data?.markdown ?? "").trim();
    if (!md) {
      throw new Error("Firecrawl v2 returned empty markdown payload.");
    }
    return {
      markdown: md.slice(0, 32_000),
      provider: "firecrawl_live",
      durationMs: Math.max(1, Date.now() - started),
    };
  }

  const res = await fetch(parsed.toString(), {
    headers: { "User-Agent": "RuleBreakPolicyWatch/0.2 (+https://buildbreak.sh)" },
  });
  if (!res.ok) {
    throw new Error(
      `Direct HTTP fetch returned ${res.status}. Configure FIRECRAWL_API_KEY in Convex env for Firecrawl v2.`,
    );
  }
  const html = await res.text();
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();

  return {
    markdown: stripped.slice(0, 32_000),
    provider: "local_direct_http",
    durationMs: Math.max(1, Date.now() - started),
  };
}

function normalizeForHash(markdown: string): string {
  return markdown
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join("\n");
}

function summarizeLineDelta(prevText: string, nextText: string): {
  added: number;
  removed: number;
  sampleAdded: string[];
} {
  const prevLines = new Set(normalizeForHash(prevText).split("\n"));
  const nextLines = normalizeForHash(nextText).split("\n");
  const nextSet = new Set(nextLines);
  const addedLines = nextLines.filter((ln) => !prevLines.has(ln));
  const removedCount = Array.from(prevLines).filter((ln) => !nextSet.has(ln)).length;
  return {
    added: addedLines.length,
    removed: removedCount,
    sampleAdded: addedLines.slice(0, 3),
  };
}

interface WatchCheckResult {
  ok: boolean;
  status: "unchanged" | "drift_safe" | "drift_regression" | "error";
  summary: string;
  hash?: string;
  charCount?: number;
  crawlProvider?: "firecrawl_live" | "local_direct_http";
}

async function executeWatchCheck(
  ctx: ActionCtx,
  watch: Doc<"watches">,
): Promise<WatchCheckResult> {
  try {
    const scraped = await scrapePolicyUrl(watch.url);
    const normalized = normalizeForHash(scraped.markdown);
    const sha256 = crypto.createHash("sha256").update(normalized).digest("hex");
    const shortHash = sha256.slice(0, 12);
    const providerLabel =
      scraped.provider === "firecrawl_live" ? "Firecrawl v2" : "Direct HTTP";

    const snapshotStorageId = await ctx.storage.store(
      new Blob([scraped.markdown], { type: "text/markdown; charset=utf-8" }),
    );

    if (!watch.lastBaselineHash) {
      const summary = `Baseline snapshot locked via ${providerLabel} (${scraped.markdown.length.toLocaleString()} chars, sha256:${shortHash}) in ${scraped.durationMs} ms.`;
      await ctx.runMutation(internal.watches.recordWatchCheckResult, {
        watchId: watch._id,
        status: "unchanged",
        baselineHash: sha256,
        summary,
        snapshotStorageId,
        crawlProvider: scraped.provider,
        charCount: scraped.markdown.length,
      });
      return {
        ok: true,
        status: "unchanged" as const,
        hash: shortHash,
        charCount: scraped.markdown.length,
        crawlProvider: scraped.provider,
        summary,
      };
    }

    if (watch.lastBaselineHash === sha256) {
      const summary = `No drift detected via ${providerLabel} (sha256:${shortHash} unchanged, ${scraped.durationMs} ms).`;
      await ctx.runMutation(internal.watches.recordWatchCheckResult, {
        watchId: watch._id,
        status: "unchanged",
        baselineHash: sha256,
        summary,
        snapshotStorageId,
        crawlProvider: scraped.provider,
        charCount: scraped.markdown.length,
      });
      return {
        ok: true,
        status: "unchanged" as const,
        hash: shortHash,
        charCount: scraped.markdown.length,
        crawlProvider: scraped.provider,
        summary,
      };
    }

    // Content hash changed — diff against the prior snapshot stored in Convex ctx.storage
    let deltaDetail = `hash changed ${watch.lastBaselineHash.slice(0, 8)} → ${shortHash}`;
    let flipsJson: string | undefined;
    if (watch.lastSnapshotStorageId) {
      const prevBlob = await ctx.storage.get(watch.lastSnapshotStorageId);
      if (prevBlob) {
        const prevText = await prevBlob.text();
        const delta = summarizeLineDelta(prevText, scraped.markdown);
        deltaDetail = `+${delta.added} / -${delta.removed} lines changed (${watch.lastBaselineHash.slice(0, 8)} → ${shortHash})`;
        flipsJson = JSON.stringify(delta);
      }
    }

    const summary = `Policy drift detected via ${providerLabel}: ${deltaDetail}. Stored new snapshot (${scraped.durationMs} ms).`;
    await ctx.runMutation(internal.watches.recordWatchCheckResult, {
      watchId: watch._id,
      status: "drift_safe",
      baselineHash: sha256,
      summary,
      flipsJson,
      snapshotStorageId,
      crawlProvider: scraped.provider,
      charCount: scraped.markdown.length,
    });
    return {
      ok: true,
      status: "drift_safe" as const,
      hash: shortHash,
      charCount: scraped.markdown.length,
      crawlProvider: scraped.provider,
      summary,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await ctx.runMutation(internal.watches.recordWatchCheckResult, {
      watchId: watch._id,
      status: "error",
      summary: `Check failed: ${message}`,
    });
    return {
      ok: false,
      status: "error" as const,
      summary: `Check failed: ${message}`,
    };
  }
}

/** Public action invoked by the UI "Check drift now" button. */
export const checkWatchNow = action({
  args: { watchId: v.id("watches") },
  handler: async (ctx, args): Promise<WatchCheckResult> => {
    const watch: Doc<"watches"> | null = await ctx.runQuery(
      internal.watches.getWatchInternal,
      { watchId: args.watchId },
    );
    if (!watch) {
      throw new Error(`Watch ${args.watchId} not found.`);
    }
    return await executeWatchCheck(ctx, watch);
  },
});

/** Scheduled immediately by `watches:createWatch` to capture the initial Firecrawl baseline. */
export const runSingleWatchCheck = internalAction({
  args: { watchId: v.id("watches") },
  handler: async (ctx, args): Promise<void> => {
    const watch: Doc<"watches"> | null = await ctx.runQuery(
      internal.watches.getWatchInternal,
      { watchId: args.watchId },
    );
    if (!watch || !watch.active) return;
    await executeWatchCheck(ctx, watch);
  },
});

/** Invoked every 6 hours by `convex/crons.ts` across all active watches. */
export const runScheduledDriftChecks = internalAction({
  args: {},
  handler: async (ctx): Promise<void> => {
    const activeWatches: Doc<"watches">[] = await ctx.runQuery(
      internal.watches.listActiveWatchesInternal,
      {},
    );
    for (const watch of activeWatches) {
      await executeWatchCheck(ctx, watch);
    }
  },
});
