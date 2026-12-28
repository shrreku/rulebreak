import React from "react";
import type { Metadata } from "next";
import { DemoWorkbench } from "@/components/DemoWorkbench";

export const metadata: Metadata = {
  title: "Live Pricing Policy & Loophole Workbench · RuleBreak",
  description:
    "Run live Daytona Cloud + Z3 SMT pricing loophole proofs, auto-patches, 10,000-order replays, and 6-hour Convex + Firecrawl URL drift watches with zero signup.",
};

const WORKBENCH_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "RuleBreak Live Pricing Policy & Loophole Workbench",
  url: "https://rulebreak-sooty.vercel.app/demo",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  browserRequirements: "Requires JavaScript",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
    description: "Free interactive Z3 SMT pricing verification workbench with zero signup.",
  },
  featureList: [
    "Read-only live URL crawling via Firecrawl v2",
    "Verbatim character-exact citation gate",
    "Isolated Daytona Cloud Python + Z3 SMT prover",
    "1-click v2 auto-patch UNSAT verification and 10,000-order replay",
    "6-hour Convex cron URL drift monitoring and saved audit search",
  ],
};

export default function DemoPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(WORKBENCH_SCHEMA) }}
      />
      <DemoWorkbench />
    </>
  );
}
