"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Cloud,
  Cpu,
  CreditCard,
  FileCheck2,
  Globe,
  Lock,
  Package,
  Play,
  Radar,
  ShieldCheck,
  ShoppingBag,
  Terminal,
  X,
} from "lucide-react";
import { InteractiveCartPreview } from "./InteractiveCartPreview";
import { MarginCalculator } from "./MarginCalculator";
import { FAQ_ITEMS } from "@/lib/faq";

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

const COMPARISON_ROWS = [
  {
    capability: "Exhaustive ∞ input coverage",
    rulebreak: "✓ Mathematical Z3 proof over infinite combos",
    manual: "✗ Sampled test carts only",
    llm: "✗ Heuristic guesses",
    billing: "~ Enforces rules; cannot prove loopholes absent",
  },
  {
    capability: "Verbatim source citation gate",
    rulebreak: "✓ 100% character-exact offset lock (blocks paraphrases)",
    manual: "~ Manual copy-paste",
    llm: "✗ Prone to hallucinated numbers",
    billing: "✗ No policy-doc citation lock",
  },
  {
    capability: "Auto-patched policy with UNSAT proof",
    rulebreak: "✓ Synthesizes v2 + proves 4/4 UNSAT",
    manual: "✗ Manual rule edits",
    llm: "✗ Unverified prose rewrites",
    billing: "✗ Manual rule reconfiguration",
  },
  {
    capability: "10,000-order shadow replay savings",
    rulebreak: "✓ Seeded v1 vs v2 dollar impact in <200 ms",
    manual: "✗ Custom scripts required",
    llm: "✗ Cannot execute replay",
    billing: "~ Post-hoc billing analytics only",
  },
  {
    capability: "Live URL drift watch (6h cron)",
    rulebreak: "✓ Firecrawl v2 + Convex crons + SHA-256 snapshots",
    manual: "✗ None",
    llm: "✗ One-off prompt",
    billing: "✗ Internal catalog only",
  },
  {
    capability: "Time to first proof & signup friction",
    rulebreak: "✓ Seconds · $0 free · Zero signup",
    manual: "✗ Days of QA cycles",
    llm: "~ Fast, no mathematical guarantee",
    billing: "✗ Paid plan + SDK integration",
  },
] as const;

export function LandingHero() {
  const router = useRouter();
  const [heroUrl, setHeroUrl] = useState("");

  const handleQuickAudit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = heroUrl.trim();
    if (!raw) {
      router.push("/demo");
      return;
    }
    const normalized = /^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
    router.push(`/demo?url=${encodeURIComponent(normalized)}`);
  };

  return (
    <div className="bg-dot-grid">
      <div className="mx-auto max-w-[1260px] space-y-20 px-4 py-12 sm:px-6 sm:py-16">
        {/* HERO SECTION */}
        <section
          aria-label="RuleBreak Hero"
          className="grid items-center gap-10 lg:grid-cols-[1.03fr_0.97fr] lg:gap-12"
        >
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-rule bg-sheet px-3 py-1 font-mono text-[11px] font-medium text-ink-2 shadow-2xs">
              <span className="relative flex size-2">
                <span className="beacon-ring absolute inline-flex size-full rounded-full bg-safe-glow" />
                <span className="relative inline-flex size-2 rounded-full bg-safe" />
              </span>
              Formal Z3 SMT · Daytona Sandboxes · Convex · Firecrawl v2
            </div>

            <h1 className="mt-5 text-[clamp(2.25rem,1.45rem+3vw,3.6rem)] font-bold leading-[1.04] tracking-[-0.035em] text-ink text-balance">
              Catch pricing loopholes{" "}
              <span className="text-loss">before customers do.</span>
            </h1>

            <p className="mt-4 max-w-[46ch] text-[15px] leading-relaxed text-ink-2">
              Paste any promo policy, carrier rate card, or SaaS pricing URL. Unlike generic AI
              reviews, RuleBreak locks verbatim quotes, proves the exact money-losing order with Z3
              math, and verifies a 1-click fix across ∞ inputs.
            </p>

            {/* Above-the-Fold Quick Live URL Audit Input */}
            <form
              onSubmit={handleQuickAudit}
              className="mt-6 flex flex-col gap-2 rounded-lg border border-rule-strong bg-sheet p-1.5 shadow-xs sm:flex-row sm:items-center"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2 pl-2.5">
                <Globe aria-hidden className="size-4 shrink-0 text-ink-3" />
                <input
                  aria-label="Paste any pricing or promo URL to audit free"
                  type="text"
                  inputMode="url"
                  spellCheck={false}
                  value={heroUrl}
                  onChange={(e) => setHeroUrl(e.target.value)}
                  placeholder="Paste any pricing URL (e.g. convex.dev/pricing)"
                  className="h-9 w-full min-w-0 bg-transparent font-mono text-xs text-ink placeholder:text-ink-3 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="btn min-h-10 shrink-0 border-ink bg-ink px-5 text-xs text-white hover:bg-ink-2"
              >
                Start Free Audit
                <ArrowRight className="size-3.5" />
              </button>
            </form>

            {/* Zero-Friction Secondary CTAs */}
            <div className="mt-3.5 flex flex-wrap items-center gap-3">
              <Link
                href="/demo?autorun=1"
                className="btn min-h-10 border-safe bg-safe-wash px-4 text-xs font-semibold text-safe hover:bg-safe hover:text-white"
              >
                <Play className="size-3.5 fill-current" />
                Try Free — No Signup (3-Step Live Run)
              </Link>
              <Link
                href="/demo?url=https%3A%2F%2Fwww.convex.dev%2Fpricing"
                className="text-xs font-semibold text-ink-2 underline decoration-rule-strong underline-offset-4 hover:text-ink"
              >
                Test live on convex.dev/pricing →
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-rule pt-4 font-mono text-[11px] text-ink-3">
              <span>
                <strong className="text-ink">$0 Free</strong> · no credit card · cancel anytime
              </span>
              <span>
                <strong className="text-ink">26/26</strong> verified Z3 benchmark tests
              </span>
              <span>
                <strong className="text-ink">100%</strong> exact quote accuracy guarantee
              </span>
            </div>
          </div>

          <InteractiveCartPreview />
        </section>

        {/* VISUAL BENTO: HOW IT WORKS */}
        <section id="how-it-works" aria-label="How RuleBreak works" className="scroll-mt-16 space-y-5">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-3">
              How it works
            </span>
            <h2 className="mt-1 text-2xl font-bold tracking-[-0.025em] text-ink">
              Mathematical proof, not AI guesswork.
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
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
                  Paraphrased or hallucinated rules fail loudly before Z3 ever runs.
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
                  Executes Z3 SMT inside isolated Daytona Cloud sandboxes — no random sampling.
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
                  Quantifies savings, stores proof bundles in Convex Storage, and watches URLs.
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
                Verified Case Study Benchmarks
              </span>
              <h2 className="mt-1 text-2xl font-bold tracking-[-0.025em] text-ink">
                4 real-world policy case studies — proven live in Daytona Cloud.
              </h2>
              <p className="mt-1 text-xs text-ink-2">
                Reproducible Z3 SMT proof results verified across 10,000-order shadow replays (100%
                exact source citations, 0 post-patch exploits).
              </p>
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

        {/* INTERACTIVE CALCULATOR + HONEST ACCESS & PACKAGING */}
        <section id="calculator" aria-label="Exposure calculator and access options" className="scroll-mt-16 space-y-6">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-3">
              ROI &amp; Access
            </span>
            <h2 className="mt-1 text-2xl font-bold tracking-[-0.025em] text-ink">
              Estimate your pricing exposure — start free with zero signup.
            </h2>
          </div>

          <MarginCalculator />

          <div className="grid gap-4 md:grid-cols-3">
            <div className="sheet flex flex-col justify-between border-t-[3px] border-t-safe p-5 shadow-sm">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-ink">Free Live Workbench</h3>
                    <span className="rounded-full bg-safe-wash px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide text-safe">
                      Recommended
                    </span>
                  </div>
                  <span className="font-mono text-lg font-bold text-safe">$0</span>
                </div>
                <p className="mt-1 text-xs text-ink-2">
                  Instant public access — no signup, no credit card, no rate-wall on demos.
                </p>
                <ul className="mt-4 space-y-1.5 text-xs text-ink-2">
                  <li className="flex items-center gap-2">
                    <Check className="size-3.5 text-safe" strokeWidth={3} />
                    All 4 Z3 domain benchmarks + custom live URLs
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="size-3.5 text-safe" strokeWidth={3} />
                    One-click v2 auto-patch + 10,000-order replay
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="size-3.5 text-safe" strokeWidth={3} />
                    Downloadable Convex Storage `.json` proof bundles
                  </li>
                </ul>
              </div>
              <Link
                href="/demo"
                className="btn mt-5 min-h-10 w-full border-safe bg-safe text-xs text-white hover:border-safe-deep hover:bg-safe-deep"
              >
                Get Started Free
              </Link>
            </div>

            <div className="sheet flex flex-col justify-between p-5">
              <div>
                <div className="flex items-baseline justify-between">
                  <h3 className="text-base font-bold text-ink">Automated 6h URL Watch</h3>
                  <span className="font-mono text-sm font-bold text-ink">Included</span>
                </div>
                <p className="mt-1 text-xs text-ink-2">
                  Continuous monitoring for pricing pages, carrier schedules &amp; vendor SLAs.
                </p>
                <ul className="mt-4 space-y-1.5 text-xs text-ink-2">
                  <li className="flex items-center gap-2">
                    <Check className="size-3.5 text-safe" strokeWidth={3} />
                    Scheduled 6-hour Convex cron sweeps
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="size-3.5 text-safe" strokeWidth={3} />
                    Firecrawl v2 Markdown + SHA-256 baseline locks
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="size-3.5 text-safe" strokeWidth={3} />
                    On-demand checks &amp; downloadable `.md` snapshots
                  </li>
                </ul>
              </div>
              <Link
                href="/demo?mode=monitors"
                className="btn mt-5 min-h-10 w-full text-xs"
              >
                Try URL Monitor Free
              </Link>
            </div>

            <div className="sheet flex flex-col justify-between p-5">
              <div>
                <div className="flex items-baseline justify-between">
                  <h3 className="text-base font-bold text-ink">Enterprise Policy CI/CD</h3>
                  <span className="font-mono text-sm font-bold text-ink">Self-Host</span>
                </div>
                <p className="mt-1 text-xs text-ink-2">
                  Run RuleBreak&apos;s open Python Z3 + Convex stack inside your own org &amp; CI pipeline.
                </p>
                <ul className="mt-4 space-y-1.5 text-xs text-ink-2">
                  <li className="flex items-center gap-2">
                    <Check className="size-3.5 text-safe" strokeWidth={3} />
                    Gate pricing &amp; promo PRs with `UNSAT` proofs
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="size-3.5 text-safe" strokeWidth={3} />
                    Isolated Daytona sandboxes + WorkOS AuthKit SSO
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="size-3.5 text-safe" strokeWidth={3} />
                    Full source code &amp; self-contained test suite
                  </li>
                </ul>
              </div>
              <a
                href="https://github.com/shrreku/rulebreak"
                target="_blank"
                rel="noreferrer"
                className="btn mt-5 min-h-10 w-full text-xs"
              >
                View Open Source Repo
                <ArrowUpRight className="size-3.5" />
              </a>
            </div>
          </div>
        </section>

        {/* COMPARISON TABLE: RULEBREAK VS ALTERNATIVES */}
        <section id="compare" aria-label="RuleBreak vs alternatives comparison" className="scroll-mt-16 space-y-5">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-3">
              RuleBreak vs. Alternatives
            </span>
            <h2 className="mt-1 text-2xl font-bold tracking-[-0.025em] text-ink">
              RuleBreak vs. Manual QA, Generic LLMs, Talon.One, Voucherify &amp; Paddle.
            </h2>
            <p className="mt-1.5 max-w-[76ch] text-xs leading-relaxed text-ink-2">
              Unlike manual QA, generic LLM prompts, or pricing plans like Talon.One, Voucherify,
              and Paddle, RuleBreak proves loopholes mathematically for $0. Start free with zero
              checkout migration — guarantee exact quotes, prove 4/4 UNSAT fixes, and verify
              10,000-order savings.
            </p>
          </div>

          <div className="sheet overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-rule bg-inset text-[11px] font-bold uppercase tracking-wide text-ink-2">
                  <th scope="col" className="px-4 py-3">
                    Capability
                  </th>
                  <th scope="col" className="border-x border-safe-line bg-safe-wash/70 px-4 py-3 text-safe">
                    RuleBreak (Z3 SMT + Convex)
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Manual QA &amp; Spreadsheets
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Generic LLM Prompt Review
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Billing / Promo Engines (Talon.One, Voucherify, Paddle)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.capability} className="hover:bg-inset/40">
                    <th scope="row" className="px-4 py-3 font-semibold text-ink">
                      {row.capability}
                    </th>
                    <td className="border-x border-safe-line/60 bg-safe-wash/35 px-4 py-3 font-semibold text-safe">
                      {row.rulebreak}
                    </td>
                    <td className="px-4 py-3 text-ink-2">{row.manual}</td>
                    <td className="px-4 py-3 text-ink-2">{row.llm}</td>
                    <td className="px-4 py-3 text-ink-2">{row.billing}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* VERIFICATION & SECURITY GUARANTEES */}
        <section aria-label="Security and formal proof guarantees" className="space-y-5">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-3">
              Security &amp; Guarantees
            </span>
            <h2 className="mt-1 text-2xl font-bold tracking-[-0.025em] text-ink">
              Built for auditability, isolation, and zero silent guesswork.
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sheet p-4">
              <FileCheck2 className="size-5 text-safe" />
              <h3 className="mt-3 text-sm font-bold text-ink">Verbatim Citation Gate</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-2">
                Hard guarantee: every compiled clause matches exact source character offsets or
                fails loudly before Z3 runs.
              </p>
            </div>

            <div className="sheet p-4">
              <Terminal className="size-5 text-ink" />
              <h3 className="mt-3 text-sm font-bold text-ink">Isolated Daytona Sandboxes</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-2">
                AST-whitelisted Python + Z3 runs in ephemeral cloud sandboxes with read-only URL
                inspection and zero store write access.
              </p>
            </div>

            <div className="sheet p-4">
              <Lock className="size-5 text-safe" />
              <h3 className="mt-3 text-sm font-bold text-ink">HTTPS &amp; Immutable Proofs</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-2">
                Reproducible `rulebreak-proof-bundle-v1` JSON artifacts with UNSAT timings and
                replay seeds stored in Convex File Storage.
              </p>
            </div>

            <div className="sheet p-4">
              <ShieldCheck className="size-5 text-ink" />
              <h3 className="mt-3 text-sm font-bold text-ink">Risk-Free Guarantee, $0 Access</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-2">
                Risk-free public workbench with zero credit card, cancel anytime URL watches, and
                transparent badges labeling Cloud vs. Local Z3 on every run.
              </p>
            </div>
          </div>
        </section>

        {/* TECHNICAL FAQ */}
        <section id="faq" aria-label="Frequently asked questions" className="scroll-mt-16 space-y-4">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-3">
              FAQ
            </span>
            <h2 className="mt-1 text-2xl font-bold tracking-[-0.025em] text-ink">
              Common technical questions
            </h2>
          </div>

          <div className="sheet divide-y divide-rule overflow-hidden">
            {FAQ_ITEMS.map((item) => (
              <details key={item.q} className="group px-5 py-3.5">
                <summary className="flex items-center justify-between gap-4 text-sm font-semibold text-ink">
                  <span>{item.q}</span>
                  <ChevronDown className="size-4 shrink-0 text-ink-3 transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-2.5 max-w-[82ch] text-xs leading-relaxed text-ink-2">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* CLOSING CTA BANNER */}
        <section
          aria-label="Get started"
          className="console-surface flex flex-col items-start justify-between gap-6 p-7 sm:flex-row sm:items-center sm:p-9"
        >
          <div>
            <h2 className="text-2xl font-bold tracking-[-0.02em] text-console-ink">
              Test your pricing page in 3 seconds — free, no signup.
            </h2>
            <p className="mt-1 text-sm text-console-muted">
              Paste any public URL or run all 4 Z3 benchmarks live inside Daytona Cloud.
            </p>
          </div>
          <Link
            href="/demo"
            className="btn min-h-11 shrink-0 border-white bg-white px-6 text-sm text-ink hover:bg-inset"
          >
            Start Free Audit
            <ArrowRight className="size-4" />
          </Link>
        </section>
      </div>
    </div>
  );
}
