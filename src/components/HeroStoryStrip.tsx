"use client";

import React from "react";
import { Check, Play, Square } from "lucide-react";

export type GuidedStep = 1 | 2 | 3;

interface HeroStoryStripProps {
  currentStep: GuidedStep;
  hasExploit: boolean;
  hasPatch: boolean;
  hasDrift: boolean;
  isCleanLivePage: boolean;
  isBusy: boolean;
  isTourRunning: boolean;
  onStartTour: () => void;
  onStopTour: () => void;
  onJumpToStep: (step: GuidedStep) => void;
}

export function HeroStoryStrip({
  currentStep,
  hasExploit,
  hasPatch,
  hasDrift,
  isCleanLivePage,
  isBusy,
  isTourRunning,
  onStartTour,
  onStopTour,
  onJumpToStep,
}: HeroStoryStripProps) {
  const steps: Array<{ num: GuidedStep; label: string; done: boolean }> = [
    { num: 1, label: "Find loophole", done: hasExploit || isCleanLivePage },
    { num: 2, label: "Prove fix", done: hasPatch || isCleanLivePage },
    { num: 3, label: "Catch edits", done: hasDrift },
  ];

  return (
    <section
      aria-label="RuleBreak overview"
      className="flex flex-col justify-between gap-3 px-1 py-1.5 lg:flex-row lg:items-center"
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="text-[clamp(1.2rem,1rem+0.8vw,1.5rem)] font-bold tracking-[-0.02em] text-ink">
          Find the order that breaks your pricing{" "}
          <span className="text-loss">— and prove the fix.</span>
        </h1>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <ol
          aria-label="Steps"
          className="flex items-center gap-1 rounded-control border border-rule bg-sheet p-1 text-xs"
        >
          {steps.map((s) => {
            const active = currentStep === s.num;
            return (
              <li key={s.num}>
                <button
                  type="button"
                  onClick={() => onJumpToStep(s.num)}
                  className={`flex items-center gap-1.5 rounded-[3px] px-2.5 py-1 font-medium transition-colors ${
                    active
                      ? "bg-ink text-white"
                      : s.done
                        ? "text-safe hover:bg-safe-wash"
                        : "text-ink-2 hover:bg-inset"
                  }`}
                >
                  <span
                    className={`flex size-4 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                      s.done && !active
                        ? "bg-safe text-white"
                        : active
                          ? "bg-white/20 text-white"
                          : "bg-inset text-ink-2"
                    }`}
                  >
                    {s.done ? <Check className="size-2.5" strokeWidth={3} /> : s.num}
                  </span>
                  {s.label}
                </button>
              </li>
            );
          })}
        </ol>

        {isTourRunning ? (
          <button
            type="button"
            onClick={onStopTour}
            className="btn min-h-9 border-loss bg-loss px-3.5 text-xs text-white hover:not-disabled:opacity-90"
          >
            <Square className="size-3 fill-current" />
            Stop demo
          </button>
        ) : (
          <button
            type="button"
            disabled={isBusy}
            onClick={onStartTour}
            className="btn min-h-9 border-ink bg-ink px-3.5 text-xs text-white hover:not-disabled:bg-ink-2"
          >
            <Play className="size-3 fill-current" />
            Run live demo
          </button>
        )}
      </div>
    </section>
  );
}
