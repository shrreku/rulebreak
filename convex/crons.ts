import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Periodically check active Policy Drift Watches via Firecrawl v2 + SHA-256 snapshot diffing
crons.interval(
  "scheduled policy drift watch sweep",
  { hours: 6 },
  internal.pipeline.runScheduledDriftChecks,
);

export default crons;
