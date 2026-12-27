"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Cloud,
  Cpu,
  CreditCard,
  FileCheck2,
  Globe,
  Package,
  Play,
  Radar,
  ShoppingBag,
  X,
} from "lucide-react";
import { InteractiveCartPreview } from "./InteractiveCartPreview";

const SCENARIOS = [
  {
    id: "ecommerce_promo",
    label: "Store Promos",
    metric: "−$125",
    unit: "/ order",
    detail: "5 stacked codes + free ship",
    saved: "$82k saved / 10k",
    icon: ShoppingBag,
  },
  {
    id: "ups_carrier_surcharges",
    label: "UPS Surcharges",
    metric: "−$264",
    unit: "/ parcel",
    detail: "DIM waiver + volume rebate",
    saved: "$131k saved / 10k",
    icon: Package,
  },
  {
    id: "saas_sla_refund",
    label: "SaaS SLA & Refunds",
    metric: "−$32.5k",
    unit: "/ account",
    detail: "Outage credits + 30d refund",
    saved: "$7.1M saved / 10k",
    icon: Cloud,
  },
  {
    id: "fintech_reg_z_fees",
    label: "Card Fee Caps",
    metric: "$395",
    unit: "breach",
    detail: "Reg Z 25% & MLA 36% caps",
    saved: "$190k saved / 10k",
    icon: CreditCard,
  },
] as const;

export function LandingHero() {
  return (
    <div className="bg-dot-grid">
      <div className="mx-auto max-w-[1260px] space-y-20 px-4 py-12 sm:px-6 sm:py-20">
        {/* HERO SECTION */}
        <section
          aria-label="RuleBreak Hero"
          className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14"
        >
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-rule bg-sheet px-3 py-1 font-mono text-[11px] font-medium text-ink-2 shadow-2xs">
              <span className="relative flex size-2">
                <span className="beacon-ring absolute inline-flex size-full rounded-full bg-safe-glow" />
                <span className="relative inline-flex size-2 rounded-full bg-safe" />
              </span>
              Formal Z3 Math · Daytona Sandboxes · Convex · Firecrawl
            </div>

            <h1 className="mt-6 text-[clamp(2.35rem,1.5rem+3.1vw,3.75rem)] font-bold leading-[1.04] tracking-[-0.035em] text-ink text-balance">
              Catch pricing loopholes{" "}
              <span className="text-loss">before customers do.</span>
            </h1>

            <p className="mt-5 max-w-[42ch] text-base leading-relaxed text-ink-2">
              Paste any promo terms, carrier tariff, or SaaS pricing URL. RuleBreak proves the exact
              losing order with math — then proves a 1-click fix across infinite orders.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/demo"
                className="btn min-h-12 border-ink bg-ink px-6 text-sm text-white shadow-sm hover:bg-ink-2"
              >
                Launch Live Workbench
                <ArrowRight className="size-4" />
              </Link>
              <Link href="/demo?autorun=1" className="btn min-h-12 px-5 text-sm shadow-2xs">
                <Play className="size-3.5 fill-current" />
                Watch 3-step live run
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-rule pt-5 font-mono text-xs text-ink-3">
              <span>
                <strong className="text-ink">100%</strong> exact quote citations
              </span>
              <span>
                <strong className="text-ink">&lt;50 ms</strong> Z3 math proofs
              </span>
              <span>
                <strong className="text-ink">Zero</strong> login required
              </span>
            </div>
          </div>

          <InteractiveCartPreview />
        </section>

        {/* VISUAL BENTO: HOW IT WORKS (VISUALS > WORDS) */}
        <section aria-label="How RuleBreak works" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-3">
                How it works
              </span>
              <h2 className="mt-1 text-2xl font-bold tracking-[-0.025em] text-ink">
                Mathematical proof, not AI guesswork.
              </h2>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {/* Bento 1: Verbatim Gate Visual */}
            <div className="sheet flex flex-col justify-between p-5">
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-inset text-ink">
                    <FileCheck2 className="size-4" />
                  </span>
                  <span className="font-mono text-[11px] text-ink-3">01 · CITATIONS</span>
                </div>
                <h3 className="mt-4 text-base font-bold text-ink">Exact Verbatim Lock</h3>
                <p className="mt-1 text-xs text-ink-2">
                  Paraphrased or hallucinated rules are rejected before the solver ever runs.
                </p>
              </div>

              <div className="mt-5 space-y-2 rounded-lg border border-rule bg-inset p-3 font-mono text-[11px]">
                <div className="flex items-center justify-between gap-2 rounded bg-safe-wash px-2.5 py-1.5 text-safe">
                  <span className="truncate">&ldquo;WELCOME20 takes 20% off&rdquo;</span>
                  <Check className="size-3.5 shrink-0" strokeWidth={3} />
                </div>
                <div className="flex items-center justify-between gap-2 rounded bg-loss-wash px-2.5 py-1.5 text-loss line-through">
                  <span className="truncate">&ldquo;WELCOME20 takes 25% off&rdquo;</span>
                  <X className="size-3.5 shrink-0" strokeWidth={3} />
                </div>
              </div>
            </div>

            {/* Bento 2: Z3 Infinite Search Visual */}
            <div className="sheet flex flex-col justify-between p-5">
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-safe-wash text-safe">
                    <Cpu className="size-4" />
                  </span>
                  <span className="font-mono text-[11px] text-ink-3">02 · DAYTONA + Z3</span>
                </div>
                <h3 className="mt-4 text-base font-bold text-ink">Proves Across ∞ Inputs</h3>
                <p className="mt-1 text-xs text-ink-2">
                  Executes Z3 SMT inside isolated Daytona sandboxes — no brute-force sampling.
                </p>
              </div>

              <div className="mt-5 space-y-2.5 rounded-lg border border-rule bg-inset p-3 font-mono text-[11px]">
                <div>
                  <div className="flex justify-between text-ink-3">
                    <span>Manual QA tests</span>
                    <span>12 cases</span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-rule">
                    <div className="h-full w-[14%] rounded-full bg-ink-3" />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between font-semibold text-safe">
                    <span>RuleBreak Z3 SMT</span>
                    <span>∞ inputs · 4/4 UNSAT</span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-safe-line">
                    <div className="h-full w-full rounded-full bg-safe" />
                  </div>
                </div>
              </div>
            </div>

            {/* Bento 3: Convex Replay & Drift Visual */}
            <div className="sheet flex flex-col justify-between p-5">
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-loss-wash text-loss">
                    <Radar className="size-4" />
                  </span>
                  <span className="font-mono text-[11px] text-ink-3">03 · CONVEX + FIRECRAWL</span>
                </div>
                <h3 className="mt-4 text-base font-bold text-ink">10k Replay &amp; 6h Watch</h3>
                <p className="mt-1 text-xs text-ink-2">
                  Quantifies savings, stores proof bundles in Convex, and watches live URLs.
                </p>
              </div>

              <div className="mt-5 rounded-lg border border-rule bg-inset p-3 font-mono text-[11px]">
                <div className="flex items-baseline justify-between">
                  <span className="text-loss">v1: −$82,063</span>
                  <span className="font-bold text-safe">v2: $0 lost</span>
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-rule pt-2 text-[10px] text-ink-3">
                  <span>Convex Storage · .json</span>
                  <span className="font-semibold text-safe">● 6h cron live</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* REAL-WORLD SCENARIOS SHOWCASE */}
        <section aria-label="Real-world loopholes" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-3">
                Live Scenarios
              </span>
              <h2 className="mt-1 text-2xl font-bold tracking-[-0.025em] text-ink">
                Click any scenario to run it live in Daytona Cloud.
              </h2>
            </div>

            <Link
              href="/demo?url=https%3A%2F%2Fwww.convex.dev%2Fpricing"
              className="btn min-h-9 px-3.5 text-xs"
            >
              <Globe className="size-3.5" />
              Audit convex.dev/pricing live
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SCENARIOS.map((s) => {
              const Icon = s.icon;
              return (
                <Link
                  key={s.id}
                  href={`/demo?preset=${s.id}`}
                  className="sheet group flex flex-col justify-between p-5 transition-all hover:-translate-y-0.5 hover:border-ink hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="flex size-9 items-center justify-center rounded-lg bg-inset text-ink transition-colors group-hover:bg-ink group-hover:text-white">
                        <Icon className="size-4" />
                      </span>
                      <ArrowUpRight className="size-4 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink" />
                    </div>

                    <h3 className="mt-4 text-sm font-bold text-ink">{s.label}</h3>
                    <p className="mt-0.5 text-xs text-ink-3">{s.detail}</p>
                  </div>

                  <div className="mt-5 border-t border-rule pt-3">
                    <p className="font-mono text-2xl font-bold tracking-[-0.02em] text-loss">
                      {s.metric}
                      <span className="ml-1 text-xs font-normal text-ink-3">{s.unit}</span>
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] font-semibold text-safe">
                      {s.saved}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* CLOSING CTA BANNER */}
        <section
          aria-label="Get started"
          className="console-surface flex flex-col items-start justify-between gap-6 p-7 sm:flex-row sm:items-center sm:p-9"
        >
          <div>
            <h2 className="text-2xl font-bold tracking-[-0.02em] text-console-ink">
              Ready to test your own pricing page?
            </h2>
            <p className="mt-1 text-sm text-console-muted">
              Paste any public URL or run our 4 real-world benchmarks — live in seconds.
            </p>
          </div>
          <Link
            href="/demo"
            className="btn min-h-11 shrink-0 border-white bg-white px-6 text-sm text-ink hover:bg-inset"
          >
            Open Live Workbench
            <ArrowRight className="size-4" />
          </Link>
        </section>
      </div>
    </div>
  );
}
