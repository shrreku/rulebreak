"use client";

import React, { useState } from "react";
import { Download, ShieldCheck, Sparkles } from "lucide-react";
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

  const animatedSaved = useCountUp(
    replay ? replay.net_savings_usd : 0,
    820,
    replay ? `${replay.seed}-${replay.net_savings_usd}` : "none",
  );
  const animatedV1Loss = useCountUp(
    replay ? replay.v1_total_exposure_usd : 0,
    680,
    replay ? `${replay.seed}-${replay.v1_total_exposure_usd}` : "none",
  );

  if (!verification || !replay) {
    return (
      <section
        aria-label="Step 2: Patch and prove"
        aria-busy={isPatching}
        className="sheet overflow-hidden border-l-[3px] border-l-safe"
      >
        <div className="flex flex-col justify-between gap-4 px-5 py-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-safe">
              <ShieldCheck className="size-3.5" />
              Step 2 of 3 · Ready to Fix &amp; Prove
            </span>
            <h2 className="mt-1 text-[18px] font-bold tracking-[-0.015em] text-ink">
              Fix the loophole &amp; mathematically prove it&apos;s sealed
            </h2>
            <p className="mt-1 max-w-[58ch] text-[13px] text-ink-2">
              {canRunPatch
                ? "One click rewrites the policy with safe caps, runs Z3 across every possible order to prove 0 exploits remain, replays 10,000 simulated orders, and saves the proof bundle to Convex."
                : "No patch came back for this page. Patches need at least one extracted combinable pricing rule."}
            </p>
            {canRunPatch && (
              <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-3">
                <span>① Rewrite leaky rules (v2)</span>
                <span>② Prove 4/4 invariants UNSAT</span>
                <span>③ Replay 10,000 orders</span>
              </div>
            )}
          </div>
          {canRunPatch && (
            <button
              type="button"
              disabled={isPatching}
              onClick={onRunPatch}
              className={`btn min-h-12 shrink-0 border-safe bg-safe px-5 text-sm text-white hover:not-disabled:border-safe-deep hover:not-disabled:bg-safe-deep disabled:opacity-80 ${
                !isPatching ? "cta-pulse-safe" : ""
              }`}
            >
              <Sparkles className="size-4" />
              {isPatching ? "Proving fix in sandbox..." : "Auto-Patch & Prove Safe"}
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
      className={`sheet settle overflow-hidden border-t-[3px] ${allSafe ? "border-t-safe" : "border-t-loss"}`}
    >
      <div className="px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide ${
              allSafe ? "text-safe" : "text-loss"
            }`}
          >
            <ShieldCheck className="size-3.5" />
            Step 2 of 3 · {allSafe ? "Fixed & Mathematically Proven" : "Patch Still Leaks"}
          </span>
          <span className="rounded bg-safe-wash px-2 py-0.5 font-mono text-[11px] font-semibold text-safe">
            Proved in {ms(verification.solve_ms)}
          </span>
        </div>

        <div className="mt-2 flex flex-col justify-between gap-x-8 gap-y-2 sm:flex-row sm:items-end">
          <h2 className="text-[clamp(1.5rem,1.2rem+1.2vw,2.05rem)] font-bold leading-[1.1] tracking-[-0.02em] text-balance">
            {allSafe ? (
              <>
                Patched. <span className="text-safe">No possible order breaks it.</span>
              </>
            ) : (
              <span className="text-loss">The patch still leaks</span>
            )}
          </h2>
          <p className="shrink-0 text-[13px] text-ink-2 sm:text-right">
            <span
              className={`font-mono text-base font-bold ${allSafe ? "text-safe" : "text-loss"}`}
            >
              {verification.invariants_passed}/{verification.invariants_total} Proven Safe (UNSAT)
            </span>
            <br />
            <span className="text-xs text-ink-3">0 loopholes across ∞ inputs</span>
          </p>
        </div>

        <h3 className="mt-5 border-b border-ink pb-1 text-[13px] font-semibold">
          Safety rules verified (Before → After)
        </h3>
        <ul>
          {verification.proofs.map((proof, idx) => {
            const was = before.get(proof.invariant_id);
            return (
              <li
                key={proof.invariant_id}
                style={{ animationDelay: `${idx * 80}ms` }}
                className="stagger-item flex items-center justify-between gap-4 border-b border-rule py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-ink">{proof.name}</p>
                  <p className="text-xs text-ink-2">{proof.description}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {was && (
                    <>
                      <span className="rounded bg-loss-wash px-1.5 py-px font-mono text-[11px] font-semibold text-loss max-sm:sr-only">
                        <span className="sr-only">Before: </span>
                        {was.status === "SAT" ? "BROKEN" : was.status}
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
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-[13px] font-semibold text-ink">
            10,000-Order Shadow Replay — Real Financial Impact
          </h3>
          <span className="text-xs text-ink-3">
            Same {count(replay.order_count)} simulated {units}, run on v1 vs v2
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-4 rounded border border-rule bg-sheet p-4 sm:grid-cols-[1fr_1fr_1.35fr]">
          <div>
            <p className="text-xs font-medium text-ink-2">Lost under old policy (v1)</p>
            <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-loss">
              {money(animatedV1Loss)}
            </p>
            <p className="text-xs text-ink-3">
              {count(replay.exploited_orders_v1)} leaking {units}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-ink-2">Lost under patched policy (v2)</p>
            <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-safe">
              {money(replay.v2_total_exposure_usd)}
            </p>
            <p className="text-xs text-ink-3">
              {count(replay.exploited_orders_v2)} leaking {units}
            </p>
          </div>
          <div className="col-span-2 border-t border-rule pt-3 sm:col-span-1 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-safe">
              Total Money Saved
            </p>
            <p className="mt-0.5 font-mono text-[28px] font-bold leading-8 tracking-[-0.02em] tabular-nums text-safe">
              {money(animatedSaved)}
            </p>
            <p className="mt-0.5 text-xs text-ink-3">per 10,000 {units}</p>
          </div>
        </div>

        <figure className="mt-5">
          <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[13px]">
            <span className="font-semibold text-ink">
              Loss-making {units} by size of loss
            </span>
            <span className="flex gap-4 text-xs text-ink-2">
              <span className="flex items-center gap-1.5">
                <span aria-hidden className="size-2.5 rounded-[2px] bg-loss" /> v1 (old policy)
              </span>
              <span className="flex items-center gap-1.5">
                <span aria-hidden className="size-2.5 rounded-[2px] bg-safe-mark" /> v2 (patched)
              </span>
            </span>
          </figcaption>
          <div className="mt-2 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2.5 text-[13px]">
            {lossBuckets.map((b, idx) => (
              <React.Fragment key={b.label}>
                <span className="text-xs text-ink-2">
                  {b.label.replace(/ (Severe )?(Exposure|Exploit)$/, "")}
                </span>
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
                          style={{
                            width: `${(n / peak) * 82}%`,
                            animationDelay: `${idx * 75}ms`,
                          }}
                        />
                      )}
                      <span
                        className={`font-mono text-xs tabular-nums ${n > 0 ? "font-medium" : "pl-1 text-ink-3"}`}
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
          <p className="mt-3 text-xs text-ink-2">
            {safeBucket && (
              <>
                Safe {units} with zero loss: <strong>{count(safeBucket.v1_orders)}</strong> under v1
                → <strong className="text-safe">{count(safeBucket.v2_orders)}</strong> under v2.{" "}
              </>
            )}
            {count(replay.escalated_orders)} were routed to human review.
          </p>
        </figure>
      </div>

      {(changes.length > 0 || patch?.code_diff || patch?.proof_bundle_url) && (
        <div className="border-t border-rule px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-[13px] font-semibold">What the patch changed (also updated on left → v2 tab)</h3>
            <div className="flex flex-wrap items-center gap-3">
              {patch?.proof_bundle_url && (
                <a
                  href={patch.proof_bundle_url}
                  target="_blank"
                  rel="noreferrer"
                  download={`rulebreak-proof-${patch.preset_id}.json`}
                  className="btn min-h-8 border-safe bg-safe-wash px-3 text-xs font-semibold text-safe hover:bg-safe hover:text-white"
                >
                  <Download className="size-3.5" />
                  Download Convex Proof (.json)
                </a>
              )}
              {patch?.code_diff && (
                <button
                  type="button"
                  aria-expanded={showDiff}
                  onClick={() => setShowDiff((s) => !s)}
                  className="text-xs font-semibold underline decoration-rule-strong underline-offset-4 hover:decoration-ink"
                >
                  {showDiff ? "Hide rule code diff" : "Inspect exact code diff"}
                </button>
              )}
            </div>
          </div>
          {changes.length > 0 && (
            <ul className="mt-2.5 list-disc space-y-1 pl-4 text-[13px] text-ink-2 marker:text-safe">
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

      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-rule bg-inset px-5 py-2.5 text-xs text-ink-2">
        <ProofTag status="UNSAT" />
        <span>
          <strong>UNSAT</strong> = mathematically proven: zero violating orders exist anywhere
        </span>
        <span className="text-ink-3 sm:ml-auto">
          {patch?.execution_badge ?? executionBadge} · seed{" "}
          <span className="font-mono">{replay.seed}</span> · replay {ms(replay.elapsed_ms)}
        </span>
      </p>
    </section>
  );
}
