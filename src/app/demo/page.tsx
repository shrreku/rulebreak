import React from "react";
import type { Metadata } from "next";
import { DemoWorkbench } from "@/components/DemoWorkbench";

export const metadata: Metadata = {
  title: "Live Pricing Policy & Loophole Workbench · RuleBreak",
  description:
    "Run live Daytona Cloud + Z3 SMT pricing loophole proofs, auto-patches, 10,000-order replays, and 6-hour Convex + Firecrawl URL drift watches with zero signup.",
};

export default function DemoPage() {
  return <DemoWorkbench />;
}
