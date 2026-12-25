import Anchorbrowser from "anchorbrowser";
import { readPartnerEnv } from "./config";
import { assertSafePublicHttpUrl, crawlUrlWithFirecrawlOrLocal } from "./firecrawl";

export interface AnchorCrawlResult {
  markdown: string;
  title: string;
  crawlMode: "anchorbrowser_live" | "firecrawl_live" | "local_direct_http";
  crawlBadge: string;
  durationMs: number;
  fallbackReason: string | null;
}

/**
 * Fetches JS-rendered dynamic pricing/checkout pages using Anchor Browser cloud Chromium.
 * When ANCHORBROWSER_API_KEY is unset, explicitly delegates to Firecrawl/local HTTP and
 * records the exact fallback reason — never silently pretending to be Anchor Browser.
 */
export async function fetchDynamicPageWithAnchorBrowser(
  rawUrl: string,
  options?: { apiKeyOverride?: string | null; fetchImpl?: typeof fetch },
): Promise<AnchorCrawlResult> {
  const parsed = assertSafePublicHttpUrl(rawUrl);
  const url = parsed.toString();
  const env = readPartnerEnv();
  const apiKey =
    options?.apiKeyOverride !== undefined
      ? options.apiKeyOverride
      : env.anchorBrowserApiKey;

  if (!apiKey) {
    const fallback = await crawlUrlWithFirecrawlOrLocal(url, {
      fetchImpl: options?.fetchImpl,
    });
    return {
      ...fallback,
      fallbackReason:
        "ANCHORBROWSER_API_KEY not set — fell back from cloud Chromium JS rendering to " +
        fallback.crawlBadge +
        ".",
    };
  }

  const started = performance.now();
  const client = new Anchorbrowser({ apiKey });
  const markdown = await client.tools.fetchWebpage({
    url,
    format: "markdown",
  });

  if (!markdown || markdown.trim().length < 20) {
    throw new Error(`Anchor Browser returned empty rendered content for ${url}.`);
  }

  return {
    markdown: markdown.trim().slice(0, 32_000),
    title: parsed.hostname,
    crawlMode: "anchorbrowser_live",
    crawlBadge: "Live Cloud Partner (Anchor Browser)",
    durationMs: Math.max(1, Math.round((performance.now() - started) * 100) / 100),
    fallbackReason: null,
  };
}
