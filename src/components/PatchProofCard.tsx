"use client";

import React, { useState } from "react";
import {
  ShieldCheck,
  Wand2,
  Loader2,
  Code2,
  BarChart3,
  CheckCircle2,
  Clock,
} from "lucide-react";
import type { PatchResponseData, Replay10kData, SafetyInvariantProofData } from "@/lib/types";

interface PatchProofCardProps {
  patch: PatchResponseData | null;
  liveUrlPatch?: {
    all_unsat: boolean;
    solve_ms: number;
    invariants_passed: number;
    invariants_total: number;
    proofs: SafetyInvariantProofData[];
    patch_summary: string[];
    replay_10k: Replay10kData;
  } | null;
  isPatching: boolean;
  canRunPatch: boolean;
  onRunPatch: () => void;
}

export function PatchProofCard({
  patch,
  liveUrlPatch,
  isPatching,
  canRunPatch,
  onRunPatch,
}: PatchProofCardProps) {
  const [showDiff, setShowDiff] = useState(false);

  const verification = patch?.patch_verification ?? liveUrlPatch ?? null;
  const replay = patch?.replay_10k ?? liveUrlPatch?.replay_10k ?? null;
  const summaryBullets = patch?.patch_summary ?? liveUrlPatch?.patch_summary ?? [];

  if (!verification || !replay) {
    return (
      <div className="rounded-xl border border-dashed border-[#cfc9ba] bg-white p-5 shadow-2xs">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              Step 4 • One-Click Formal Remediation
            </div>
            <h3 className="mt-1 text-sm font-semibold text-[#141413]">
              Synthesize Patched v2 Rules, Prove UNSAT &amp; Run 10,000-Order Shadow Replay
            </h3>
            <p className="mt-1 text-xs text-stone-600">
              Generates mutually exclusive caps &amp; post-discount floors, proves all 4 safety
              invariants <code className="font-mono-tech font-semibold">UNSAT</code> across
              infinite inputs in Z3, and measures exact dollars saved on 10,000 orders.
            </p>
          </div>
          <button
            type="button"
            disabled={!canRunPatch || isPatching}
            onClick={onRunPatch}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#047857] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPatching ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Wand2 className="h-4 w-4" />
            )}
            <span>{isPatching ? "Proving UNSAT in Z3..." : "Auto-Patch & Prove UNSAT"}</span>
          </button>
        </div>
      </div>
    );
  }

  const maxBucket = Math.max(
    1,
    ...replay.distribution_buckets.flatMap((b) => [b.v1_orders, b.v2_orders]),
  );

  return (
    <div className="rounded-xl border border-emerald-300 bg-white shadow-2xs ring-1 ring-emerald-100">
      {/* Green UNSAT Certificate Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-xl border-b border-emerald-200 bg-[#ecfdf5] px-4 py-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#047857]" />
          <span className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[#047857]">
            {verification.invariants_passed}/{verification.invariants_total} SAFETY INVARIANTS
            UNSAT — 0 EXPLOITS ACROSS INFINITE INPUTS
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-white px-2 py-0.5 font-mono-tech text-[11px] font-semibold text-emerald-900">
            <Clock className="h-3 w-3 text-emerald-700" />
            {verification.solve_ms.toFixed(2)} ms
          </span>
          {patch?.code_diff && (
            <button
              type="button"
              onClick={() => setShowDiff((s) => !s)}
              className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-50"
            >
              <Code2 className="h-3 w-3" />
              <span>{showDiff ? "Hide v1→v2 Diff" : "View v1→v2 Diff"}</span>
            </button>
          )}
        </div>
      </div>

      <div className="space-y-4 p-4">
        {/* Patch Summary Bullets */}
        {summaryBullets.length > 0 && (
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {summaryBullets.map((item, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2 rounded-lg border border-emerald-100 bg-emerald-50/40 px-2.5 py-2 text-xs text-stone-800"
              >
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        )}

        {/* Per-Invariant UNSAT Proof Matrix */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {verification.proofs.map((proof) => (
            <div
              key={proof.invariant_id}
              className="flex items-start justify-between gap-2 rounded-lg border border-[#e3dfd4] bg-[#faf9f6] p-2.5"
            >
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono-tech text-[10px] font-bold text-stone-500">
                    {proof.invariant_id}
                  </span>
                  <span className="text-xs font-semibold text-[#141413]">{proof.name}</span>
                </div>
                <p className="mt-0.5 text-[11px] text-stone-600">{proof.description}</p>
              </div>
              <div className="shrink-0 text-right">
                <span
                  className={`inline-block rounded px-1.5 py-0.5 font-mono-tech text-[10px] font-bold ${
                    proof.proved_safe
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-red-100 text-red-800"
                  }`}
                >
                  {proof.status}
                </span>
                <div className="mt-0.5 font-mono-tech text-[10px] text-stone-500">
                  {proof.solve_ms.toFixed(1)} ms
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* 10,000-Order Shadow Replay Receipt */}
        <div className="rounded-xl border border-[#e3dfd4] bg-[#fcfbf8] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <BarChart3 className="h-4 w-4 text-stone-700" />
              <span className="text-xs font-semibold text-[#141413]">
                {replay.order_count.toLocaleString()}-Order Shadow Replay (Seed {replay.seed})
              </span>
            </div>
            <span className="font-mono-tech text-[11px] text-stone-500">
              Replayed in {replay.elapsed_ms.toFixed(1)} ms
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-lg border border-red-200 bg-red-50/70 p-2.5">
              <div className="font-mono-tech text-[10px] uppercase text-red-700">v1 Exposure</div>
              <div className="mt-0.5 font-mono-tech text-base font-bold text-[#c81e1e]">
                ${replay.v1_total_exposure_usd.toLocaleString("en-US", { maximumFractionDigits: 0 })}
              </div>
              <div className="text-[11px] text-red-800">
                {replay.exploited_orders_v1.toLocaleString()} exploited orders
              </div>
            </div>

            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5">
              <div className="font-mono-tech text-[10px] uppercase text-emerald-700">
                v2 Exposure
              </div>
              <div className="mt-0.5 font-mono-tech text-base font-bold text-[#047857]">
                ${replay.v2_total_exposure_usd.toLocaleString("en-US", { minimumFractionDigits: 2 })}
              </div>
              <div className="text-[11px] text-emerald-800">
                {replay.exploited_orders_v2} exploited orders
              </div>
            </div>

            <div className="rounded-lg border border-emerald-300 bg-emerald-600 p-2.5 text-white">
              <div className="font-mono-tech text-[10px] uppercase text-emerald-100">
                Verified $ Saved
              </div>
              <div className="mt-0.5 font-mono-tech text-base font-bold">
                ${replay.net_savings_usd.toLocaleString("en-US", { minimumFractionDigits: 2 })}
              </div>
              <div className="text-[11px] text-emerald-100">per 10k realistic orders</div>
            </div>

            <div className="rounded-lg border border-[#e3dfd4] bg-white p-2.5">
              <div className="font-mono-tech text-[10px] uppercase text-stone-500">
                Escalated Holds
              </div>
              <div className="mt-0.5 font-mono-tech text-base font-bold text-[#141413]">
                {replay.escalated_orders.toLocaleString()}
              </div>
              <div className="text-[11px] text-stone-500">routed to human review</div>
            </div>
          </div>

          {/* Distribution Comparison Chart */}
          <div className="mt-3.5 space-y-2">
            {replay.distribution_buckets.map((bucket) => {
              const v1Width = Math.max(
                bucket.v1_orders > 0 ? 3 : 0,
                Math.round((bucket.v1_orders / maxBucket) * 100),
              );
              const v2Width = Math.max(
                bucket.v2_orders > 0 ? 3 : 0,
                Math.round((bucket.v2_orders / maxBucket) * 100),
              );
              return (
                <div key={bucket.label} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-stone-700">{bucket.label}</span>
                    <span className="font-mono-tech text-stone-500">
                      v1: <strong className="text-red-700">{bucket.v1_orders.toLocaleString()}</strong>{" "}
                      → v2:{" "}
                      <strong className="text-emerald-700">{bucket.v2_orders.toLocaleString()}</strong>
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="h-2 overflow-hidden rounded-full bg-stone-200/70">
                      <div
                        className="h-full rounded-full bg-red-500 transition-all duration-500"
                        style={{ width: `${v1Width}%` }}
                      />
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-stone-200/70">
                      <div
                        className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                        style={{ width: `${v2Width}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Expandable Unified Code Diff */}
        {showDiff && patch?.code_diff && (
          <div className="rounded-lg border border-[#e3dfd4] bg-[#141413] p-3.5 text-stone-100">
            <div className="mb-2 font-mono-tech text-[10px] uppercase tracking-wider text-stone-400">
              Verified Rule Code Diff (v1 → v2)
            </div>
            <pre className="max-h-72 overflow-auto font-mono-tech text-[11px] leading-5">
              {patch.code_diff.split("\n").map((line, i) => {
                const cls = line.startsWith("+") && !line.startsWith("+++")
                  ? "bg-emerald-950/80 text-emerald-300"
                  : line.startsWith("-") && !line.startsWith("---")
                    ? "bg-red-950/80 text-red-300"
                    : "text-stone-300";
                return (
                  <div key={i} className={`px-1 ${cls}`}>
                    {line || " "}
                  </div>
                );
              })}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
