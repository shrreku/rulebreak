import FirecrawlApp from "@mendable/firecrawl-js";
import { readPartnerEnv } from "./config";

export interface CrawlPolicyResult {
  markdown: string;
  title: string;
  crawlMode: "firecrawl_live" | "local_direct_http";
  crawlBadge: string;
  durationMs: number;
  fallbackReason: string | null;
}

function htmlToCleanMarkdown(html: string): { title: string; markdown: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : "Fetched Policy Page";

  const markdown = html
    .replace(/<script[\s\S]*?<\/script>/gi, "\n")
    .replace(/<style[\s\S]*?<\/style>/gi, "\n")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, "\n")
    .replace(/<(h1|h2|h3|h4)[^>]*>/gi, "\n## ")
    .replace(/<\/(h1|h2|h3|h4|p|div|li|tr|section|article)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { title, markdown };
}

export function assertSafePublicHttpUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid URL: "${rawUrl}". Provide a valid http:// or https:// URL.`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Unsupported protocol "${parsed.protocol}". Only http:// and https:// are allowed.`);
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
    throw new Error(`Refusing to crawl private/loopback host "${host}".`);
  }
  return parsed;
}

export async function crawlUrlWithFirecrawlOrLocal(
  rawUrl: string,
  options?: { apiKeyOverride?: string | null; fetchImpl?: typeof fetch },
): Promise<CrawlPolicyResult> {
  const parsed = assertSafePublicHttpUrl(rawUrl);
  const url = parsed.toString();
  const env = readPartnerEnv();
  const apiKey = options?.apiKeyOverride !== undefined ? options.apiKeyOverride : env.firecrawlApiKey;
  const started = performance.now();

  if (apiKey) {
    const app = new FirecrawlApp({ apiKey });
    const response = await app.scrapeUrl(url, {
      formats: ["markdown"],
      onlyMainContent: true,
    });
    if (!response.success) {
      throw new Error(
        `Firecrawl scrape failed for ${url}: ${response.error || "Unknown Firecrawl error"}`,
      );
    }
    const markdown = (response.markdown ?? "").trim();
    if (!markdown) {
      throw new Error(`Firecrawl returned empty markdown for ${url}.`);
    }
    return {
      markdown: markdown.slice(0, 32_000),
      title: response.metadata?.title?.trim() || parsed.hostname,
      crawlMode: "firecrawl_live",
      crawlBadge: "Live Cloud Partner (Firecrawl)",
      durationMs: Math.max(1, Math.round((performance.now() - started) * 100) / 100),
      fallbackReason: null,
    };
  }

  // Honest direct HTTP fetch fallback ONLY when FIRECRAWL_API_KEY is not configured
  const fetchFn = options?.fetchImpl ?? fetch;
  const res = await fetchFn(url, {
    headers: {
      "User-Agent": "RuleBreakPolicyAuditor/0.1 (+https://buildbreak.sh)",
      Accept: "text/html,text/markdown,text/plain;q=0.9,*/*;q=0.8",
    },
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) {
    throw new Error(
      `Direct HTTP fetch returned ${res.status} for ${url}. Set FIRECRAWL_API_KEY or ANCHORBROWSER_API_KEY to crawl bot-protected or JS-rendered pages.`,
    );
  }
  const contentType = res.headers.get("content-type") ?? "";
  const rawBody = await res.text();
  const parsedBody = contentType.includes("html")
    ? htmlToCleanMarkdown(rawBody)
    : { title: parsed.hostname, markdown: rawBody.trim() };

  if (parsedBody.markdown.length < 30) {
    throw new Error(
      `Page at ${url} yielded insufficient readable text (${parsedBody.markdown.length} chars). Enable Anchor Browser (ANCHORBROWSER_API_KEY) for JS-rendered pages.`,
    );
  }

  return {
    markdown: parsedBody.markdown.slice(0, 32_000),
    title: parsedBody.title,
    crawlMode: "local_direct_http",
    crawlBadge: "Local Verified Fetch (Direct HTTP)",
    durationMs: Math.max(1, Math.round((performance.now() - started) * 100) / 100),
    fallbackReason: "FIRECRAWL_API_KEY not set — used verified direct HTTP fetch.",
  };
}
