"use client";

import React, { useState } from "react";
import { ArrowRight, Check, Download, Sparkles } from "lucide-react";
import type { PatchResponseData, Replay10kData, SafetyInvariantProofData } from "@/lib/types";
import { count, money, ms, wordingFor } from "./format";
import { DiffView, ProofTag, Sweep } from "./ui";
import { useCountUp } from "./useCountUp";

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
  beforeProofs: SafetyInvariantProofData[];
  executionBadge: string;
  presetId?: string;
  isPatching: boolean;
  canRunPatch: boolean;
  onRunPatch: () => void;
  onGoToDrift?: () => void;
}

export function PatchProofCard({
  patch,
  liveUrlPatch,
  beforeProofs,
  executionBadge,
  presetId,
  isPatching,
  canRunPatch,
  onRunPatch,
  onGoToDrift,
}: PatchProofCardProps) {
  const [showDiff, setShowDiff] = useState(false);

  const verification = patch?.patch_verification ?? liveUrlPatch ?? null;
  const replay = patch?.replay_10k ?? liveUrlPatch?.replay_10k ?? null;
  const changes = patch?.patch_summary ?? liveUrlPatch?.patch_summary ?? [];

  const animatedSaved = useCountUp(
    replay ? replay.net_savings_usd : 0,
    780,
    replay ? `${replay.seed}-${replay.net_savings_usd}` : "none",
  );
  const animatedV1Loss = useCountUp(
    replay ? replay.v1_total_exposure_usd : 0,
    620,
    replay ? `${replay.seed}-${replay.v1_total_exposure_usd}` : "none",
  );

  if (!verification || !replay) {
    if (!canRunPatch) return null;
    return (
      <section
        aria-label="Auto-patch"
        aria-busy={isPatching}
        className="sheet overflow-hidden border-l-[3px] border-l-safe"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <div>
            <h2 className="text-[15px] font-bold text-ink">
              Fix the loophole &amp; prove 0 exploits
            </h2>
            <p className="text-xs text-ink-3">
              Rewrites rules · proves 4/4 UNSAT · replays 10,000 orders
            </p>
          </div>
          <button
            type="button"
            disabled={isPatching}
            onClick={onRunPatch}
            className={`btn min-h-10 shrink-0 border-safe bg-safe px-4 text-xs text-white hover:not-disabled:border-safe-deep hover:not-disabled:bg-safe-deep disabled:opacity-80 ${
              !isPatching ? "cta-pulse-safe" : ""
            }`}
          >
            <Sparkles className="size-3.5" />
            {isPatching ? "Proving fix..." : "Auto-Patch & Prove"}
          </button>
        </div>
        {isPatching && <Sweep />}
      </section>
    );
  }

  const { units } = wordingFor(presetId);
  const before = new Map(beforeProofs.map((p) => [p.invariant_id, p]));
  const allSafe = verification.all_unsat;
  const safeBucket = replay.distribution_buckets.find((b) => /^zero/i.test(b.label));
  const lossBuckets = replay.distribution_buckets.filter((b) => b !== safeBucket);
  const peak = Math.max(1, ...lossBuckets.flatMap((b) => [b.v1_orders, b.v2_orders]));

  return (
    <section
      aria-label="Patch proof"
      className={`sheet settle overflow-hidden border-t-[3px] ${allSafe ? "border-t-safe" : "border-t-loss"}`}
    >
      <div className="px-5 py-4">
        {/* Compact Hero Savings Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold tracking-[-0.02em]">
            Patched. <span className="text-safe">0 exploits possible.</span>
          </h2>
          <span className="rounded bg-safe-wash px-2.5 py-1 font-mono text-xs font-bold text-safe">
            {verification.invariants_passed}/{verification.invariants_total} UNSAT ·{" "}
            {ms(verification.solve_ms)}
          </span>
        </div>

        {/* 10k Order Impact Trio */}
        <div className="mt-3 grid grid-cols-3 items-center gap-2 rounded border border-rule bg-inset p-3 text-center sm:text-left">
          <div>
            <p className="text-[11px] text-ink-3">Old (v1)</p>
            <p className="font-mono text-base font-bold tabular-nums text-loss">
              {money(animatedV1Loss)}
            </p>
            <p className="text-[11px] text-ink-3">{count(replay.exploited_orders_v1)} leaking</p>
          </div>
          <div className="border-x border-rule px-2">
            <p className="text-[11px] text-ink-3">Fixed (v2)</p>
            <p className="font-mono text-base font-bold tabular-nums text-safe">
              {money(replay.v2_total_exposure_usd)}
            </p>
            <p className="text-[11px] text-ink-3">{count(replay.exploited_orders_v2)} leaking</p>
          </div>
          <div className="pl-1">
            <p className="text-[11px] font-semibold text-safe">Saved / 10k</p>
            <p className="font-mono text-xl font-bold tabular-nums text-safe">
              {money(animatedSaved)}
            </p>
          </div>
        </div>

        {/* Unmistakable Step 3 Handoff right beneath the savings card */}
        {onGoToDrift && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rule-strong bg-sheet px-4 py-2.5">
            <span className="text-xs font-medium text-ink-2">
              Fixed &amp; proven safe. See what happens if someone edits one clause next month:
            </span>
            <button
              type="button"
              onClick={onGoToDrift}
              className="btn min-h-8 shrink-0 border-ink bg-ink px-3.5 text-xs text-white hover:bg-ink-2"
            >
              Next: Simulate a Silent Edit (Step 3) →
            </button>
          </div>
        )}

        {/* Compact 2x2 Safety Check Grid */}
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {verification.proofs.map((proof, idx) => {
            const was = before.get(proof.invariant_id);
            return (
              <li
                key={proof.invariant_id}
                style={{ animationDelay: `${idx * 65}ms` }}
                title={proof.description}
                className="stagger-item flex items-center justify-between gap-2 rounded border border-rule bg-sheet px-3 py-2 text-xs"
              >
                <span className="flex min-w-0 items-center gap-1.5 font-medium text-ink">
                  <Check className="size-3.5 shrink-0 text-safe" strokeWidth={3} />
                  <span className="truncate">{proof.name}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1">
                  {was && (
                    <>
                      <span className="font-mono text-[10px] font-semibold text-loss">
                        {was.status === "SAT" ? "FAIL" : was.status}
                      </span>
                      <ArrowRight className="size-2.5 text-ink-3" />
                    </>
                  )}
                  <ProofTag status={proof.status} />
                </span>
              </li>
            );
          })}
        </ul>

        {/* Compact Visual Loss Bar Chart */}
        <figure className="mt-4 rounded border border-rule bg-inset p-3">
          <figcaption className="flex items-center justify-between text-xs">
            <span className="font-semibold text-ink">
              10,000 {units} replayed (v1 vs v2)
            </span>
            <span className="flex gap-3 text-[11px] text-ink-2">
              <span className="flex items-center gap-1">
                <span aria-hidden className="size-2 rounded-[2px] bg-loss" /> v1
              </span>
              <span className="flex items-center gap-1">
                <span aria-hidden className="size-2 rounded-[2px] bg-safe-mark" /> v2
              </span>
            </span>
          </figcaption>
          <div className="mt-2 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5 text-xs">
            {lossBuckets.map((b, idx) => (
              <React.Fragment key={b.label}>
                <span className="text-[11px] text-ink-2">
                  {b.label.replace(/ (Severe )?(Exposure|Exploit)$/, "")}
                </span>
                <span className="flex flex-col gap-0.5 border-l border-rule-strong">
                  {(
                    [
                      ["v1", b.v1_orders, "bg-loss"],
                      ["v2", b.v2_orders, "bg-safe-mark"],
                    ] as const
                  ).map(([name, n, tone]) => (
                    <span key={name} className="flex h-3.5 items-center gap-1.5">
                      {n > 0 && (
                        <span
                          aria-hidden
                          className={`bar-grow h-2 min-w-0.5 rounded-r-[3px] ${tone}`}
                          style={{
                            width: `${(n / peak) * 82}%`,
                            animationDelay: `${idx * 70}ms`,
                          }}
                        />
                      )}
                      <span
                        className={`font-mono text-[11px] tabular-nums ${n > 0 ? "font-medium" : "pl-1 text-ink-3"}`}
                      >
                        {count(n)}
                      </span>
                    </span>
                  ))}
                </span>
              </React.Fragment>
            ))}
          </div>
        </figure>

        {/* Actions: Proof Bundle Download & Code Diff */}
        {(changes.length > 0 || patch?.code_diff || patch?.proof_bundle_url) && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {patch?.proof_bundle_url && (
                <a
                  href={patch.proof_bundle_url}
                  target="_blank"
                  rel="noreferrer"
                  download={`rulebreak-proof-${patch.preset_id}.json`}
                  className="btn min-h-8 border-safe bg-safe-wash px-3 text-xs font-semibold text-safe hover:bg-safe hover:text-white"
                >
                  <Download className="size-3.5" />
                  Proof (.json)
                </a>
              )}
              {(patch?.code_diff || changes.length > 0) && (
                <button
                  type="button"
                  aria-expanded={showDiff}
                  onClick={() => setShowDiff((s) => !s)}
                  className="btn min-h-8 px-3 text-xs font-medium"
                >
                  {showDiff ? "Hide diff" : "View diff"}
                </button>
              )}
              {onGoToDrift && (
                <button
                  type="button"
                  onClick={onGoToDrift}
                  className="btn min-h-8 border-ink bg-ink px-3 text-xs text-white hover:bg-ink-2"
                >
                  Next: Test Silent Edit →
                </button>
              )}
            </div>
            <span className="font-mono text-[11px] text-ink-3">
              {patch?.execution_badge ?? executionBadge} · {ms(replay.elapsed_ms)}
            </span>
          </div>
        )}

        {showDiff && (
          <div className="mt-3 space-y-2 border-t border-rule pt-3">
            {changes.length > 0 && (
              <ul className="list-disc space-y-0.5 pl-4 text-xs text-ink-2 marker:text-safe">
                {changes.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
            {patch?.code_diff && (
              <DiffView diff={patch.code_diff} added="safe" label="Rule code, v1 to v2" />
            )}
          </div>
        )}
      </div>
    </section>
  );
}
