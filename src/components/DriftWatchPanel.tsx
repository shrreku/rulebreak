"use client";

import React, { useState } from "react";
import type { DriftFlipData, DriftResponseData } from "@/lib/types";
import { money, ms, toFacts, toLedger, wordingFor } from "./format";
import { DiffView, FactList, Sweep } from "./ui";

export type DriftDirection = "regression" | "remediation";

interface DriftWatchPanelProps {
  presetId?: string;
  sourceUrl: string;
  driftTitle?: string;
  driftDescription?: string;
  driftData: DriftResponseData | null;
  pending: DriftDirection | null;
  onRunDrift: (direction: DriftDirection) => void;
}

function shortLabel(label: string): string {
  return label.split(" (")[0];
}

/** One input, scored by both policy versions. */
function FlipCard({
  flip,
  baseline,
  candidate,
  presetId,
}: {
  flip: DriftFlipData;
  baseline: string;
  candidate: string;
  presetId?: string;
}) {
  const { unit, units } = wordingFor(presetId);
  const from = toLedger(flip.v1_economics);
  const to = toLedger(flip.v2_economics);
  const toByKey = new Map(to.lines.map((l) => [l.key, l.value]));
  const reopened = flip.flip_type === "SAFE_TO_EXPLOITABLE";
  const closed = flip.flip_type === "EXPLOITABLE_TO_SAFE";
  const good = "text-safe";
  const bad = "text-loss";

  return (
    <div>
      <table className="w-full text-[13px]">
        <caption className="pb-1 text-left font-semibold">
          The same {unit}, scored by both versions
        </caption>
        <thead>
          <tr className="border-y border-ink text-right">
            <th scope="col" className="py-1 text-left font-medium text-ink-3">
              <span className="sr-only">Line</span>
            </th>
            <th scope="col" className="py-1 pl-4 font-semibold">
              {shortLabel(baseline)}
            </th>
            <th scope="col" className="py-1 pl-4 font-semibold">
              {shortLabel(candidate)}
            </th>
          </tr>
        </thead>
        <tbody>
          {from.lines.map((l) => {
            const next = toByKey.get(l.key) ?? "";
            const changed = next !== l.value;
            return (
              <tr key={l.key} className={`border-b border-rule ${changed ? "" : "text-ink-3"}`}>
                <th scope="row" className="py-[5px] text-left font-normal">
                  {l.label}
                </th>
                <td className="py-[5px] pl-4 text-right font-mono tabular-nums">{l.value}</td>
                <td
                  className={`py-[5px] pl-4 text-right font-mono tabular-nums ${changed ? "font-semibold" : ""}`}
                >
                  {next}
                </td>
              </tr>
            );
          })}
          <tr className="font-semibold">
            <th scope="row" className="pt-2 text-left">
              {to.totalLabel}
            </th>
            <td
              className={`pl-4 pt-2 text-right font-mono text-base tabular-nums ${closed ? bad : reopened ? good : ""}`}
            >
              {money(from.total)}
            </td>
            <td
              className={`pl-4 pt-2 text-right font-mono text-base tabular-nums ${closed ? good : reopened ? bad : ""}`}
            >
              {money(to.total)}
            </td>
          </tr>
        </tbody>
      </table>
      <p className="mt-3 text-[13px] text-ink-2">
        {flip.exposure_delta_per_10k_usd >= 0 ? "Added exposure" : "Removed exposure"} if 10,000{" "}
        {units} did the same:{" "}
        <span className="font-mono font-medium tabular-nums text-ink">
          {money(Math.abs(flip.exposure_delta_per_10k_usd), 0)}
        </span>
      </p>
      <details className="group mt-3">
        <summary className="text-[13px] font-medium underline decoration-rule-strong underline-offset-4 hover:decoration-ink">
          Exact input Z3 used
        </summary>
        <div className="mt-2 border-t border-ink">
          <FactList facts={toFacts(flip.counterexample_input)} />
        </div>
      </details>
    </div>
  );
}

function verdict(data: DriftResponseData, presetId?: string): React.ReactNode {
  const { unit } = wordingFor(presetId);
  const flip = data.drift_proof.flips[0];
  if (!flip) {
    return data.drift_proof.mathematically_equivalent
      ? "Both versions behave the same for every input."
      : "No input changed between safe and exploitable.";
  }
  const amount = money(Math.abs(flip.exposure_delta_per_order_usd));
  if (flip.flip_type === "SAFE_TO_EXPLOITABLE") {
    return (
      <>
        This edit reopens a loophole: <span className="text-loss">{amount} per {unit}</span>
      </>
    );
  }
  if (flip.flip_type === "EXPLOITABLE_TO_SAFE") {
    return (
      <>
        The fix closes the loophole: <span className="text-safe">{amount} per {unit}</span> kept
      </>
    );
  }
  return `The edit moves the numbers by ${amount} per ${unit}`;
}

export function DriftWatchPanel({
  presetId,
  sourceUrl,
  driftTitle,
  driftDescription,
  driftData,
  pending,
  onRunDrift,
}: DriftWatchPanelProps) {
  const [watchOpen, setWatchOpen] = useState(false);
  const busy = pending !== null;

  return (
    <section
      aria-label="Policy drift watch"
      aria-busy={busy}
      className={`sheet ${
        driftData
          ? driftData.drift_proof.safe_to_exploitable_regression
            ? "border-t-[3px] border-t-loss"
            : "border-t-[3px] border-t-safe"
          : ""
      }`}
    >
      <div className="flex flex-col justify-between gap-x-8 gap-y-4 px-5 py-4 lg:flex-row lg:items-center">
        <div className="max-w-[72ch]">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">
            Would you notice if the policy changed?
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-2">
            {presetId ? (
              <>
                Test an edit nobody reviewed.{" "}
                {driftTitle && <span className="font-medium text-ink">{driftTitle}. </span>}
                {driftDescription}
              </>
            ) : (
              "Drift tests compare two versions of a sample policy. Pick a sample above to run one, or see how this page would be watched."
            )}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          {presetId && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => onRunDrift("regression")}
                className="btn border-ink bg-ink text-white hover:not-disabled:bg-ink-2"
              >
                {pending === "regression" ? "Comparing versions" : "Test the silent edit"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onRunDrift("remediation")}
                className="btn"
              >
                {pending === "remediation" ? "Comparing versions" : "Compare v1 to the fix"}
              </button>
            </>
          )}
          <button
            type="button"
            aria-expanded={watchOpen}
            onClick={() => setWatchOpen((v) => !v)}
            className="btn"
          >
            Watch this URL
          </button>
        </div>
      </div>

      {busy && <Sweep />}

      {watchOpen && (
        <div className="border-t border-rule bg-inset px-5 py-3 text-[13px] text-ink-2">
          Every 6 hours a Convex cron fetches{" "}
          <span className="break-all font-mono text-xs text-ink">{sourceUrl}</span> with Firecrawl
          and compares it to the saved version. This public demo does not save a watch, so nothing
          is scheduled from this page.
        </div>
      )}

      {driftData && (
        <div key={driftData.direction} className="settle border-t border-rule px-5 py-4">
          <div className="flex flex-col justify-between gap-x-8 gap-y-1 sm:flex-row sm:items-baseline">
            <h3 role="status" className="text-xl font-semibold tracking-[-0.015em] text-balance">
              {verdict(driftData, presetId)}
            </h3>
            <span className="shrink-0 text-xs text-ink-3">
              {driftData.execution_badge}, {ms(driftData.drift_proof.solve_ms)}
            </span>
          </div>

          <div className="mt-4 grid gap-x-8 gap-y-6 lg:grid-cols-[1.35fr_1fr]">
            <div className="min-w-0">
              <h4 className="pb-1 text-[13px] font-semibold">
                {driftData.baseline_label} to {shortLabel(driftData.candidate_label)}
              </h4>
              <DiffView
                prose
                diff={driftData.policy_text_diff}
                added={driftData.direction === "regression" ? "loss" : "safe"}
                label="Policy text changes"
              />
            </div>
            <div className="min-w-0 space-y-6">
              {driftData.drift_proof.flips.map((flip, i) => (
                <FlipCard
                  key={i}
                  flip={flip}
                  baseline={driftData.baseline_label}
                  candidate={driftData.candidate_label}
                  presetId={presetId}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
