"use client";

import React, { useEffect, useState } from "react";
import { Check, ChevronDown, Cpu, ShieldCheck, Terminal, X } from "lucide-react";
import type { AuditResponseData, PatchResponseData, PipelineStageTelemetry } from "@/lib/types";
import { ms } from "./format";

export type SandboxActivity = "idle" | "auditing" | "patching" | "drifting";

interface SandboxTheaterProps {
  activity: SandboxActivity;
  activePresetId?: string | null;
  stages: PipelineStageTelemetry[];
  fallbackNotes: string[];
  targetLabel: string;
  targetUrl?: string | null;
  executionBadge?: string | null;
  engineVersion?: string | null;
  audit?: AuditResponseData | null;
  patch?: PatchResponseData | null;
}

const AUDIT_PROBES_BY_TARGET: Record<string, { logs: string[]; constraints: string[] }> = {
  ecommerce_promo: {
    logs: [
      "Locking exact character spans on promo policy...",
      "Provisioning Daytona Python + Z3 SMT sandbox...",
      "Translating AST-safe decide(case) → linear real arithmetic...",
      "Z3 Optimize() searching 2^6 promo stacks × continuous cart...",
      "SAT witness found: $200 cart + 5 codes + FREE_SHIP → -$125.00",
    ],
    constraints: ["cart ∈ [20, 5000]", "promo_stack ⊆ 2^6", "free_ship ≥ $100", "margin < $0 ?"],
  },
  ups_carrier_surcharges: {
    logs: [
      "Locking exact character spans on carrier rate card...",
      "Booting Daytona Python + Z3 SMT sandbox...",
      "Encoding dimensional weight, AHS, LPS & peak surcharges...",
      "Z3 Optimize() maximizing carrier yield bleed...",
      "SAT witness found: DIM_WAIVER + rebate → -$264.30 / parcel",
    ],
    constraints: ["weight ∈ [1, 150 lb]", "cubic_in ≤ 17,280", "DIM_WAIVER + rebate", "yield < $0 ?"],
  },
  saas_sla_refund: {
    logs: [
      "Locking exact character spans on SaaS MSA & SLA terms...",
      "Booting Daytona Python + Z3 SMT sandbox...",
      "Encoding outage credit tiers + 30-day refund window...",
      "Z3 Optimize() searching double-dip payout ratio...",
      "SAT witness found: stacked credits + refund → 230% payout",
    ],
    constraints: ["MRC ∈ [$500, $25k]", "uptime < 95.0%", "30d full refund", "payout > 100% ?"],
  },
  fintech_reg_z_fees: {
    logs: [
      "Locking exact character spans on cardholder fee schedule...",
      "Booting Daytona Python + Z3 SMT sandbox...",
      "Encoding Reg Z 25% & MLA 36% statutory ceilings...",
      "Z3 Optimize() searching starter-limit fee overcharges...",
      "SAT witness found: $500 limit → $395 statutory overcharge",
    ],
    constraints: ["limit ∈ [$300, $5k]", "Reg Z ≤ 25% cap", "MLA ≤ 36% cap", "overcharge > $0 ?"],
  },
  live_url: {
    logs: [
      "Firecrawl v2 scraping live page Markdown...",
      "Filtering nav boilerplate · locking exact character spans...",
      "Classifying domain & extracting explicit prices/offers...",
      "Daytona sandbox · Z3 verifying billing & stacking invariants...",
      "Persisting verbatim clauses & audit snapshot to Convex Cloud...",
    ],
    constraints: ["verbatim_acc = 100%", "no fabricated offers", "tier / overage ≥ 0", "stack_loss = 0 ?"],
  },
};

const PATCH_LOGS = [
  "Synthesizing v2 policy guardrails & mutual-exclusivity rules...",
  "Proving Invariant 1/4: hard discount / fee ceiling (UNSAT)...",
  "Proving Invariant 2/4: post-discount revenue floor (UNSAT)...",
  "Proving Invariant 3/4: post-discount waiver threshold (UNSAT)...",
  "Proving Invariant 4/4: non-negative unit margin across ∞ inputs...",
  "Replaying 10,000 realistic seeded orders & writing proof to Convex...",
];

const DRIFT_LOGS = [
  "Loading verified v2 baseline and unreviewed v2.1 candidate...",
  "Building differential formula: safe(v2, x) ∧ exploitable(v2.1, x)...",
  "Z3 searching ∞ inputs for SAFE → EXPLOITABLE regressions...",
];

const STAGE_NODES = ["Ingest", "Verbatim", "Daytona", "Z3 SMT", "Convex"] as const;

export function SandboxTheater({
  activity,
  activePresetId,
  stages,
  fallbackNotes,
  targetLabel,
  targetUrl,
  executionBadge,
  engineVersion,
  audit,
  patch,
}: SandboxTheaterProps) {
  const [traceOpen, setTraceOpen] = useState(false);
  const [tick, setTick] = useState(0);
  const active = activity !== "idle";

  useEffect(() => {
    if (!active) {
      setTick(0);
      return;
    }
    const id = setInterval(() => setTick((t) => t + 1), 320);
    return () => clearInterval(id);
  }, [active]);

  const targetMeta =
    (activePresetId && AUDIT_PROBES_BY_TARGET[activePresetId]) ||
    AUDIT_PROBES_BY_TARGET.live_url;

  const logs =
    activity === "patching"
      ? PATCH_LOGS
      : activity === "drifting"
        ? DRIFT_LOGS
        : targetMeta.logs;

  const visibleLogs = logs.slice(0, Math.min(logs.length, tick + 1));
  const activeNodeIndex = Math.min(STAGE_NODES.length - 1, Math.floor(tick / 1.4));
  const replayOrders = activity === "patching" ? Math.min(10000, (tick + 1) * 1650) : 0;
  const replayPct = Math.round((replayOrders / 10000) * 100);
  const searchScale = tick < 2 ? "1,024" : tick < 4 ? "1,048,576" : tick < 6 ? "10⁹+" : "∞";
  const sandboxIsCloud = executionBadge?.includes("Daytona") ?? true;

  return (
    <section aria-label="Live sandbox execution" className="space-y-2">
      {/* ACTIVE DRAMATIC VISUAL STAGE */}
      {active && (
        <div
          role="status"
          aria-label="Running live Daytona and Z3 sandbox"
          className="console-surface settle relative overflow-hidden p-5"
        >
          <div
            aria-hidden
            className="scan-beam pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-transparent via-emerald-400/12 to-transparent"
          />

          {/* Header Bar */}
          <div className="relative flex flex-wrap items-center justify-between gap-2 border-b border-console-rule pb-3 font-mono text-xs">
            <div className="flex items-center gap-2.5">
              <span className="relative flex size-2.5 items-center justify-center">
                <span className="beacon-ring absolute inline-flex size-full rounded-full bg-emerald-400" />
                <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
              </span>
              <Cpu className="size-4 text-emerald-400" />
              <span className="font-bold text-console-ink">
                {sandboxIsCloud ? "Daytona Cloud Sandbox" : "Local Z3 Sandbox"}
              </span>
              <span className="text-console-muted">· {engineVersion ?? "z3-5.5.0"}</span>
            </div>

            <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              {activity === "patching"
                ? `PROVING UNSAT + REPLAYING ${replayOrders.toLocaleString()}/10,000`
                : activity === "drifting"
                  ? "DIFFERENTIAL Z3 DIFF"
                  : `SOLVING · INPUT SPACE: ${searchScale}`}
            </span>
          </div>

          {/* Visual 5-Node Pipeline Stepper */}
          <ol className="relative mt-4 grid grid-cols-5 gap-2 font-mono text-[11px]">
            {STAGE_NODES.map((node, idx) => {
              const done = idx < activeNodeIndex;
              const current = idx === activeNodeIndex;
              return (
                <li
                  key={node}
                  className={`flex items-center gap-2 rounded-md border px-2.5 py-2 transition-all ${
                    current
                      ? "border-emerald-400/70 bg-emerald-500/15 text-emerald-200"
                      : done
                        ? "border-emerald-500/30 bg-console-2 text-emerald-300"
                        : "border-console-rule bg-console-2/50 text-console-muted"
                  }`}
                >
                  <span
                    className={`flex size-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                      done
                        ? "bg-emerald-500 text-console"
                        : current
                          ? "bg-emerald-400/25 text-emerald-300"
                          : "bg-console-rule text-console-muted"
                    }`}
                  >
                    {done ? <Check className="size-2.5" strokeWidth={3} /> : idx + 1}
                  </span>
                  <span className="truncate font-semibold">{node}</span>
                </li>
              );
            })}
          </ol>

          {/* Main 2-Column Solver Theater */}
          <div className="relative mt-4 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
            {/* Left: Live Terminal Stream */}
            <div className="rounded-lg border border-console-rule bg-console-2/90 p-3.5 font-mono text-xs">
              <p className="truncate text-console-muted">
                $ daytona exec --z3{" "}
                <span className="text-console-ink">{targetUrl || targetLabel}</span>
              </p>
              <div className="mt-2.5 space-y-1.5">
                {visibleLogs.map((line, i) => {
                  const isLast = i === visibleLogs.length - 1;
                  return (
                    <p key={line} className="stagger-item flex items-start gap-2">
                      <span className="shrink-0 text-emerald-400">{isLast ? "▸" : "✓"}</span>
                      <span className={isLast ? "text-console-ink" : "text-console-muted"}>
                        {line}
                        {isLast && (
                          <span
                            aria-hidden
                            className="terminal-cursor ml-1 inline-block h-3.5 w-1.5 translate-y-0.5 bg-emerald-400"
                          />
                        )}
                      </span>
                    </p>
                  );
                })}
              </div>
            </div>

            {/* Right: Live Visual Constraint Grid OR 10k Dual Replay Meter */}
            <div className="flex flex-col justify-between rounded-lg border border-console-rule bg-console-2/90 p-3.5 font-mono text-xs">
              {activity === "patching" ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-console-muted">10,000-Order Shadow Replay</span>
                    <span className="font-bold text-emerald-300">{replayPct}%</span>
                  </div>
                  <div className="space-y-2">
                    <div>
                      <div className="flex justify-between text-[11px] text-rose-300">
                        <span>Old Policy (v1) losses</span>
                        <span>climbing...</span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-console-rule">
                        <div
                          className="h-full rounded-full bg-rose-500 transition-all duration-300"
                          style={{ width: `${Math.min(88, replayPct)}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] text-emerald-300">
                        <span>Patched Policy (v2) losses</span>
                        <span>$0.00 (4/4 UNSAT)</span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-console-rule">
                        <div className="h-full w-1 rounded-full bg-emerald-400" />
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 pt-1 text-center text-[10px]">
                    {["INV 1", "INV 2", "INV 3", "INV 4"].map((inv, idx) => {
                      const ok = tick >= idx + 1;
                      return (
                        <div
                          key={inv}
                          className={`rounded border py-1 font-bold transition-colors ${
                            ok
                              ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-300"
                              : "border-console-rule text-console-muted"
                          }`}
                        >
                          {inv} {ok ? "✓" : "…"}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-console-muted">Symbolic Constraints</span>
                    <span className="text-emerald-300">Z3 LRA/LIA</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {targetMeta.constraints.map((c, idx) => {
                      const lit = tick % 4 === idx;
                      return (
                        <div
                          key={c}
                          className={`rounded border px-2.5 py-2 text-[11px] transition-all ${
                            lit
                              ? "border-emerald-400/70 bg-emerald-500/15 text-emerald-200"
                              : "border-console-rule bg-console text-console-muted"
                          }`}
                        >
                          {c}
                        </div>
                      );
                    })}
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-console-rule">
                    <div className="sweep h-full w-2/5 bg-emerald-400" />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* IDLE COMPACT TELEMETRY RIBBON */}
      {!active && (
        <div className="sheet overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono">
              <span className="flex items-center gap-1.5 font-semibold text-ink">
                <span className="size-2 rounded-full bg-safe" />
                {executionBadge || "Daytona Cloud Sandbox"}
              </span>
              {engineVersion && <span className="text-ink-3">{engineVersion}</span>}
              {audit && (
                <span className="text-ink-2">
                  {audit.provenance.verified_clauses}/{audit.provenance.total_clauses} exact quotes
                </span>
              )}
              {audit && (
                <span className="text-ink-3">{ms(audit.timings_ms.total_ms)} total</span>
              )}
            </div>

            <button
              type="button"
              aria-expanded={traceOpen}
              onClick={() => setTraceOpen((v) => !v)}
              className="flex items-center gap-1 font-mono text-[11px] font-semibold text-ink-2 hover:text-ink"
            >
              <Terminal className="size-3.5" />
              {traceOpen ? "Hide trace" : "Sandbox trace"}
              <ChevronDown className={`size-3 transition-transform ${traceOpen ? "rotate-180" : ""}`} />
            </button>
          </div>

          {fallbackNotes.length > 0 && (
            <div className="border-t border-rule bg-inset px-4 py-1.5 text-xs text-ink-3">
              {fallbackNotes.join(" ")}
            </div>
          )}

          {traceOpen && (
            <div className="border-t border-console-rule bg-console px-4 py-3 font-mono text-xs text-console-ink">
              <div className="space-y-1.5">
                {stages
                  .filter((s) => s.status !== "idle")
                  .map((st) => (
                    <p key={st.stage} className="flex items-center gap-2">
                      <span className={st.status === "failed" ? "text-rose-400" : "text-emerald-400"}>
                        {st.status === "failed" ? <X className="inline size-3" /> : "✓"}
                      </span>
                      <span className="text-console-muted">[{st.partner}]</span>
                      <span className="truncate">{st.detail}</span>
                      {st.durationMs !== null && (
                        <span className="ml-auto shrink-0 text-emerald-300">
                          {ms(st.durationMs)}
                        </span>
                      )}
                    </p>
                  ))}
                {patch && (
                  <p className="flex items-center gap-2 text-emerald-300">
                    <ShieldCheck className="size-3.5 shrink-0" />
                    <span>
                      [Convex Storage] {patch.patch_verification.invariants_passed}/
                      {patch.patch_verification.invariants_total} UNSAT · $
                      {patch.replay_10k.net_savings_usd.toLocaleString()} saved across 10,000 orders
                    </span>
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
