import type { PartnerStatusItem, RuntimeStatusResponse } from "@/lib/types";

export interface PartnerEnvConfig {
  convexUrl: string | null;
  convexDeployment: string | null;
  firecrawlApiKey: string | null;
  daytonaApiKey: string | null;
  daytonaApiUrl: string;
  anchorBrowserApiKey: string | null;
  workosApiKey: string | null;
  workosClientId: string | null;
  workosRedirectUri: string;
  sentryDsn: string | null;
}

function cleanEnv(key: string): string | null {
  const val = process.env[key];
  if (!val || !val.trim()) return null;
  return val.trim();
}

export function readPartnerEnv(): PartnerEnvConfig {
  return {
    convexUrl: cleanEnv("NEXT_PUBLIC_CONVEX_URL"),
    convexDeployment: cleanEnv("CONVEX_DEPLOYMENT"),
    firecrawlApiKey: cleanEnv("FIRECRAWL_API_KEY"),
    daytonaApiKey: cleanEnv("DAYTONA_API_KEY"),
    daytonaApiUrl: cleanEnv("DAYTONA_API_URL") ?? "https://app.daytona.io/api",
    anchorBrowserApiKey: cleanEnv("ANCHORBROWSER_API_KEY"),
    workosApiKey: cleanEnv("WORKOS_API_KEY"),
    workosClientId: cleanEnv("WORKOS_CLIENT_ID"),
    workosRedirectUri:
      cleanEnv("WORKOS_REDIRECT_URI") ?? "http://localhost:3000/api/auth/callback",
    sentryDsn: cleanEnv("SENTRY_DSN") ?? cleanEnv("NEXT_PUBLIC_SENTRY_DSN"),
  };
}

function isLoopbackUrl(raw: string | null): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    return (
      u.hostname === "127.0.0.1" ||
      u.hostname === "localhost" ||
      u.hostname === "::1"
    );
  } catch {
    return false;
  }
}

export function buildPartnerStatusList(
  env: PartnerEnvConfig = readPartnerEnv(),
): PartnerStatusItem[] {
  const convexLocalDev = Boolean(env.convexUrl) && isLoopbackUrl(env.convexUrl);
  const convexLive = Boolean(env.convexUrl) && !convexLocalDev;
  const firecrawlLive = Boolean(env.firecrawlApiKey);
  const daytonaLive = Boolean(env.daytonaApiKey);
  const anchorLive = Boolean(env.anchorBrowserApiKey);
  const workosLive = Boolean(env.workosApiKey && env.workosClientId);
  const sentryLive = Boolean(env.sentryDsn);

  return [
    {
      id: "convex",
      name: "Convex",
      role: "Reactive pipeline state, verbatim clause searchIndex, crons & storage",
      mode: convexLive ? "live_cloud" : "local_verified",
      badgeText: convexLive
        ? "Live Cloud Partner"
        : convexLocalDev
          ? "Local Convex Backend"
          : "Local Reactive Store",
      envVars: ["NEXT_PUBLIC_CONVEX_URL", "CONVEX_DEPLOYMENT"],
      configuredEnvVars: [
        ...(env.convexUrl ? ["NEXT_PUBLIC_CONVEX_URL"] : []),
        ...(env.convexDeployment ? ["CONVEX_DEPLOYMENT"] : []),
      ],
      docsUrl: "https://docs.convex.dev",
      note: convexLive
        ? "Connected to live Convex cloud deployment via ConvexReactClient."
        : convexLocalDev
          ? "Connected to local anonymous Convex dev backend (127.0.0.1). Run `npx convex deploy` with a Convex account to bind a public *.convex.cloud deployment."
          : "Convex schema, crons, searchIndex & actions are ready in convex/. Run `npx convex dev` to bind NEXT_PUBLIC_CONVEX_URL.",
    },
    {
      id: "daytona",
      name: "Daytona",
      role: "Isolated cloud Python + Z3 SMT sandbox execution",
      mode: daytonaLive ? "live_cloud" : "local_verified",
      badgeText: daytonaLive ? "Live Cloud Sandbox" : "Local Verified Engine (Z3)",
      envVars: ["DAYTONA_API_KEY", "DAYTONA_API_URL"],
      configuredEnvVars: env.daytonaApiKey ? ["DAYTONA_API_KEY"] : [],
      docsUrl: "https://www.daytona.io/docs",
      note: daytonaLive
        ? "Executing Z3 SMT proofs inside isolated Daytona cloud sandboxes."
        : "Running genuine local Python + Z3 SMT proofs via .venv. Add DAYTONA_API_KEY to offload proofs to cloud sandboxes.",
    },
    {
      id: "firecrawl",
      name: "Firecrawl",
      role: "Live URL -> clean Markdown policy crawling",
      mode: firecrawlLive ? "live_cloud" : "local_verified",
      badgeText: firecrawlLive ? "Live Cloud Crawler" : "Local Verified HTTP Fetch",
      envVars: ["FIRECRAWL_API_KEY"],
      configuredEnvVars: env.firecrawlApiKey ? ["FIRECRAWL_API_KEY"] : [],
      docsUrl: "https://docs.firecrawl.dev",
      note: firecrawlLive
        ? "Live URL scrapes route through Firecrawl v2 API (/v2/scrape)."
        : "Using direct HTTP fetch + HTML-to-Markdown cleanup locally. Add FIRECRAWL_API_KEY for Firecrawl cloud extraction.",
    },
    {
      id: "anchorbrowser",
      name: "Anchor Browser",
      role: "JS-rendered dynamic pricing page extraction & live checkout checks",
      mode: anchorLive ? "live_cloud" : "optional_unconfigured",
      badgeText: anchorLive ? "Live Cloud Browser" : "Optional (Set Key for JS Pages)",
      envVars: ["ANCHORBROWSER_API_KEY"],
      configuredEnvVars: env.anchorBrowserApiKey ? ["ANCHORBROWSER_API_KEY"] : [],
      docsUrl: "https://docs.anchorbrowser.io/",
      note: anchorLive
        ? "JS-rendered pricing pages route through Anchor Browser cloud Chromium."
        : "Add ANCHORBROWSER_API_KEY to enable cloud Chromium rendering for SPA/JS-gated pricing pages.",
    },
    {
      id: "workos",
      name: "WorkOS",
      role: "Optional AuthKit SSO for saving private Policy Drift Watches",
      mode: workosLive ? "live_cloud" : "optional_unconfigured",
      badgeText: workosLive ? "AuthKit Active" : "Guest Demo Mode (Zero Login)",
      envVars: ["WORKOS_API_KEY", "WORKOS_CLIENT_ID", "WORKOS_REDIRECT_URI"],
      configuredEnvVars: [
        ...(env.workosApiKey ? ["WORKOS_API_KEY"] : []),
        ...(env.workosClientId ? ["WORKOS_CLIENT_ID"] : []),
      ],
      docsUrl: "https://workos.com/docs",
      note: workosLive
        ? "WorkOS AuthKit enabled for team watchlists; public demo stays zero-login."
        : "Public judge demo requires zero login. Add WORKOS_API_KEY + WORKOS_CLIENT_ID to activate AuthKit SSO.",
    },
    {
      id: "sentry",
      name: "Sentry",
      role: "Tracing & error capture across API routes and Z3 prover runs",
      mode: sentryLive ? "live_cloud" : "optional_unconfigured",
      badgeText: sentryLive ? "Live Sentry Tracing" : "Local Structured Logs",
      envVars: ["SENTRY_DSN", "NEXT_PUBLIC_SENTRY_DSN", "SENTRY_AUTH_TOKEN"],
      configuredEnvVars: env.sentryDsn ? ["SENTRY_DSN"] : [],
      docsUrl: "https://docs.sentry.io",
      note: sentryLive
        ? "Streaming spans and errors to Sentry."
        : "Structured local error logging active. Add SENTRY_DSN to stream traces to Sentry.",
    },
  ];
}

export function buildRuntimeStatus(
  pythonEngineAvailable: boolean,
  z3Version: string | null,
  env: PartnerEnvConfig = readPartnerEnv(),
): RuntimeStatusResponse {
  const partners = buildPartnerStatusList(env);
  const liveCount = partners.filter((p) => p.mode === "live_cloud").length;

  let overallMode: RuntimeStatusResponse["overallMode"] = "local_verified_z3";
  let overallBadge = "Local Verified Engine (Z3)";
  if (liveCount === partners.length) {
    overallMode = "live_cloud_partner";
    overallBadge = "Live Partner Mode (All Cloud)";
  } else if (liveCount > 0) {
    overallMode = "hybrid_cloud_local";
    overallBadge = `Hybrid Mode (${liveCount}/${partners.length} Cloud + Local Z3)`;
  }

  return {
    ok: pythonEngineAvailable,
    overallMode,
    overallBadge,
    pythonEngineAvailable,
    z3Version,
    partners,
    timestamp: new Date().toISOString(),
  };
}
