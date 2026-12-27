"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  Cpu,
  FileCheck2,
  Play,
  Radar,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";

interface LandingHeroProps {
  onGoToDemo: () => void;
  onStartAutoDemo: () => void;
}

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

export function LandingHero({ onGoToDemo, onStartAutoDemo }: LandingHeroProps) {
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
    <section id="overview" aria-label="RuleBreak landing" className="space-y-6 pb-8 pt-6 sm:pt-10">
      <div className="grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
        {/* Left: Crisp Hero Copy */}
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-rule bg-sheet px-3 py-1 font-mono text-[11px] font-medium text-ink-2">
            <span className="size-2 rounded-full bg-safe" />
            Convex · Daytona · Firecrawl · Z3 SMT
          </span>

          <h1 className="mt-4 text-[clamp(2rem,1.4rem+2.5vw,3.25rem)] font-bold leading-[1.06] tracking-[-0.03em] text-ink text-balance">
            Find the one order that{" "}
            <span className="text-loss">breaks your pricing.</span>
          </h1>

          <p className="mt-4 max-w-[46ch] text-[15px] leading-relaxed text-ink-2">
            RuleBreak reads pricing terms word-for-word, mathematically proves money-losing
            loopholes in a cloud sandbox, and proves a 1-click fix across every possible order.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onGoToDemo}
              className="btn min-h-11 border-ink bg-ink px-5 text-sm text-white hover:not-disabled:bg-ink-2"
            >
              Try Live Demo
              <ArrowDown className="size-4" />
            </button>
            <button
              type="button"
              onClick={onStartAutoDemo}
              className="btn min-h-11 px-5 text-sm"
            >
              <Play className="size-3.5 fill-current" />
              Watch 3-step live run
            </button>
          </div>
        </div>

        {/* Right: Interactive Animated Proof Visual (zero API call on load) */}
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

          {/* Animated Before -> After visual flow */}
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

          {/* Active Step Spotlight */}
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

          <p className="mt-3 flex items-center justify-between font-mono text-[11px] text-console-muted">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="size-3 text-emerald-400" />
              {current.footer}
            </span>
          </p>
        </div>
      </div>

      {/* 3 Minimal Visual Pillars */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sheet flex items-start gap-3 p-4">
          <FileCheck2 className="mt-0.5 size-5 shrink-0 text-ink" />
          <div>
            <h2 className="text-sm font-bold text-ink">100% Exact Citations</h2>
            <p className="mt-0.5 text-xs text-ink-2">
              Every rule links character-for-character to the source policy. Zero AI guesswork.
            </p>
          </div>
        </div>

        <div className="sheet flex items-start gap-3 p-4">
          <Cpu className="mt-0.5 size-5 shrink-0 text-safe" />
          <div>
            <h2 className="text-sm font-bold text-ink">Daytona + Z3 Math Prover</h2>
            <p className="mt-0.5 text-xs text-ink-2">
              Proves exact loopholes and universal UNSAT fixes inside a cloud sandbox.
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
      </div>
    </section>
  );
}
