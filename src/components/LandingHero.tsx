"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Cloud,
  Cpu,
  CreditCard,
  FileCheck2,
  Globe,
  Package,
  Play,
  Radar,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";

const PREVIEW_STEPS = [
  {
    badge: "1 · LOOPHOLE CAUGHT",
    tone: "loss" as const,
    title: "$200 cart + 5 stacked codes + Free Ship",
    metric: "−$125.00",
    metricSub: "lost per order · $1.25M / 10k",
    footer: "SAT · solved in 32 ms inside Daytona Cloud",
  },
  {
    badge: "2 · AUTO-PATCH PROVEN",
    tone: "safe" as const,
    title: "Mutual exclusivity + 30% cap + post-discount floor",
    metric: "4/4 UNSAT",
    metricSub: "0 exploits across ∞ orders · $82,063 saved",
    footer: "UNSAT · proof bundle saved to Convex Storage",
  },
  {
    badge: "3 · SILENT EDIT CAUGHT",
    tone: "loss" as const,
    title: "Unreviewed promo edit reopens shipping waiver leak",
    metric: "1 FLIP",
    metricSub: "SAFE → EXPLOITABLE witness found automatically",
    footer: "Convex 6h cron + Firecrawl v2 drift monitor",
  },
];

const QUICK_SCENARIOS = [
  { id: "ecommerce_promo", label: "Store Promos", teaser: "−$125", icon: ShoppingBag },
  { id: "ups_carrier_surcharges", label: "UPS Surcharges", teaser: "−$264", icon: Package },
  { id: "saas_sla_refund", label: "SaaS SLA & Refunds", teaser: "−$32.5k", icon: Cloud },
  { id: "fintech_reg_z_fees", label: "Card Fee Caps", teaser: "$395", icon: CreditCard },
] as const;

export function LandingHero() {
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      setActiveStep((prev) => (prev + 1) % PREVIEW_STEPS.length);
    }, 3400);
    return () => clearInterval(id);
  }, []);

  const current = PREVIEW_STEPS[activeStep];

  return (
    <div className="mx-auto max-w-[1240px] space-y-12 px-4 py-10 sm:px-6 sm:py-16">
      {/* Main 2-Column Hero */}
      <section aria-label="RuleBreak overview" className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-rule bg-sheet px-3 py-1 font-mono text-[11px] font-medium text-ink-2">
            <span className="size-2 rounded-full bg-safe" />
            Convex · Daytona · Firecrawl · Z3 SMT
          </span>

          <h1 className="mt-5 text-[clamp(2.15rem,1.4rem+2.8vw,3.5rem)] font-bold leading-[1.05] tracking-[-0.03em] text-ink text-balance">
            Find the one order that{" "}
            <span className="text-loss">breaks your pricing.</span>
          </h1>

          <p className="mt-4 max-w-[44ch] text-[15px] leading-relaxed text-ink-2">
            RuleBreak locks pricing rules word-for-word, mathematically proves money-losing
            loopholes in a cloud sandbox, and proves a 1-click fix across every possible order.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/demo"
              className="btn min-h-11 border-ink bg-ink px-5 text-sm text-white hover:bg-ink-2"
            >
              Open Live Workbench
              <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/demo?autorun=1"
              className="btn min-h-11 px-5 text-sm"
            >
              <Play className="size-3.5 fill-current" />
              Watch 3-step live run
            </Link>
          </div>
        </div>

        {/* Animated Proof Preview Card */}
        <div className="console-surface relative overflow-hidden p-5 shadow-sm">
          <div
            aria-hidden
            className="scan-beam pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-transparent via-emerald-400/10 to-transparent"
          />

          <div className="flex items-center justify-between gap-2 border-b border-console-rule pb-3 font-mono text-[11px] text-console-muted">
            <span className="flex items-center gap-2">
              <Cpu className="size-3.5 text-emerald-400" />
              <span className="font-semibold text-console-ink">rulebreak-z3-sandbox</span>
            </span>
            <div className="flex items-center gap-1" role="tablist" aria-label="Preview steps">
              {PREVIEW_STEPS.map((s, idx) => (
                <button
                  key={s.badge}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeStep}
                  aria-label={`Step ${idx + 1}`}
                  onClick={() => setActiveStep(idx)}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === activeStep ? "w-6 bg-emerald-400" : "w-2 bg-console-rule hover:bg-console-muted"
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2 font-mono text-xs">
            <div
              className={`rounded border p-3 transition-all ${
                activeStep === 0 || activeStep === 2
                  ? "border-rose-500/60 bg-rose-500/10"
                  : "border-console-rule bg-console-2 opacity-65"
              }`}
            >
              <span className="flex items-center gap-1 text-[10px] text-rose-300">
                <ShieldAlert className="size-3" />
                OLD POLICY (v1)
              </span>
              <p className="mt-1.5 text-xl font-bold tabular-nums text-rose-400">−$125.00</p>
              <p className="mt-0.5 text-[10px] text-console-muted">5 codes + free ship</p>
            </div>

            <ArrowRight aria-hidden className="size-4 text-console-muted" />

            <div
              className={`rounded border p-3 transition-all ${
                activeStep === 1
                  ? "border-emerald-400/70 bg-emerald-500/15"
                  : "border-console-rule bg-console-2 opacity-65"
              }`}
            >
              <span className="flex items-center gap-1 text-[10px] text-emerald-300">
                <ShieldCheck className="size-3" />
                PATCHED (v2)
              </span>
              <p className="mt-1.5 text-xl font-bold tabular-nums text-emerald-400">$0 loss</p>
              <p className="mt-0.5 text-[10px] text-console-muted">4/4 UNSAT · +$82k saved</p>
            </div>
          </div>

          <div
            key={activeStep}
            className="settle mt-4 rounded border border-console-rule bg-console-2 p-3.5"
          >
            <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
              <span
                className={`font-semibold ${
                  current.tone === "safe" ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {current.badge}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                  current.tone === "safe"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-rose-500/20 text-rose-300"
                }`}
              >
                {current.metric}
              </span>
            </div>
            <p className="mt-1.5 font-sans text-[13px] font-medium text-console-ink">
              {current.title}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-console-muted">
              {current.metricSub}
            </p>
          </div>

          <p className="mt-3 flex items-center gap-1.5 font-mono text-[11px] text-console-muted">
            <CheckCircle2 className="size-3 text-emerald-400" />
            {current.footer}
          </p>
        </div>
      </section>

      {/* 3 Minimal Visual Pillars */}
      <section aria-label="Core capabilities" className="grid gap-3 sm:grid-cols-3">
        <div className="sheet flex items-start gap-3 p-4">
          <FileCheck2 className="mt-0.5 size-5 shrink-0 text-ink" />
          <div>
            <h2 className="text-sm font-bold text-ink">100% Exact Citations</h2>
            <p className="mt-0.5 text-xs text-ink-2">
              Every rule matches the source policy character-for-character. Zero AI guesswork.
            </p>
          </div>
        </div>

        <div className="sheet flex items-start gap-3 p-4">
          <Cpu className="mt-0.5 size-5 shrink-0 text-safe" />
          <div>
            <h2 className="text-sm font-bold text-ink">Daytona + Z3 Math Prover</h2>
            <p className="mt-0.5 text-xs text-ink-2">
              Proves exact loopholes and universal UNSAT fixes inside an isolated cloud sandbox.
            </p>
          </div>
        </div>

        <div className="sheet flex items-start gap-3 p-4">
          <Radar className="mt-0.5 size-5 shrink-0 text-loss" />
          <div>
            <h2 className="text-sm font-bold text-ink">Convex Drift Guard</h2>
            <p className="mt-0.5 text-xs text-ink-2">
              Stores proof bundles, full-text clause search, and 6-hour Firecrawl watches.
            </p>
          </div>
        </div>
      </section>

      {/* Quick Jump into Any Live Scenario or Live URL */}
      <section aria-label="Jump straight into a live test" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-bold text-ink">Jump straight into a live scenario</h2>
          <Link
            href="/demo?url=https%3A%2F%2Fwww.convex.dev%2Fpricing"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-2 underline decoration-rule-strong underline-offset-4 hover:text-ink"
          >
            <Globe className="size-3.5" />
            Or audit convex.dev/pricing live →
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {QUICK_SCENARIOS.map((s) => {
            const Icon = s.icon;
            return (
              <Link
                key={s.id}
                href={`/demo?preset=${s.id}`}
                className="sheet group flex items-center justify-between gap-2 px-4 py-3 transition-colors hover:border-ink"
              >
                <span className="flex min-w-0 items-center gap-2 text-[13px] font-semibold text-ink">
                  <Icon className="size-4 shrink-0 text-ink-2 group-hover:text-ink" />
                  <span className="truncate">{s.label}</span>
                </span>
                <span className="shrink-0 rounded bg-loss-wash px-1.5 py-0.5 font-mono text-[11px] font-semibold text-loss">
                  {s.teaser}
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
