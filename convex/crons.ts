import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Periodically check active Policy Drift Watches via Firecrawl + Z3 blast-radius diff
crons.interval(
  "scheduled policy drift watch sweep",
  { hours: 6 },
  internal.watches.runScheduledDriftChecks,
);

export default crons;
