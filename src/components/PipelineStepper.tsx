"use client";

import React from "react";
import { CheckCircle2, Circle, Loader2, AlertTriangle, ArrowRight } from "lucide-react";
import type { PipelineStageTelemetry } from "@/lib/types";

interface PipelineStepperProps {
  stages: PipelineStageTelemetry[];
  isRunning: boolean;
}

export function PipelineStepper({ stages, isRunning }: PipelineStepperProps) {
  return (
    <div className="rounded-xl border border-[#e3dfd4] bg-white p-3.5 shadow-2xs">
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-5">
        {stages.map((st, idx) => {
          const isCompleted = st.status === "completed";
          const isFailed = st.status === "failed";
          const isActive = st.status === "running" || (isRunning && st.status === "idle" && idx === 0);

          return (
            <div
              key={st.stage}
              className={`relative flex flex-col justify-between rounded-lg border p-3 transition ${
                isFailed
                  ? "border-red-300 bg-red-50/70"
                  : isCompleted
                    ? "border-emerald-200/90 bg-emerald-50/40"
                    : isActive
                      ? "border-stone-400 bg-stone-50"
                      : "border-[#e3dfd4] bg-[#faf9f6]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {isActive ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-stone-700" />
                  ) : isFailed ? (
                    <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
                  ) : isCompleted ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                  ) : (
                    <Circle className="h-3.5 w-3.5 text-stone-300" />
                  )}
                  <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                    Stage {idx + 1}
                  </span>
                </div>
                {st.durationMs !== null && (
                  <span className="font-mono-tech rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-medium text-stone-700 ring-1 ring-stone-200/80">
                    {st.durationMs.toFixed(1)} ms
                  </span>
                )}
              </div>

              <div className="mt-1.5 text-xs font-semibold text-[#141413]">
                {st.label}
              </div>

              <div className="mt-1 line-clamp-2 text-[11px] leading-snug text-stone-600">
                {st.detail}
              </div>

              <div className="mt-2 flex items-center justify-between gap-1 border-t border-stone-200/60 pt-1.5">
                <span className="font-mono-tech text-[10px] font-medium text-stone-500">
                  {st.partner}
                </span>
                <span className="truncate rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-stone-700 ring-1 ring-stone-200/70">
                  {st.modeBadge}
                </span>
              </div>

              {idx < stages.length - 1 && (
                <ArrowRight className="pointer-events-none absolute -right-2.5 top-1/2 hidden h-3.5 w-3.5 -translate-y-1/2 text-stone-300 md:block" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
