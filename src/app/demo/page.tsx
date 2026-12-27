import React, { Suspense } from "react";
import type { Metadata } from "next";
import { DemoWorkbench } from "@/components/DemoWorkbench";

export const metadata: Metadata = {
  title: "Live Workbench · RuleBreak",
  description:
    "Run live Daytona Cloud + Z3 SMT pricing loophole proofs, auto-patches, 10,000-order replays, and Convex drift watches.",
};

export default function DemoPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-paper" />}>
      <DemoWorkbench />
    </Suspense>
  );
}
