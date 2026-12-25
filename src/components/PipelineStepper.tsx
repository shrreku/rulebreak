"use client";

import React, { useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import type { PipelineStageTelemetry } from "@/lib/types";
import { ms } from "./format";

interface PipelineStepperProps {
  stages: PipelineStageTelemetry[];
  /** Reasons a partner call ran locally instead of in the cloud. */
  fallbackNotes: string[];
}

function StageMark({ status }: { status: PipelineStageTelemetry["status"] }) {
  if (status === "completed") return <Check aria-hidden className="size-3.5" strokeWidth={3} />;
  if (status === "failed")
    return <X aria-hidden className="size-3.5 text-loss" strokeWidth={3} />;
  if (status === "running")
    return (
      <span
        aria-hidden
        className="size-3 animate-spin rounded-full border-2 border-rule-strong border-t-ink"
      />
    );
  return <span aria-hidden className="size-2.5 rounded-full border-[1.5px] border-rule-strong" />;
}

/** The API label is too long for a fifth of the rail once a time sits beside it. */
function shortLabel(label: string): string {
  return label.replace("Auto-Patch UNSAT + 10k Replay", "Auto-Patch + 10k Replay");
}

/** "Daytona" + "Live Cloud Sandbox (Daytona f446)" says Daytona twice. */
function sourceLine(st: PipelineStageTelemetry): string {
  return st.modeBadge.includes(st.partner) ? st.modeBadge : `${st.partner}: ${st.modeBadge}`;
}

export function PipelineStepper({ stages, fallbackNotes }: PipelineStepperProps) {
  const [open, setOpen] = useState(false);
  const done = stages.filter((s) => s.status === "completed").length;
  const current = stages.find((s) => s.status === "running") ?? stages.find((s) => s.status === "failed");

  return (
    <section aria-label="Proof pipeline" className="sheet">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="pipeline-stages"
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-11 w-full items-center justify-between gap-3 px-4 text-left text-[13px] xl:hidden"
      >
        <span>
          <span className="font-medium">
            {done} of {stages.length} stages done
          </span>
          {current && <span className="text-ink-3"> {shortLabel(current.label)}</span>}
        </span>
        <ChevronDown
          aria-hidden
          className={`size-4 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      <ol
        id="pipeline-stages"
        className={`xl:grid xl:grid-cols-5 ${open ? "max-xl:border-t max-xl:border-rule" : "max-xl:hidden"}`}
      >
        {stages.map((st, i) => (
          <li
            key={st.stage}
            title={`${st.label}. ${st.detail}`}
            className={`min-w-0 border-rule px-4 py-2 ${
              i > 0 ? "border-t xl:border-l xl:border-t-0" : ""
            }`}
          >
            <div className="flex items-center gap-2 text-[13px]">
              <span className="flex size-3.5 shrink-0 items-center justify-center">
                <StageMark status={st.status} />
              </span>
              <span
                className={`min-w-0 flex-1 truncate font-medium ${
                  st.status === "idle" ? "text-ink-2" : ""
                }`}
              >
                {shortLabel(st.label)}
              </span>
              <span className="sr-only">{st.status}</span>
              {st.durationMs !== null && (
                <span className="shrink-0 font-mono text-xs tabular-nums text-ink-3">
                  {ms(st.durationMs)}
                </span>
              )}
            </div>
            <div className={`mt-0.5 pl-[22px] text-xs text-ink-3 ${open ? "" : "truncate"}`}>
              {sourceLine(st)}
            </div>
            {open && <p className="mt-1 break-words pl-[22px] text-xs text-ink-2">{st.detail}</p>}
          </li>
        ))}
      </ol>

      {fallbackNotes.length > 0 && (
        <div className="border-t border-rule bg-inset px-4 py-2 text-[13px] text-ink-2">
          <span className="font-semibold text-ink">Fell back to local. </span>
          {fallbackNotes.join(" ")}
        </div>
      )}
    </section>
  );
}
