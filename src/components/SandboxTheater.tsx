"use client";

import React, { useEffect, useState } from "react";
import { Check, ChevronDown, Cpu, Terminal, X } from "lucide-react";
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

const AUDIT_PROBES_BY_TARGET: Record<string, string[]> = {
  ecommerce_promo: [
    "Locking exact character spans...",
    "Daytona sandbox · Z3 solving 2^6 promo combos × continuous cart...",
    "Found counterexample: $200 cart + 5 codes + FREE_SHIP → -$125.00",
  ],
  ups_carrier_surcharges: [
    "Locking exact tariff & surcharge spans...",
    "Daytona sandbox · Z3 solving dimensional weight + waiver combos...",
    "Found counterexample: DIM_WAIVER + rebate → -$264.30/parcel",
  ],
  saas_sla_refund: [
    "Locking exact MSA & SLA spans...",
    "Daytona sandbox · Z3 solving outage credit + refund stack...",
    "Found counterexample: 230% payout → -$32,500/account",
  ],
  fintech_reg_z_fees: [
    "Locking exact cardholder fee spans...",
    "Daytona sandbox · Z3 checking Reg Z 25% & MLA 36% caps...",
    "Found counterexample: $500 starter limit → $395 overcharge",
  ],
  live_url: [
    "Firecrawl v2 scraping live page...",
    "Filtering nav links · locking verbatim quotes...",
    "Daytona sandbox · Z3 checking billing & stacking invariants...",
  ],
};

const PATCH_PROBES = [
  "Proving 4/4 safety invariants UNSAT across ∞ inputs...",
  "Replaying 10,000 seeded orders (v1 vs v2)...",
  "Saving JSON proof bundle to Convex Storage...",
];

const DRIFT_PROBES = [
  "Diffing safe baseline (v2) vs unreviewed edit (v2.1)...",
  "Z3 searching ∞ inputs for SAFE → EXPLOITABLE flips...",
];

const SHORT_STAGE: Record<PipelineStageTelemetry["stage"], string> = {
  crawl: "Read",
  compile_provenance: "Quotes",
  z3_exploit: "Z3 Solve",
  patch_unsat: "Patch + 10k",
  drift_watch: "Drift",
};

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
    const id = setInterval(() => setTick((t) => t + 1), 360);
    return () => clearInterval(id);
  }, [active]);

  const probes =
    activity === "patching"
      ? PATCH_PROBES
      : activity === "drifting"
        ? DRIFT_PROBES
        : (activePresetId && AUDIT_PROBES_BY_TARGET[activePresetId]) ||
          AUDIT_PROBES_BY_TARGET.live_url;

  const visibleLogs = probes.slice(0, Math.min(probes.length, tick + 1));
  const simulatedOrders = activity === "patching" ? Math.min(10000, (tick + 1) * 1850) : 0;
  const searchScale = tick < 2 ? "10³" : tick < 4 ? "10⁶" : "∞";
  const sandboxIsCloud = executionBadge?.includes("Daytona") ?? true;

  return (
    <section aria-label="Live sandbox status" className="space-y-2">
      {/* Ultra-slim single-row status strip */}
      <div className="sheet flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3.5 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="flex items-center gap-2 font-mono font-semibold text-ink">
            <span className="relative flex size-2 items-center justify-center">
              {active && (
                <span className="beacon-ring absolute inline-flex size-full rounded-full bg-safe-glow" />
              )}
              <span
                className={`relative inline-flex size-2 rounded-full ${
                  active ? "bg-safe-glow" : "bg-safe"
                }`}
              />
            </span>
            {active
              ? activity === "patching"
                ? `Proving patch + ${simulatedOrders.toLocaleString()}/10k orders...`
                : activity === "drifting"
                  ? "Checking edit drift in Z3..."
                  : `Solving ${targetLabel} in Daytona...`
              : executionBadge || "Daytona Cloud Sandbox"}
          </span>

          <ol className="hidden items-center gap-2.5 md:flex">
            {stages.map((st) => (
              <li
                key={st.stage}
                title={st.detail}
                className="flex items-center gap-1 text-[11px]"
              >
                {st.status === "completed" ? (
                  <Check className="size-3 text-safe" strokeWidth={3} />
                ) : st.status === "failed" ? (
                  <X className="size-3 text-loss" strokeWidth={3} />
                ) : st.status === "running" ? (
                  <span className="size-2 animate-pulse rounded-full bg-safe-glow" />
                ) : (
                  <span className="size-1.5 rounded-full bg-rule-strong" />
                )}
                <span className={st.status === "idle" ? "text-ink-3" : "font-medium text-ink"}>
                  {SHORT_STAGE[st.stage]}
                </span>
                {st.durationMs !== null && (
                  <span className="font-mono text-[10px] tabular-nums text-ink-3">
                    {ms(st.durationMs)}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </div>

        <button
          type="button"
          aria-expanded={active || traceOpen}
          onClick={() => setTraceOpen((v) => !v)}
          className="flex items-center gap-1 font-mono text-[11px] font-medium text-ink-2 hover:text-ink"
        >
          <Terminal className="size-3" />
          <span>{traceOpen ? "Hide console" : "Sandbox"}</span>
          <ChevronDown
            className={`size-3 transition-transform ${active || traceOpen ? "rotate-180" : ""}`}
          />
        </button>
      </div>

      {fallbackNotes.length > 0 && (
        <p className="px-1 text-xs text-ink-3">{fallbackNotes.join(" ")}</p>
      )}

      {/* Sleek Animated Dark-Obsidian Sandbox Console */}
      {(active || traceOpen) && (
        <div
          role={active ? "status" : "region"}
          aria-label="Live Daytona and Z3 sandbox console"
          className="console-surface settle relative overflow-hidden"
        >
          {active && (
            <div
              aria-hidden
              className="scan-beam pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-transparent via-emerald-400/12 to-transparent"
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-console-rule bg-console-2 px-3.5 py-1.5 font-mono text-[11px]">
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1" aria-hidden>
                <span className="size-2 rounded-full bg-rose-500/80" />
                <span className="size-2 rounded-full bg-amber-400/80" />
                <span className="size-2 rounded-full bg-emerald-400/80" />
              </span>
              <Cpu className="size-3 text-emerald-400" />
              <span className="font-semibold text-console-ink">
                {sandboxIsCloud ? "daytona-cloud-sandbox" : "local-z3-sandbox"}
              </span>
              <span className="text-console-muted">{engineVersion ?? "z3-5.5.0"}</span>
            </div>

            <div className="flex items-center gap-2.5">
              {active && (
                <span className="text-emerald-300">
                  {activity === "patching"
                    ? `${simulatedOrders.toLocaleString()} / 10,000 orders`
                    : `combos: ${searchScale}`}
                </span>
              )}
              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-semibold text-emerald-300">
                {active ? "LIVE" : "READY"}
              </span>
            </div>
          </div>

          <div className="space-y-1.5 px-3.5 py-3 font-mono text-xs">
            {active ? (
              <>
                <p className="truncate text-console-muted">
                  $ daytona exec --z3 <span className="text-console-ink">{targetUrl || targetLabel}</span>
                </p>
                {visibleLogs.map((line, i) => {
                  const isLast = i === visibleLogs.length - 1;
                  return (
                    <p key={line} className="stagger-item flex items-center gap-2">
                      <span className="text-emerald-400">{isLast ? "▸" : "✓"}</span>
                      <span className={isLast ? "text-console-ink" : "text-console-muted"}>
                        {line}
                        {isLast && (
                          <span
                            aria-hidden
                            className="terminal-cursor ml-1 inline-block h-3 w-1.5 translate-y-0.5 bg-emerald-400"
                          />
                        )}
                      </span>
                    </p>
                  );
                })}
                <div className="pt-1.5">
                  <div className="h-1 overflow-hidden rounded-full bg-console-rule">
                    <div
                      className={
                        activity === "patching"
                          ? "h-full bg-emerald-400 transition-all duration-300"
                          : "sweep h-full w-2/5 bg-emerald-400"
                      }
                      style={
                        activity === "patching"
                          ? { width: `${Math.min(100, (simulatedOrders / 10000) * 100)}%` }
                          : undefined
                      }
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                {stages
                  .filter((s) => s.status !== "idle")
                  .map((st) => (
                    <p key={st.stage} className="flex items-center gap-2">
                      <span className={st.status === "failed" ? "text-rose-400" : "text-emerald-400"}>
                        {st.status === "failed" ? "✗" : "✓"}
                      </span>
                      <span className="text-console-muted">[{st.partner}]</span>
                      <span className="truncate text-console-ink">{st.detail}</span>
                      {st.durationMs !== null && (
                        <span className="ml-auto shrink-0 text-emerald-300/90">{ms(st.durationMs)}</span>
                      )}
                    </p>
                  ))}
                {audit && patch && (
                  <p className="flex items-center gap-2 text-emerald-300">
                    <span>✓</span>
                    <span>
                      [Convex Storage] Saved proof bundle · {patch.patch_verification.invariants_passed}/
                      {patch.patch_verification.invariants_total} UNSAT · $
                      {patch.replay_10k.net_savings_usd.toLocaleString()} saved
                    </span>
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
