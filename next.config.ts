import path from "node:path";
import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  outputFileTracingIncludes: {
    "/api/**": ["./engine/rulebreak_engine/**/*.py"],
  },
  serverExternalPackages: [
    "@daytona/sdk",
    "@mendable/firecrawl-js",
    "anchorbrowser",
    "@workos-inc/node",
  ],
};

export default withSentryConfig(nextConfig, {
  silent: true,
  disableLogger: true,
  sourcemaps: {
    disable: !process.env.SENTRY_AUTH_TOKEN,
  },
});
