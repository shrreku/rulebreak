"use client";

import React, { useState } from "react";
import {
  useAction,
  useMutation,
  useQuery_experimental as useQuery,
} from "convex/react";
import { makeFunctionReference } from "convex/server";
import { GitCompareArrows, Radar } from "lucide-react";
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
  if (!ts) return "checking...";
  const sec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (sec < 60) return `${sec}s ago`;
  const min = Math.round(sec / 60);
  if (min < 60) return `${min}m ago`;
  return `${Math.round(min / 60)}h ago`;
}

function statusPillTone(status: ConvexWatchRow["lastStatus"]): string {
  if (status === "unchanged") return "bg-safe-wash text-safe border-safe-line";
  if (status === "drift_regression" || status === "error")
    return "bg-loss-wash text-loss border-loss-line";
  return "bg-inset text-ink-2 border-rule";
}

function statusLabel(status: ConvexWatchRow["lastStatus"]): string {
  if (status === "unchanged") return "no drift";
  if (status === "drift_safe") return "changed";
  if (status === "drift_regression") return "regression";
  if (status === "error") return "error";
  return "checking";
}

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

  return (
    <div>
      <table className="w-full text-xs">
        <thead>
          <tr className="border-y border-ink text-right">
            <th scope="col" className="py-1.5 text-left font-medium text-ink-3">
              Same {unit}
            </th>
            <th scope="col" className="py-1.5 pl-3 font-semibold">
              {shortLabel(baseline)}
            </th>
            <th scope="col" className="py-1.5 pl-3 font-semibold">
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
                <th scope="row" className="py-1.5 text-left font-normal">
                  {l.label}
                </th>
                <td className="py-1.5 pl-3 text-right font-mono tabular-nums">{l.value}</td>
                <td
                  className={`py-1.5 pl-3 text-right font-mono tabular-nums ${changed ? "font-semibold" : ""}`}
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
              className={`pl-3 pt-2 text-right font-mono text-sm tabular-nums ${closed ? "text-loss" : reopened ? "text-safe" : ""}`}
            >
              {money(from.total)}
            </td>
            <td
              className={`pl-3 pt-2 text-right font-mono text-sm tabular-nums ${closed ? "text-safe" : reopened ? "text-loss" : ""}`}
            >
              {money(to.total)}
            </td>
          </tr>
        </tbody>
      </table>
      <p className="mt-2.5 text-xs text-ink-2">
        10,000-{units} delta:{" "}
        <span className="font-mono font-semibold text-ink">
          {money(Math.abs(flip.exposure_delta_per_10k_usd), 0)}
        </span>
      </p>
      <details className="mt-2">
        <summary className="text-xs font-medium text-ink-2 hover:text-ink">
          Exact Z3 witness input
        </summary>
        <div className="mt-1.5 border-t border-ink">
          <FactList facts={toFacts(flip.counterexample_input)} />
        </div>
      </details>
    </div>
  );
}

function verdict(data: DriftResponseData, presetId?: string): React.ReactNode {
  const { unit } = wordingFor(presetId);
  const flip = data.drift_proof.flips[0];
  if (!flip) return "No safe/exploitable flip detected.";
  const amount = money(Math.abs(flip.exposure_delta_per_order_usd));
  if (flip.flip_type === "SAFE_TO_EXPLOITABLE") {
    return (
      <>
        Silent edit reopens loophole: <span className="text-loss">{amount} / {unit}</span>
      </>
    );
  }
  if (flip.flip_type === "EXPLOITABLE_TO_SAFE") {
    return (
      <>
        Patch closes loophole: <span className="text-safe">{amount} / {unit}</span> kept
      </>
    );
  }
  return `Edit shifts outcome by ${amount} / ${unit}`;
}

/** Focused Step 3 panel: simulates an unreviewed edit on the active policy. */
export function DriftSimulatorView({
  presetId,
  driftTitle,
  driftData,
  pending,
  onRunDrift,
  onOpenUrlMonitor,
}: {
  presetId?: string;
  driftTitle?: string;
  driftData: DriftResponseData | null;
  pending: DriftDirection | null;
  onRunDrift: (direction: DriftDirection) => void;
  onOpenUrlMonitor?: () => void;
}) {
  const busy = pending !== null;

  return (
    <section
      aria-label="Silent edit check"
      aria-busy={busy}
      className={`sheet overflow-hidden ${
        driftData
          ? driftData.drift_proof.safe_to_exploitable_regression
            ? "border-t-[3px] border-t-loss"
            : "border-t-[3px] border-t-safe"
          : ""
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule bg-inset px-5 py-3.5">
        <div className="flex items-center gap-2">
          <GitCompareArrows className="size-4 text-ink" />
          <div>
            <h2 className="text-sm font-bold text-ink">
              {driftTitle ? `Simulate Edit: ${driftTitle}` : "Simulate a Silent Policy Edit"}
            </h2>
            <p className="text-xs text-ink-3">
              See how one unreviewed sentence change reopens a loophole — caught automatically by Z3.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {presetId && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => onRunDrift("regression")}
                className="btn min-h-9 border-ink bg-ink px-3.5 text-xs text-white hover:not-disabled:bg-ink-2"
              >
                {pending === "regression" ? "Comparing..." : "Test silent edit"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onRunDrift("remediation")}
                className="btn min-h-9 px-3.5 text-xs"
              >
                {pending === "remediation" ? "Comparing..." : "Compare v1 vs v2"}
              </button>
            </>
          )}
          {onOpenUrlMonitor && (
            <button
              type="button"
              onClick={onOpenUrlMonitor}
              className="btn min-h-9 border-rule bg-sheet px-3 text-xs font-medium text-ink-2 hover:text-ink"
            >
              <Radar className="size-3.5 text-safe" />
              Monitor live URLs →
            </button>
          )}
        </div>
      </div>

      {busy && <Sweep />}

      {!driftData && !busy && (
        <div className="px-6 py-10 text-center">
          <p className="text-sm font-semibold text-ink">
            {presetId
              ? "Click “Test silent edit” above to prove how a small wording change breaks safety."
              : "Pick a sample policy above to simulate an edit, or open URL Monitor to watch live pages."}
          </p>
        </div>
      )}

      {driftData && (
        <div key={driftData.direction} className="settle p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 role="status" className="text-xl font-bold tracking-[-0.015em]">
              {verdict(driftData, presetId)}
            </h3>
            <span className="font-mono text-xs text-ink-3">
              {driftData.execution_badge} · {ms(driftData.drift_proof.solve_ms)}
            </span>
          </div>

          <div className="mt-4 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
            <DiffView
              prose
              diff={driftData.policy_text_diff}
              added={driftData.direction === "regression" ? "loss" : "safe"}
              label="Policy text changes"
            />
            <div className="space-y-4">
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

const WATCH_STARTER_PRESETS = [
  { label: "convex.dev/pricing", title: "Convex Pricing", url: "https://www.convex.dev/pricing" },
  { label: "stripe.com/pricing", title: "Stripe Pricing", url: "https://stripe.com/pricing" },
  { label: "vercel.com/pricing", title: "Vercel Pricing", url: "https://vercel.com/pricing" },
] as const;

function LiveUrlMonitorInner({
  defaultUrl,
  defaultTitle,
  presetId,
}: {
  defaultUrl: string;
  defaultTitle: string;
  presetId?: string;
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
    <section aria-label="Live URL Monitor" className="sheet overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-inset px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Radar className="size-4 text-safe" />
          <div>
            <h2 className="text-sm font-bold text-ink">
              URL Monitor ({watches.length} watched)
            </h2>
            <p className="text-xs text-ink-3">
              Convex runs Firecrawl v2 every 6 hours, hashes normalized policy clauses with SHA-256,
              stores Markdown snapshots, and catches wording drift — or click Check now anytime.
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4 p-5 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-ink-3">1-click starters:</span>
          {WATCH_STARTER_PRESETS.map((preset) => (
            <button
              key={preset.url}
              type="button"
              onClick={() => {
                setWatchUrl(preset.url);
                setWatchTitle(preset.title);
              }}
              className={`rounded-control border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                watchUrl === preset.url
                  ? "border-ink bg-ink text-white"
                  : "border-rule bg-inset text-ink-2 hover:border-ink hover:bg-sheet hover:text-ink"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <form onSubmit={(e) => void handleSaveWatch(e)} className="flex flex-wrap gap-2">
          <input
            aria-label="URL to watch"
            type="text"
            value={watchUrl}
            onChange={(e) => setWatchUrl(e.target.value)}
            placeholder="https://www.convex.dev/pricing"
            className="h-9 min-w-52 flex-1 rounded-control border border-rule-strong bg-sheet px-3 font-mono text-xs"
          />
          <input
            aria-label="Watch label"
            type="text"
            value={watchTitle}
            onChange={(e) => setWatchTitle(e.target.value)}
            placeholder="Label (e.g. Convex Pricing)"
            className="h-9 w-48 rounded-control border border-rule-strong bg-sheet px-3 text-xs"
          />
          <button
            type="submit"
            disabled={saving || !watchUrl.trim()}
            className="btn min-h-9 border-safe bg-safe px-4 text-xs text-white hover:not-disabled:border-safe-deep hover:not-disabled:bg-safe-deep"
          >
            {saving ? "Saving..." : "+ Watch URL"}
          </button>
        </form>

        {watchError && (
          <p role="alert" className="font-medium text-loss">
            {watchError}
          </p>
        )}

        {watchesQuery.status === "pending" ? (
          <p className="text-ink-3">Loading live Convex watches...</p>
        ) : watches.length === 0 ? (
          <p className="rounded-lg border border-dashed border-rule p-6 text-center text-ink-3">
            No URLs monitored yet. Add any public pricing or policy URL above.
          </p>
        ) : (
          <ul className="divide-y divide-rule rounded-lg border border-rule bg-sheet">
            {watches.map((w) => {
              const isChecking = checkingId === w._id || w.lastStatus === "pending";
              return (
                <li
                  key={w._id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink">{w.title}</span>
                      <span
                        className={`rounded border px-1.5 py-px font-mono text-[10px] font-semibold ${statusPillTone(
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
                      <span className="text-ink-3">{formatTimeAgo(w.lastCheckedAt)}</span>
                    </div>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-ink-3">{w.url}</p>
                    {w.lastDriftSummary && (
                      <p className="mt-1 text-xs text-ink-2">{w.lastDriftSummary}</p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {w.snapshotUrl && (
                      <a
                        href={w.snapshotUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn min-h-8 px-2.5 text-xs font-medium"
                      >
                        Snapshot (.md)
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void toggleWatch({ watchId: w._id, active: !w.active })}
                      className="btn min-h-8 px-2.5 text-xs font-medium"
                    >
                      {w.active ? "Active" : "Paused"}
                    </button>
                    <button
                      type="button"
                      disabled={isChecking}
                      onClick={() => void handleCheckNow(w._id)}
                      className="btn min-h-8 border-ink bg-ink px-3 text-xs text-white hover:not-disabled:bg-ink-2"
                    >
                      {isChecking ? "Checking..." : "Check now"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

/** Dedicated global URL Monitor screen backed by Convex watches + Firecrawl v2. */
export function LiveUrlMonitorView({
  sourceUrl,
  auditTitle,
  presetId,
}: {
  sourceUrl: string;
  auditTitle?: string;
  presetId?: string;
}) {
  const { isCloudConvexConnected } = useConvexRuntime();
  const defaultWatchUrl = isRealPublicUrl(sourceUrl)
    ? sourceUrl
    : "https://www.convex.dev/pricing";
  const defaultWatchTitle = isRealPublicUrl(sourceUrl)
    ? auditTitle || new URL(sourceUrl).hostname
    : "Convex Pricing";

  if (!isCloudConvexConnected) {
    return (
      <div className="sheet p-6 text-xs text-ink-3">
        Set <code className="font-mono">NEXT_PUBLIC_CONVEX_URL</code> to enable live URL monitoring.
      </div>
    );
  }

  return (
    <LiveUrlMonitorInner
      key={defaultWatchUrl}
      defaultUrl={defaultWatchUrl}
      defaultTitle={defaultWatchTitle}
      presetId={presetId}
    />
  );
}
