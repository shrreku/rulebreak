"use client";

import React from "react";
import { Check, Play, ShieldAlert, ShieldCheck, Square, Radar } from "lucide-react";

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
  const steps: Array<{
    num: GuidedStep;
    title: string;
    subtitle: string;
    done: boolean;
    active: boolean;
    icon: React.ReactNode;
  }> = [
    {
      num: 1,
      title: "Find the Loophole",
      subtitle: isCleanLivePage
        ? "Verified clean (0 loopholes)"
        : hasExploit
          ? "Exact losing order caught"
          : "Math engine hunts edge cases",
      done: hasExploit || isCleanLivePage,
      active: currentStep === 1,
      icon: <ShieldAlert className="size-3.5" />,
    },
    {
      num: 2,
      title: "Prove the Fix",
      subtitle: hasPatch
        ? "0 exploits + 10k orders replayed"
        : isCleanLivePage
          ? "No patch needed"
          : "1-click rewrite & proof",
      done: hasPatch || isCleanLivePage,
      active: currentStep === 2,
      icon: <ShieldCheck className="size-3.5" />,
    },
    {
      num: 3,
      title: "Guard Against Edits",
      subtitle: hasDrift
        ? "Silent edit regression caught"
        : "Test edits & watch live URLs",
      done: hasDrift,
      active: currentStep === 3,
      icon: <Radar className="size-3.5" />,
    },
  ];

  return (
    <section aria-label="How RuleBreak works" className="sheet overflow-hidden">
      <div className="flex flex-col justify-between gap-4 px-5 py-4 lg:flex-row lg:items-center">
        <div className="max-w-[66ch]">
          <h1 className="text-[clamp(1.25rem,1.05rem+0.8vw,1.65rem)] font-bold leading-tight tracking-[-0.02em] text-ink">
            Catch money-losing loopholes in pricing rules{" "}
            <span className="text-loss">— before customers do.</span>
          </h1>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-2">
            Pick a real policy below or paste any live pricing URL. RuleBreak locks every quote
            character-for-character, runs a mathematical prover inside a live{" "}
            <strong className="font-semibold text-ink">Daytona cloud sandbox</strong> to find the
            exact order that loses money, and mathematically proves a 1-click fix.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isTourRunning ? (
            <button
              type="button"
              onClick={onStopTour}
              className="btn min-h-10 border-loss bg-loss px-4 text-white hover:not-disabled:opacity-90"
            >
              <Square className="size-3.5 fill-current" />
              Stop guided demo
            </button>
          ) : (
            <button
              type="button"
              disabled={isBusy}
              onClick={onStartTour}
              className="btn min-h-10 border-ink bg-ink px-4 text-white hover:not-disabled:bg-ink-2"
            >
              <Play className="size-3.5 fill-current" />
              Watch 3-step live demo
            </button>
          )}
        </div>
      </div>

      <ol
        aria-label="Three-step workflow"
        className="grid border-t border-rule bg-inset sm:grid-cols-3"
      >
        {steps.map((s, idx) => (
          <li
            key={s.num}
            className={idx > 0 ? "border-t border-rule sm:border-l sm:border-t-0" : ""}
          >
            <button
              type="button"
              onClick={() => onJumpToStep(s.num)}
              className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                s.active ? "bg-sheet" : "hover:bg-sheet/70"
              }`}
            >
              <span
                className={`flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold transition-colors ${
                  s.done
                    ? "bg-safe text-white"
                    : s.active
                      ? "bg-ink text-white"
                      : "border border-rule-strong bg-sheet text-ink-2"
                }`}
              >
                {s.done ? <Check className="size-3.5" strokeWidth={3} /> : s.num}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                  {s.icon}
                  <span className="truncate">{s.title}</span>
                </span>
                <span className="block truncate text-xs text-ink-3">{s.subtitle}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
