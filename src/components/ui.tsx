import React from "react";
import type { PartnerMode } from "@/lib/types";
import type { Fact } from "./format";

/** Filled = cloud, ring = running locally, dashed ring = not configured. */
export function ModeDot({ mode }: { mode: PartnerMode }) {
  const shape =
    mode === "live_cloud"
      ? "border-ink bg-ink"
      : mode === "local_verified"
        ? "border-ink"
        : "border-dashed border-ink-3";
  return (
    <span
      aria-hidden
      className={`inline-block size-2 shrink-0 rounded-full border-[1.5px] ${shape}`}
    />
  );
}

export function ProofTag({ status }: { status: string }) {
  const tone = status === "UNSAT" ? "bg-safe" : status === "SAT" ? "bg-loss" : "bg-ink-3";
  return (
    <span
      className={`inline-block rounded-[2px] px-1.5 py-px font-mono text-xs font-semibold text-white ${tone}`}
    >
      {status}
    </span>
  );
}

export function FactList({ facts }: { facts: Fact[] }) {
  return (
    <dl>
      {facts.map((f) => (
        <div
          key={f.key}
          title={f.key}
          className={`flex items-baseline justify-between gap-4 border-b border-rule py-1 text-[13px] ${
            f.quiet ? "text-ink-3" : ""
          }`}
        >
          <dt className={f.quiet ? "" : "text-ink-2"}>{f.label}</dt>
          <dd className={`text-right font-mono tabular-nums ${f.quiet ? "" : "font-medium"}`}>
            {f.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Thin indeterminate bar for work in progress. */
export function Sweep() {
  return (
    <div aria-hidden className="h-0.5 overflow-hidden bg-rule">
      <div className="sweep h-full w-1/3 bg-ink" />
    </div>
  );
}

interface DiffViewProps {
  diff: string;
  /** Whether the added lines are the fix or the problem. */
  added: "safe" | "loss";
  /** Policy prose wraps; code scrolls sideways. */
  prose?: boolean;
  label: string;
}

export function DiffView({ diff, added, prose = false, label }: DiffViewProps) {
  // The first two lines are the ---/+++ file header, which the panel already titles.
  const lines = diff.split("\n").filter((l, i) => !(i < 2 && /^(---|\+\+\+)/.test(l)));
  const addTone = added === "safe" ? "bg-safe-wash" : "bg-loss-wash";
  const cutTone = added === "safe" ? "bg-loss-wash" : "bg-safe-wash";

  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="scroll-quiet max-h-[24rem] overflow-auto border border-rule bg-sheet"
    >
      <div
        className={
          prose
            ? "font-serif text-[13px] leading-[1.55]"
            : "w-max min-w-full font-mono text-xs leading-5"
        }
      >
        {lines.map((line, i) => {
          if (line.startsWith("@@")) {
            return i === 0 ? null : <div key={i} aria-hidden className="h-3 bg-inset" />;
          }
          const sign = line.startsWith("+") ? "+" : line.startsWith("-") ? "\u2212" : "";
          const tone = sign === "+" ? addTone : sign ? cutTone : "text-ink-3";
          return (
            <div key={i} className={`flex gap-3 px-3 ${prose ? "py-1" : ""} ${tone}`}>
              <span className="w-2 shrink-0 font-mono font-semibold">{sign}</span>
              <span
                className={prose ? "min-w-0 whitespace-pre-wrap break-words" : "whitespace-pre"}
              >
                {line.slice(1) || " "}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
