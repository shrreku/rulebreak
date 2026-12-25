"use client";

import React, { useState } from "react";
import type { PatchResponseData, Replay10kData, SafetyInvariantProofData } from "@/lib/types";
import { count, money, ms, wordingFor } from "./format";
import { DiffView, ProofTag, Sweep } from "./ui";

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
  /** The same invariants checked against the unpatched policy. */
  beforeProofs: SafetyInvariantProofData[];
  executionBadge: string;
  presetId?: string;
  isPatching: boolean;
  canRunPatch: boolean;
  onRunPatch: () => void;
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
}: PatchProofCardProps) {
  const [showDiff, setShowDiff] = useState(false);

  const verification = patch?.patch_verification ?? liveUrlPatch ?? null;
  const replay = patch?.replay_10k ?? liveUrlPatch?.replay_10k ?? null;
  const changes = patch?.patch_summary ?? liveUrlPatch?.patch_summary ?? [];

  if (!verification || !replay) {
    return (
      <section aria-label="Patch" aria-busy={isPatching} className="sheet">
        <div className="flex flex-col justify-between gap-3 px-5 py-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Close the loophole</h2>
            <p className="mt-0.5 max-w-[56ch] text-[13px] text-ink-2">
              {canRunPatch
                ? "Rewrite the rules, have Z3 try to break all 4 safety invariants, then replay 10,000 orders against both versions."
                : "No patch came back for this page. Patches need at least one extracted pricing rule."}
            </p>
          </div>
          {canRunPatch && (
            <button
              type="button"
              disabled={isPatching}
              onClick={onRunPatch}
              className="btn min-h-11 shrink-0 border-safe bg-safe px-5 text-sm text-white hover:not-disabled:border-safe-deep hover:not-disabled:bg-safe-deep disabled:opacity-80"
            >
              {isPatching ? "Proving the patch" : "Auto-patch and prove"}
            </button>
          )}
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
      className={`sheet settle border-t-[3px] ${allSafe ? "border-t-safe" : "border-t-loss"}`}
    >
      <div className="px-5 py-4">
        <div className="flex flex-col justify-between gap-x-8 gap-y-2 sm:flex-row sm:items-end">
          <h2 className="text-[clamp(1.5rem,1.2rem+1.2vw,2rem)] font-semibold leading-[1.1] tracking-[-0.02em] text-balance">
            {allSafe ? (
              <>
                Patched. <span className="text-safe">No input breaks it.</span>
              </>
            ) : (
              <span className="text-loss">The patch still leaks</span>
            )}
          </h2>
          <p className="shrink-0 text-[13px] text-ink-2 sm:text-right">
            <span
              className={`font-mono text-base font-semibold ${allSafe ? "text-safe" : "text-loss"}`}
            >
              {verification.invariants_passed}/{verification.invariants_total} UNSAT
            </span>
            <br />
            proven in <span className="font-mono tabular-nums">{ms(verification.solve_ms)}</span>
          </p>
        </div>

        <h3 className="mt-5 border-b border-ink pb-1 text-[13px] font-semibold">
          Safety invariants
        </h3>
        <ul>
          {verification.proofs.map((proof) => {
            const was = before.get(proof.invariant_id);
            return (
              <li
                key={proof.invariant_id}
                className="flex items-center justify-between gap-4 border-b border-rule py-2"
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-medium">{proof.name}</p>
                  <p className="text-[13px] text-ink-2">{proof.description}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {was && (
                    <>
                      <span className="font-mono text-xs text-loss max-sm:sr-only">
                        <span className="sr-only">Before: </span>
                        {was.status}
                      </span>
                      <span aria-hidden className="text-ink-3 max-sm:hidden">
                        &rarr;
                      </span>
                    </>
                  )}
                  <ProofTag status={proof.status} />
                  <span className="w-14 text-right font-mono text-xs tabular-nums text-ink-3 max-sm:hidden">
                    {ms(proof.solve_ms)}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="border-t border-rule bg-inset px-5 py-4">
        <h3 className="text-[13px] font-semibold">
          {count(replay.order_count)} simulated {units}, replayed on both versions
        </h3>
        <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-[1fr_1fr_1.3fr]">
          <div>
            <p className="text-[13px] text-ink-2">Lost under v1</p>
            <p className="font-mono text-lg font-semibold tabular-nums text-loss">
              {money(replay.v1_total_exposure_usd)}
            </p>
            <p className="text-[13px] text-ink-3">
              {count(replay.exploited_orders_v1)} {units}
            </p>
          </div>
          <div>
            <p className="text-[13px] text-ink-2">Lost under v2</p>
            <p className="font-mono text-lg font-semibold tabular-nums">
              {money(replay.v2_total_exposure_usd)}
            </p>
            <p className="text-[13px] text-ink-3">
              {count(replay.exploited_orders_v2)} {units}
            </p>
          </div>
          <div className="col-span-2 border-t border-rule pt-3 sm:col-span-1 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
            <p className="text-[13px] text-ink-2">Saved</p>
            <p className="font-mono text-[26px] font-semibold leading-8 tracking-[-0.02em] tabular-nums text-safe">
              {money(replay.net_savings_usd)}
            </p>
          </div>
        </div>

        <figure className="mt-5">
          <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[13px]">
            <span className="font-medium">
              Loss-making {units} by size of loss
            </span>
            <span className="flex gap-4 text-ink-2">
              <span className="flex items-center gap-1.5">
                <span aria-hidden className="size-2.5 rounded-[2px] bg-loss" /> v1
              </span>
              <span className="flex items-center gap-1.5">
                <span aria-hidden className="size-2.5 rounded-[2px] bg-safe-mark" /> v2
              </span>
            </span>
          </figcaption>
          <div className="mt-2 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2.5 text-[13px]">
            {lossBuckets.map((b) => (
              <React.Fragment key={b.label}>
                <span className="text-ink-2">{b.label.replace(/ (Severe )?(Exposure|Exploit)$/, "")}</span>
                <span className="flex flex-col gap-0.5 border-l border-rule-strong">
                  {(
                    [
                      ["v1", b.v1_orders, "bg-loss"],
                      ["v2", b.v2_orders, "bg-safe-mark"],
                    ] as const
                  ).map(([name, n, tone]) => (
                    <span key={name} className="flex h-4 items-center gap-2">
                      {n > 0 && (
                        <span
                          aria-hidden
                          className={`bar-grow h-2.5 min-w-0.5 rounded-r-[4px] ${tone}`}
                          style={{ width: `${(n / peak) * 82}%` }}
                        />
                      )}
                      <span
                        className={`font-mono text-xs tabular-nums ${n > 0 ? "" : "pl-1 text-ink-3"}`}
                      >
                        <span className="sr-only">{name}: </span>
                        {count(n)}
                      </span>
                    </span>
                  ))}
                </span>
              </React.Fragment>
            ))}
          </div>
          <p className="mt-3 text-[13px] text-ink-2">
            {safeBucket && (
              <>
                No loss: {count(safeBucket.v1_orders)} {units} under v1,{" "}
                {count(safeBucket.v2_orders)} under v2.{" "}
              </>
            )}
            {count(replay.escalated_orders)} were held for human review.
          </p>
        </figure>
      </div>

      {(changes.length > 0 || patch?.code_diff || patch?.proof_bundle_url) && (
        <div className="border-t border-rule px-5 py-4">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h3 className="text-[13px] font-semibold">What changed</h3>
            <div className="flex flex-wrap items-center gap-4">
              {patch?.proof_bundle_url && (
                <a
                  href={patch.proof_bundle_url}
                  target="_blank"
                  rel="noreferrer"
                  download={`rulebreak-proof-${patch.preset_id}.json`}
                  className="text-[13px] font-medium text-safe underline decoration-safe-line underline-offset-4 hover:decoration-safe"
                >
                  Download Convex proof bundle (.json)
                </a>
              )}
              {patch?.code_diff && (
                <button
                  type="button"
                  aria-expanded={showDiff}
                  onClick={() => setShowDiff((s) => !s)}
                  className="text-[13px] font-medium underline decoration-rule-strong underline-offset-4 hover:decoration-ink"
                >
                  {showDiff ? "Hide rule code" : "Show rule code diff"}
                </button>
              )}
            </div>
          </div>
          {changes.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-4 text-[13px] text-ink-2 marker:text-safe">
              {changes.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          {showDiff && patch?.code_diff && (
            <div className="mt-3">
              <DiffView diff={patch.code_diff} added="safe" label="Rule code, v1 to v2" />
            </div>
          )}
        </div>
      )}

      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-rule bg-inset px-5 py-2 text-xs text-ink-2">
        <ProofTag status="UNSAT" />
        <span>means Z3 proved no violating input exists</span>
        <span className="text-ink-3 sm:ml-auto">
          {patch?.execution_badge ?? executionBadge}, seed{" "}
          <span className="font-mono">{replay.seed}</span>, replay {ms(replay.elapsed_ms)}
        </span>
      </p>
    </section>
  );
}
