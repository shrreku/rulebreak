"use client";

import React, { useState } from "react";
import {
  GitCompareArrows,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  BellRing,
  Clock,
} from "lucide-react";
import type { DriftResponseData } from "@/lib/types";

interface DriftWatchPanelProps {
  presetId?: string;
  sourceUrl: string;
  driftTitle?: string;
  driftDescription?: string;
  driftData: DriftResponseData | null;
  isLoading: boolean;
  onRunDrift: (direction: "regression" | "remediation") => void;
}

export function DriftWatchPanel({
  presetId,
  sourceUrl,
  driftTitle,
  driftDescription,
  driftData,
  isLoading,
  onRunDrift,
}: DriftWatchPanelProps) {
  const [watchArmed, setWatchArmed] = useState(false);

  return (
    <section className="rounded-xl border border-[#e3dfd4] bg-white shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e3dfd4] px-4 py-3.5">
        <div>
          <div className="flex items-center gap-2">
            <GitCompareArrows className="h-4 w-4 text-stone-700" />
            <h2 className="text-sm font-semibold text-[#141413]">
              Step 5 • Policy Drift Watch (Z3 Blast-Radius Diff)
            </h2>
            <span className="font-mono-tech rounded border border-[#cfc9ba] bg-[#f7f6f2] px-2 py-0.5 text-[10px] font-medium text-stone-600">
              Convex Crons (6h) + Firecrawl
            </span>
          </div>
          <p className="mt-0.5 text-xs text-stone-600">
            {driftDescription ||
              "Compare two policy versions in Z3 and prove exact concrete counterexamples that flipped from SAFE → EXPLOITABLE (or vice versa)."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {presetId && (
            <>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => onRunDrift("regression")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-900 transition hover:bg-red-100 disabled:opacity-50"
              >
                {isLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5" />
                )}
                <span>Simulate Silent Edit (SAFE → EXPLOITABLE)</span>
              </button>

              <button
                type="button"
                disabled={isLoading}
                onClick={() => onRunDrift("remediation")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Diff v1 → v2 Fix</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setWatchArmed((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              watchArmed
                ? "border-emerald-400 bg-emerald-600 text-white"
                : "border-[#cfc9ba] bg-[#141413] text-white hover:bg-stone-800"
            }`}
          >
            <BellRing className="h-3.5 w-3.5" />
            <span>{watchArmed ? "Watch Armed (6h Cron)" : "Arm URL Drift Watch"}</span>
          </button>
        </div>
      </div>

      {watchArmed && (
        <div className="border-b border-emerald-200 bg-emerald-50/70 px-4 py-2 text-xs text-emerald-900">
          Monitoring <span className="font-mono-tech font-semibold">{sourceUrl}</span> every 6 hours
          via <code className="font-mono-tech">convex/crons.ts</code> → Firecrawl snapshot hash +
          Z3 blast-radius diff.
        </div>
      )}

      {!driftData ? (
        <div className="p-4 text-xs text-stone-600">
          Click{" "}
          <strong className="text-stone-900">
            Simulate Silent Edit ({driftTitle || "Vendor Edit"})
          </strong>{" "}
          to run Z3 blast-radius diffing and extract the exact concrete counterexample that flips
          from <span className="font-mono-tech font-semibold text-emerald-700">SAFE</span> to{" "}
          <span className="font-mono-tech font-semibold text-red-700">EXPLOITABLE</span>.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-2">
          {/* Left: Policy Text Diff */}
          <div className="rounded-lg border border-[#e3dfd4] bg-[#141413] p-3.5 text-stone-100">
            <div className="mb-2 flex items-center justify-between font-mono-tech text-[10px] uppercase tracking-wider text-stone-400">
              <span>
                {driftData.baseline_label} → {driftData.candidate_label}
              </span>
              <span className="inline-flex items-center gap-1 text-stone-300">
                <Clock className="h-3 w-3" />
                {driftData.drift_proof.solve_ms.toFixed(2)} ms
              </span>
            </div>
            <pre className="max-h-64 overflow-auto font-mono-tech text-[11px] leading-5">
              {driftData.policy_text_diff.split("\n").map((line, i) => {
                const cls = line.startsWith("+") && !line.startsWith("+++")
                  ? "bg-red-950/70 text-red-200"
                  : line.startsWith("-") && !line.startsWith("---")
                    ? "bg-emerald-950/70 text-emerald-200"
                    : "text-stone-400";
                return (
                  <div key={i} className={`px-1 ${cls}`}>
                    {line || " "}
                  </div>
                );
              })}
            </pre>
          </div>

          {/* Right: Z3 Flip Counterexamples */}
          <div className="space-y-3">
            {driftData.drift_proof.flips.map((flip, idx) => {
              const isRegression = flip.flip_type === "SAFE_TO_EXPLOITABLE";
              return (
                <div
                  key={idx}
                  className={`rounded-lg border p-3.5 ${
                    isRegression
                      ? "border-red-300 bg-red-50/70"
                      : "border-emerald-300 bg-emerald-50/70"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`font-mono-tech text-[11px] font-bold uppercase tracking-wider ${
                        isRegression ? "text-[#c81e1e]" : "text-[#047857]"
                      }`}
                    >
                      {isRegression
                        ? "REGRESSION PROVEN: SAFE → EXPLOITABLE"
                        : "REMEDIATION PROVEN: EXPLOITABLE → SAFE"}
                    </span>
                    <span className="font-mono-tech rounded bg-white px-2 py-0.5 text-[11px] font-bold text-[#141413] ring-1 ring-stone-200">
                      Δ{" "}
                      {flip.exposure_delta_per_10k_usd >= 0 ? "+" : "-"}$
                      {Math.abs(flip.exposure_delta_per_10k_usd).toLocaleString("en-US", {
                        maximumFractionDigits: 0,
                      })}{" "}
                      / 10k
                    </span>
                  </div>

                  <p className="mt-1.5 text-xs leading-relaxed text-stone-800">
                    {flip.explanation}
                  </p>

                  <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                    {Object.entries(flip.counterexample_input).map(([k, v]) => (
                      <div
                        key={k}
                        className="flex items-center justify-between rounded border border-stone-200/80 bg-white px-2 py-1 font-mono-tech text-[10px]"
                      >
                        <span className="truncate text-stone-500">{k}</span>
                        <span className="font-semibold text-[#141413]">{String(v)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
