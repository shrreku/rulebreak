import React from "react";
import { LandingShell } from "@/components/LandingShell";
import { FAQ_ITEMS } from "@/lib/faq";

const SOFTWARE_APP_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "RuleBreak",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  url: "https://rulebreak-sooty.vercel.app",
  description:
    "Formal Z3 SMT pricing, promo, carrier surcharge, and SLA loophole prover with character-exact verbatim citation locking, 10,000-order shadow replay, and 6-hour Firecrawl + Convex drift monitoring.",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
    description: "Free Live Workbench with zero signup or credit card required.",
  },
  featureList: [
    "Character-exact Verbatim Citation Gate",
    "Z3 SMT formal loophole proving in isolated Daytona Cloud sandboxes",
    "One-click v2 Auto-Patch with 4/4 UNSAT mathematical verification",
    "Seeded 10,000-order shadow replay savings calculator",
    "6-hour scheduled Firecrawl v2 + Convex URL drift monitoring",
    "Downloadable JSON proof bundles in Convex File Storage",
  ],
};

const FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ_ITEMS.map((item) => ({
    "@type": "Question",
    name: item.q,
    acceptedAnswer: {
      "@type": "Answer",
      text: item.a,
    },
  })),
};

export default function RuleBreakLandingPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(SOFTWARE_APP_SCHEMA) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_SCHEMA) }}
      />
      <LandingShell />
    </>
  );
}
