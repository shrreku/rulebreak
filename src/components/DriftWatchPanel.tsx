"use client";

import React, { useState } from "react";
import {
  useAction,
  useMutation,
  useQuery_experimental as useQuery,
} from "convex/react";
import { makeFunctionReference } from "convex/server";
import { useConvexRuntime } from "@/lib/convexClient";
import type { DriftFlipData, DriftResponseData } from "@/lib/types";
import { money, ms, toFacts, toLedger, wordingFor } from "./format";
import { DiffView, FactList, Sweep } from "./ui";

export type DriftDirection = "regression" | "remediation";

interface ConvexWatchRow {
  _id: string;
  title: string;
  url: string;
  presetId?: string;
  intervalMinutes: number;
  active: boolean;
  lastCheckedAt?: number;
  lastStatus: "pending" | "unchanged" | "drift_safe" | "drift_regression" | "error";
  lastBaselineHash?: string;
  lastDriftSummary?: string;
  lastCrawlProvider?: string;
  lastCharCount?: number;
  snapshotUrl?: string | null;
  createdAt: number;
}

const listWatchesRef = makeFunctionReference<"query", Record<string, never>, ConvexWatchRow[]>(
  "watches:listWatches",
);
const createWatchRef = makeFunctionReference<
  "mutation",
  { title: string; url: string; presetId?: string; intervalMinutes?: number },
  string
>("watches:createWatch");
const toggleWatchRef = makeFunctionReference<
  "mutation",
  { watchId: string; active: boolean },
  null
>("watches:toggleWatch");
const checkWatchNowRef = makeFunctionReference<
  "action",
  { watchId: string },
  { ok: boolean; status: string; summary: string }
>("pipeline:checkWatchNow");

interface DriftWatchPanelProps {
  presetId?: string;
  auditTitle?: string;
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

function isRealPublicUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return (
      (u.protocol === "https:" || u.protocol === "http:") &&
      !u.hostname.endsWith(".example") &&
      u.hostname !== "demo.rulebreak.dev"
    );
  } catch {
    return false;
  }
}

function formatTimeAgo(ts?: number): string {
  if (!ts) return "Checking baseline...";
  const sec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (sec < 60) return `${sec}s ago`;
  const min = Math.round(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  return `${hr}h ago`;
}

function statusPillTone(status: ConvexWatchRow["lastStatus"]): string {
  if (status === "unchanged") return "bg-safe-wash text-safe border-safe-line";
  if (status === "drift_regression" || status === "error")
    return "bg-loss-wash text-loss border-loss-line";
  if (status === "drift_safe") return "bg-inset text-ink border-rule-strong";
  return "bg-inset text-ink-2 border-rule";
}

function statusLabel(status: ConvexWatchRow["lastStatus"]): string {
  if (status === "unchanged") return "no drift";
  if (status === "drift_safe") return "changed";
  if (status === "drift_regression") return "regression";
  if (status === "error") return "error";
  return "checking";
}

function ConvexWatchManager({
  defaultUrl,
  defaultTitle,
  presetId,
  showForm,
  onCloseForm,
}: {
  defaultUrl: string;
  defaultTitle: string;
  presetId?: string;
  showForm: boolean;
  onCloseForm: () => void;
}) {
  const watchesQuery = useQuery({ query: listWatchesRef, args: {} });
  const createWatch = useMutation(createWatchRef);
  const toggleWatch = useMutation(toggleWatchRef);
  const checkWatchNow = useAction(checkWatchNowRef);

  const [watchUrl, setWatchUrl] = useState(defaultUrl);
  const [watchTitle, setWatchTitle] = useState(defaultTitle);
  const [saving, setSaving] = useState(false);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [watchError, setWatchError] = useState<string | null>(null);

  const handleSaveWatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = watchUrl.trim();
    if (!raw || saving) return;
    const normalized = /^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
    setSaving(true);
    setWatchError(null);
    try {
      await createWatch({
        title: watchTitle.trim() || new URL(normalized).hostname,
        url: normalized,
        presetId,
        intervalMinutes: 360,
      });
      onCloseForm();
    } catch (err) {
      setWatchError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleCheckNow = async (watchId: string) => {
    setCheckingId(watchId);
    setWatchError(null);
    try {
      await checkWatchNow({ watchId });
    } catch (err) {
      setWatchError(err instanceof Error ? err.message : String(err));
    } finally {
      setCheckingId(null);
    }
  };

  const watches = watchesQuery.status === "success" ? watchesQuery.data : [];

  return (
    <div className="border-t border-rule bg-inset px-5 py-3.5 text-[13px]">
      {showForm && (
        <form
          onSubmit={(e) => void handleSaveWatch(e)}
          className="mb-3 flex flex-col gap-2 border border-rule bg-sheet p-3 sm:flex-row sm:items-end"
        >
          <div className="min-w-0 flex-1">
            <label htmlFor="watch-url-input" className="block text-xs font-medium text-ink-2">
              Live URL to watch (Convex 6h cron + Firecrawl v2 + SHA-256 snapshot)
            </label>
            <input
              id="watch-url-input"
              type="text"
              value={watchUrl}
              onChange={(e) => setWatchUrl(e.target.value)}
              placeholder="https://www.convex.dev/pricing"
              className="mt-1 h-9 w-full rounded-control border border-rule-strong bg-sheet px-2.5 font-mono text-xs"
            />
          </div>
          <div className="w-full sm:w-48">
            <label htmlFor="watch-title-input" className="block text-xs font-medium text-ink-2">
              Label
            </label>
            <input
              id="watch-title-input"
              type="text"
              value={watchTitle}
              onChange={(e) => setWatchTitle(e.target.value)}
              placeholder="Convex Pricing"
              className="mt-1 h-9 w-full rounded-control border border-rule-strong bg-sheet px-2.5 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={saving || !watchUrl.trim()}
            className="btn shrink-0 border-safe bg-safe text-white hover:not-disabled:border-safe-deep hover:not-disabled:bg-safe-deep"
          >
            {saving ? "Saving..." : "Save watch to Convex"}
          </button>
        </form>
      )}

      {watchError && (
        <p role="alert" className="mb-2 text-xs font-medium text-loss">
          {watchError}
        </p>
      )}

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-2">
          Active Convex Drift Watches ({watches.length})
        </h3>
        <span className="text-xs text-ink-3">
          Scheduled every 6 hours via Convex crons &amp; Firecrawl v2
        </span>
      </div>

      {watchesQuery.status === "pending" ? (
        <p className="mt-2 text-xs text-ink-3">Loading saved watches from Convex...</p>
      ) : watchesQuery.status === "error" ? (
        <p className="mt-2 text-xs text-ink-3">
          Watches query unavailable on this backend. Deploy Convex functions to enable live drift watches.
        </p>
      ) : watches.length === 0 ? (
        <p className="mt-2 text-xs text-ink-2">
          No URLs watched yet. Click <strong>Watch this URL</strong> above to lock a live Firecrawl
          baseline snapshot in Convex Storage.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-rule border border-rule bg-sheet">
          {watches.map((w) => {
            const isChecking = checkingId === w._id || w.lastStatus === "pending";
            return (
              <li
                key={w._id}
                className="flex flex-col justify-between gap-2 px-3 py-2.5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-ink">{w.title}</span>
                    <span
                      className={`rounded-[2px] border px-1.5 py-px font-mono text-[11px] font-semibold ${statusPillTone(
                        w.lastStatus,
                      )}`}
                    >
                      {statusLabel(w.lastStatus)}
                    </span>
                    {w.lastBaselineHash && (
                      <span className="font-mono text-[11px] text-ink-3">
                        sha256:{w.lastBaselineHash.slice(0, 8)}
                      </span>
                    )}
                    <span className="text-xs text-ink-3">
                      {formatTimeAgo(w.lastCheckedAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-ink-3">{w.url}</p>
                  {w.lastDriftSummary && (
                    <p className="mt-0.5 text-xs text-ink-2">{w.lastDriftSummary}</p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {w.snapshotUrl && (
                    <a
                      href={w.snapshotUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-medium text-ink-2 underline decoration-rule-strong underline-offset-4 hover:text-ink"
                    >
                      Snapshot (.md)
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      void toggleWatch({ watchId: w._id, active: !w.active })
                    }
                    className="btn min-h-8 px-2.5 text-xs font-medium"
                  >
                    {w.active ? "Active" : "Paused"}
                  </button>
                  <button
                    type="button"
                    disabled={isChecking}
                    onClick={() => void handleCheckNow(w._id)}
                    className="btn min-h-8 border-ink bg-ink px-2.5 text-xs text-white hover:not-disabled:bg-ink-2"
                  >
                    {isChecking ? "Checking..." : "Check drift now"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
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
  auditTitle,
  sourceUrl,
  driftTitle,
  driftDescription,
  driftData,
  pending,
  onRunDrift,
}: DriftWatchPanelProps) {
  const { isCloudConvexConnected } = useConvexRuntime();
  const [watchFormOpen, setWatchFormOpen] = useState(false);
  const busy = pending !== null;

  const defaultWatchUrl = isRealPublicUrl(sourceUrl)
    ? sourceUrl
    : "https://www.convex.dev/pricing";
  const defaultWatchTitle = isRealPublicUrl(sourceUrl)
    ? auditTitle || new URL(sourceUrl).hostname
    : "Convex Pricing";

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
          <span className="inline-block text-xs font-semibold uppercase tracking-wide text-ink-2">
            Step 3 of 3 · Drift Guard &amp; Live URL Monitoring
          </span>
          <h2 className="mt-1 text-[18px] font-bold tracking-[-0.015em] text-ink">
            What if someone edits one sentence next month?
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-2">
            {presetId ? (
              <>
                Simulate an unreviewed edit to see Z3 catch the exact order that flips from safe to
                losing money — or save any live URL below for 6-hour Convex + Firecrawl monitoring.{" "}
                {driftTitle && <span className="font-semibold text-ink">{driftTitle}. </span>}
                {driftDescription}
              </>
            ) : (
              "Save this live URL to Convex Watches below to lock a SHA-256 baseline snapshot and check for silent pricing or SLA edits on demand or every 6 hours."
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
                {pending === "regression" ? "Comparing versions..." : "Test a silent edit"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onRunDrift("remediation")}
                className="btn"
              >
                {pending === "remediation" ? "Comparing versions..." : "Compare v1 vs v2 fix"}
              </button>
            </>
          )}
          <button
            type="button"
            aria-expanded={watchFormOpen}
            onClick={() => setWatchFormOpen((v) => !v)}
            className="btn"
          >
            {watchFormOpen ? "Hide watch form" : "+ Watch a live URL"}
          </button>
        </div>
      </div>

      {busy && <Sweep />}

      {isCloudConvexConnected ? (
        <ConvexWatchManager
          key={defaultWatchUrl}
          defaultUrl={defaultWatchUrl}
          defaultTitle={defaultWatchTitle}
          presetId={presetId}
          showForm={watchFormOpen}
          onCloseForm={() => setWatchFormOpen(false)}
        />
      ) : (
        watchFormOpen && (
          <div className="border-t border-rule bg-inset px-5 py-3 text-[13px] text-ink-2">
            Set <code className="font-mono text-xs">NEXT_PUBLIC_CONVEX_URL</code> to persist live
            drift watches and run scheduled Firecrawl v2 checks in Convex.
          </div>
        )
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
