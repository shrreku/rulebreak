import { describe, expect, it, vi } from "vitest";
import { buildRuntimeStatus, type PartnerEnvConfig } from "../config";
import { assertSafePublicHttpUrl, crawlUrlWithFirecrawlOrLocal } from "../firecrawl";
import { fetchDynamicPageWithAnchorBrowser } from "../anchorbrowser";
import { executeWithDaytonaOrLocal } from "../daytona";

const EMPTY_ENV: PartnerEnvConfig = {
  convexUrl: null,
  convexDeployment: null,
  firecrawlApiKey: null,
  daytonaApiKey: null,
  daytonaApiUrl: "https://app.daytona.io/api",
  anchorBrowserApiKey: null,
  workosApiKey: null,
  workosClientId: null,
  workosRedirectUri: "http://localhost:3000/api/auth/callback",
  sentryDsn: null,
};

describe("Partner transparency and anti-silent-bug contracts", () => {
  it("explicitly labels Local Verified Engine (Z3) when cloud keys are absent", () => {
    const status = buildRuntimeStatus(true, "5.5.0", EMPTY_ENV);
    expect(status.overallMode).toBe("local_verified_z3");
    expect(status.overallBadge).toBe("Local Verified Engine (Z3)");
    expect(status.partners.every((p) => p.mode !== "live_cloud")).toBe(true);
  });

  it("labels loopback anonymous Convex URL honestly as Local Convex Backend, not Live Cloud", () => {
    const status = buildRuntimeStatus(true, "5.5.0", {
      ...EMPTY_ENV,
      convexUrl: "http://127.0.0.1:3210",
      convexDeployment: "anonymous:anonymous-rulebreak",
      daytonaApiKey: "dtn_live_test",
    });
    const convex = status.partners.find((p) => p.id === "convex");
    const daytona = status.partners.find((p) => p.id === "daytona");
    expect(convex?.mode).toBe("local_verified");
    expect(convex?.badgeText).toBe("Local Convex Backend");
    expect(daytona?.mode).toBe("live_cloud");
    expect(status.overallBadge).toContain("1/6 Cloud");
  });

  it("flips cleanly to Live Partner Mode when all cloud keys are provided", () => {
    const status = buildRuntimeStatus(true, "5.5.0", {
      ...EMPTY_ENV,
      convexUrl: "https://rulebreak.convex.cloud",
      convexDeployment: "prod:rulebreak",
      firecrawlApiKey: "fc-test",
      daytonaApiKey: "dt-test",
      anchorBrowserApiKey: "ab-test",
      workosApiKey: "sk_test",
      workosClientId: "client_test",
      sentryDsn: "https://abc@sentry.io/123",
    });
    expect(status.overallMode).toBe("live_cloud_partner");
    expect(status.partners.every((p) => p.mode === "live_cloud")).toBe(true);
  });

  it("rejects private/loopback/non-http URLs loudly (SSRF boundary)", () => {
    expect(() => assertSafePublicHttpUrl("http://127.0.0.1:8080/admin")).toThrow(
      /private\/loopback/i,
    );
    expect(() => assertSafePublicHttpUrl("http://169.254.169.254/latest")).toThrow(
      /private\/loopback/i,
    );
    expect(() => assertSafePublicHttpUrl("file:///etc/passwd")).toThrow(
      /Unsupported protocol/i,
    );
    expect(() => assertSafePublicHttpUrl("not-a-url")).toThrow(/Invalid URL/i);
    expect(assertSafePublicHttpUrl("https://example.com/pricing").hostname).toBe(
      "example.com",
    );
  });

  it("records explicit fallback reason when Firecrawl key is absent and uses direct HTTP", async () => {
    const mockFetch = vi.fn(async () => {
      return new Response(
        "<html><head><title>Pricing</title></head><body><p>Use WELCOME20 for 20% off orders over $100 with free shipping.</p></body></html>",
        { status: 200, headers: { "content-type": "text/html" } },
      );
    }) as unknown as typeof fetch;

    const res = await crawlUrlWithFirecrawlOrLocal("https://acme.example/pricing", {
      apiKeyOverride: null,
      fetchImpl: mockFetch,
    });
    expect(res.crawlMode).toBe("local_direct_http");
    expect(res.crawlBadge).toContain("Local Verified Fetch");
    expect(res.fallbackReason).toContain("FIRECRAWL_API_KEY");
    expect(res.markdown).toContain("WELCOME20");
    expect(res.durationMs).toBeGreaterThan(0);
  });

  it("fails loudly when direct HTTP fetch returns 403 instead of silently faking content", async () => {
    const mockFetch = vi.fn(async () => new Response("Forbidden", { status: 403 })) as unknown as typeof fetch;
    await expect(
      crawlUrlWithFirecrawlOrLocal("https://protected.example/pricing", {
        apiKeyOverride: null,
        fetchImpl: mockFetch,
      }),
    ).rejects.toThrow(/Direct HTTP fetch returned 403/);
  });

  it("records explicit fallback from Anchor Browser when ANCHORBROWSER_API_KEY is unset", async () => {
    const mockFetch = vi.fn(async () => {
      return new Response("Promo terms: 30% discount + $50 credit on $150 orders.", {
        status: 200,
        headers: { "content-type": "text/plain" },
      });
    }) as unknown as typeof fetch;

    const res = await fetchDynamicPageWithAnchorBrowser("https://spa.example/terms", {
      apiKeyOverride: null,
      fetchImpl: mockFetch,
    });
    expect(res.crawlMode).toBe("local_direct_http");
    expect(res.fallbackReason).toContain("ANCHORBROWSER_API_KEY");
  });

  it("records explicit local_verified_z3 telemetry when DAYTONA_API_KEY is absent", async () => {
    const ran = await executeWithDaytonaOrLocal({
      apiKeyOverride: null,
      runLocal: async () => ({ proved: true }),
    });
    expect(ran.executionMode).toBe("local_verified_z3");
    expect(ran.executionBadge).toBe("Local Verified Engine (Z3)");
    expect(ran.fallbackReason).toContain("DAYTONA_API_KEY");
    expect(ran.data.proved).toBe(true);
  });
});
