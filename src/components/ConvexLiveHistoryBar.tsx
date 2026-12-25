"use client";

import React, { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
// The object form reports a missing function as state; plain useQuery would throw
// and take the whole page down with it.
import { useQuery_experimental as useQuery } from "convex/react";
import { makeFunctionReference } from "convex/server";
import { useConvexRuntime } from "@/lib/convexClient";
import { count, money, ms } from "./format";
import { ModeDot, ProofTag } from "./ui";

interface ConvexAuditRow {
  _id: string;
  presetId?: string;
  title: string;
  domain: string;
  sourceUrl: string;
  status: string;
  executionMode: string;
  totalExposurePer10kUsd: number;
  verbatimAccuracy: number;
  createdAt: number;
}

interface ConvexClauseHit {
  _id: string;
  auditId: string;
  domain: string;
  ruleId: string;
  title: string;
  quote: string;
  spanStart?: number;
  spanEnd?: number;
  verified: boolean;
  auditTitle: string;
  auditSourceUrl: string;
  auditStatus: string;
}

interface ConvexAuditDetail {
  audit: ConvexAuditRow & {
    engineVersion?: string;
    domainLabel?: string;
    compilerBadge?: string;
  };
  clauses: Array<{
    _id: string;
    ruleId: string;
    title: string;
    quote: string;
    verified: boolean;
    spanStart?: number;
    spanEnd?: number;
  }>;
  exploits: Array<{
    _id: string;
    exploitId: string;
    title: string;
    severity: string;
    z3Status: string;
    solveMs: number;
    summary: string;
    exposurePerOrderUsd: number;
    exposurePer10kOrdersUsd: number;
  }>;
  patch: {
    _id: string;
    allUnsat: boolean;
    solveMs: number;
    invariantsPassed: number;
    invariantsTotal: number;
    replayOrderCount: number;
    netSavingsUsd: number;
    v2TotalExposureUsd: number;
    patchSummary: string[];
  } | null;
  events: Array<{
    _id: string;
    stage: string;
    status: string;
    partner: string;
    modeLabel: string;
    durationMs?: number;
    message: string;
    createdAt: number;
  }>;
  sourceArtifactUrl: string | null;
  proofBundleUrl: string | null;
}

const listAuditsRef = makeFunctionReference<"query", { limit?: number }, ConvexAuditRow[]>(
  "audits:listAudits",
);

const getAuditDetailRef = makeFunctionReference<
  "query",
  { auditId: string },
  ConvexAuditDetail | null
>("audits:getAuditDetail");

const searchClausesRef = makeFunctionReference<
  "query",
  { searchTerm: string },
  ConvexClauseHit[]
>("audits:searchClauses");

const QUICK_SEARCH_TERMS = ["shipping", "overage", "credit", "refund", "25%"];

interface ConvexLiveHistoryBarProps {
  onLoadPreset?: (presetId: string) => void;
  onLoadUrl?: (url: string) => void;
}

function isLoopback(url: string | null): boolean {
  if (!url) return false;
  try {
    return ["127.0.0.1", "localhost", "[::1]"].includes(new URL(url).hostname);
  } catch {
    return false;
  }
}

function AuditDetailInspector({
  auditId,
  onClose,
  onLoadPreset,
  onLoadUrl,
}: {
  auditId: string;
  onClose: () => void;
  onLoadPreset?: (presetId: string) => void;
  onLoadUrl?: (url: string) => void;
}) {
  const detailRes = useQuery({ query: getAuditDetailRef, args: { auditId } });

  if (detailRes.status === "pending") {
    return (
      <div className="border-t border-rule bg-inset px-5 py-4 text-[13px] text-ink-3">
        Loading persisted Convex record...
      </div>
    );
  }

  if (detailRes.status === "error" || !detailRes.data) {
    return (
      <div className="border-t border-rule bg-inset px-5 py-4 text-[13px] text-loss">
        Could not load Convex audit detail for {auditId}.
      </div>
    );
  }

  const { audit, clauses, exploits, patch, events, sourceArtifactUrl, proofBundleUrl } =
    detailRes.data;

  return (
    <div className="settle border-t border-rule bg-inset px-5 py-4 text-[13px]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[15px] font-semibold text-ink">{audit.title}</h3>
            <span className="rounded-[2px] border border-rule-strong bg-sheet px-1.5 py-px font-mono text-[11px] text-ink-2">
              {audit.domainLabel ?? audit.domain}
            </span>
            <span className="font-mono text-xs text-ink-3">
              {audit.executionMode === "live_cloud_daytona" ? "Daytona Cloud" : "Local Z3"}
              {audit.engineVersion ? ` • ${audit.engineVersion}` : ""}
            </span>
          </div>
          <p className="mt-0.5 truncate font-mono text-xs text-ink-3">{audit.sourceUrl}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sourceArtifactUrl && (
            <a
              href={sourceArtifactUrl}
              target="_blank"
              rel="noreferrer"
              className="btn min-h-8 px-2.5 text-xs font-medium"
            >
              Source (.md)
            </a>
          )}
          {proofBundleUrl && (
            <a
              href={proofBundleUrl}
              target="_blank"
              rel="noreferrer"
              className="btn min-h-8 border-safe text-xs font-medium text-safe hover:bg-safe-wash"
            >
              Proof bundle (.json)
            </a>
          )}
          {audit.presetId && onLoadPreset ? (
            <button
              type="button"
              onClick={() => onLoadPreset(audit.presetId as string)}
              className="btn min-h-8 border-ink bg-ink px-2.5 text-xs text-white hover:not-disabled:bg-ink-2"
            >
              Re-open preset
            </button>
          ) : (
            onLoadUrl &&
            audit.sourceUrl.startsWith("http") && (
              <button
                type="button"
                onClick={() => onLoadUrl(audit.sourceUrl)}
                className="btn min-h-8 border-ink bg-ink px-2.5 text-xs text-white hover:not-disabled:bg-ink-2"
              >
                Re-audit URL
              </button>
            )
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close persisted record"
            className="flex size-8 items-center justify-center rounded-control hover:bg-sheet"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      <div className="mt-3 grid gap-4 lg:grid-cols-3">
        <div className="border border-rule bg-sheet p-3">
          <h4 className="border-b border-rule pb-1 text-xs font-semibold uppercase tracking-wide text-ink-2">
            Persisted Clauses ({clauses.length})
          </h4>
          <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto scroll-quiet text-xs">
            {clauses.map((c) => (
              <li key={c._id} className="border-b border-rule pb-1.5 last:border-b-0 last:pb-0">
                <span className="font-mono font-semibold text-ink">{c.ruleId}</span>{" "}
                <span className="font-medium text-ink">{c.title}</span>
                <p className="mt-0.5 line-clamp-2 font-serif text-ink-2">&ldquo;{c.quote}&rdquo;</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="border border-rule bg-sheet p-3">
          <h4 className="border-b border-rule pb-1 text-xs font-semibold uppercase tracking-wide text-ink-2">
            Exploits ({exploits.length}) &amp; Patch Proof
          </h4>
          {exploits.length === 0 ? (
            <p className="mt-2 text-xs text-safe font-medium">
              Verified safe — 0 stacking exploits recorded in Convex.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-xs">
              {exploits.map((e) => (
                <li key={e._id} className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate text-ink">{e.title}</span>
                  <span className="shrink-0 font-mono font-semibold text-loss">
                    {money(-e.exposurePerOrderUsd)}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {patch ? (
            <div className="mt-3 border-t border-rule pt-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <ProofTag status={patch.allUnsat ? "UNSAT" : "SAT"} />
                <span className="font-mono font-semibold text-safe">
                  {patch.invariantsPassed}/{patch.invariantsTotal} UNSAT •{" "}
                  {money(patch.netSavingsUsd)} saved ({count(patch.replayOrderCount)} orders)
                </span>
              </div>
              {proofBundleUrl && (
                <p className="mt-1 text-ink-3">
                  Immutable proof bundle stored in Convex File Storage.
                </p>
              )}
            </div>
          ) : (
            <p className="mt-3 border-t border-rule pt-2 text-xs text-ink-3">
              No auto-patch persisted for this audit yet.
            </p>
          )}
        </div>

        <div className="border border-rule bg-sheet p-3">
          <h4 className="border-b border-rule pb-1 text-xs font-semibold uppercase tracking-wide text-ink-2">
            Convex Event Timeline ({events.length})
          </h4>
          <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto scroll-quiet text-xs">
            {events.map((ev) => (
              <li key={ev._id} className="border-b border-rule pb-1.5 last:border-b-0 last:pb-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-medium text-ink">
                    {ev.partner} · {ev.modeLabel}
                  </span>
                  {typeof ev.durationMs === "number" && (
                    <span className="font-mono text-[11px] text-ink-3">{ms(ev.durationMs)}</span>
                  )}
                </div>
                <p className="mt-0.5 text-ink-2">{ev.message}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function LiveConvexAuditLedger({
  local,
  onLoadPreset,
  onLoadUrl,
}: {
  local: boolean;
  onLoadPreset?: (presetId: string) => void;
  onLoadUrl?: (url: string) => void;
}) {
  const result = useQuery({ query: listAuditsRef, args: { limit: 8 } });
  const [selectedAuditId, setSelectedAuditId] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const trimmedSearch = searchInput.trim();
  const clauseHits = useQuery({
    query: searchClausesRef,
    args: { searchTerm: trimmedSearch },
  });

  const pending = result.status === "pending";
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(timer);
  }, [pending]);

  return (
    <section aria-label="Convex audit ledger and clause search" className="sheet">
      <div className="flex flex-col justify-between gap-3 px-5 py-3.5 lg:flex-row lg:items-center">
        <div className="flex items-center gap-2.5">
          <ModeDot mode={local ? "local_verified" : "live_cloud"} />
          <div>
            <h2 className="text-[15px] font-semibold leading-snug text-ink">
              {local
                ? "Convex Audit Ledger & Clause Search (Local Dev)"
                : "Convex Live Audit Ledger & Full-Text Clause Search"}
            </h2>
            <p className="text-xs text-ink-3">
              Click any persisted audit to inspect its Convex record &amp; storage artifacts, or
              search across all verbatim clauses via <code className="font-mono">search_quote</code>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-60 flex-1 sm:w-72">
            <Search
              aria-hidden
              className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-3"
            />
            <input
              type="search"
              aria-label="Search verbatim clauses across all Convex audits"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search all Convex verbatim clauses..."
              className="h-9 w-full rounded-control border border-rule-strong bg-sheet pl-8 pr-3 text-[13px] placeholder:text-ink-3"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {QUICK_SEARCH_TERMS.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setSearchInput(term === trimmedSearch ? "" : term)}
                className={`rounded-[2px] border px-2 py-1 font-mono text-[11px] transition-colors ${
                  trimmedSearch.toLowerCase() === term
                    ? "border-ink bg-ink text-white"
                    : "border-rule bg-inset text-ink-2 hover:border-ink hover:text-ink"
                }`}
              >
                {term}
              </button>
            ))}
          </div>
        </div>
      </div>

      {trimmedSearch && (
        <div className="border-t border-rule bg-inset px-5 py-3">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="font-semibold text-ink">
              Convex full-text matches for &ldquo;{trimmedSearch}&rdquo;
              {clauseHits.status === "success" ? ` (${clauseHits.data.length})` : ""}
            </span>
            <button
              type="button"
              onClick={() => setSearchInput("")}
              className="text-ink-2 underline underline-offset-2 hover:text-ink"
            >
              Clear search
            </button>
          </div>

          {clauseHits.status === "pending" ? (
            <p className="mt-2 text-xs text-ink-3">Querying clauses.search_quote index...</p>
          ) : clauseHits.status === "error" ? (
            <p className="mt-2 text-xs text-loss">Clause search index unavailable.</p>
          ) : clauseHits.data.length === 0 ? (
            <p className="mt-2 text-xs text-ink-2">
              No verbatim clauses match &ldquo;{trimmedSearch}&rdquo; yet.
            </p>
          ) : (
            <ul className="mt-2 grid gap-2 md:grid-cols-2">
              {clauseHits.data.slice(0, 8).map((hit) => (
                <li key={hit._id}>
                  <button
                    type="button"
                    onClick={() => setSelectedAuditId(hit.auditId)}
                    className="w-full border border-rule bg-sheet px-3 py-2 text-left transition-colors hover:border-ink"
                  >
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-ink">
                        <span className="font-mono font-semibold">{hit.ruleId}</span> ·{" "}
                        {hit.auditTitle}
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-ink-3">
                        {hit.spanStart !== undefined && hit.spanEnd !== undefined
                          ? `chars ${hit.spanStart}–${hit.spanEnd}`
                          : hit.domain}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 font-serif text-xs text-ink-2">
                      &ldquo;{hit.quote}&rdquo;
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="border-t border-rule px-5 py-3 text-[13px]">
        {result.status === "pending" ? (
          <p className="text-ink-3">
            {slow
              ? "The Convex backend is not answering. Audits above still run."
              : "Subscribing to live Convex audit stream..."}
          </p>
        ) : result.status === "error" ? (
          <p className="text-ink-2">
            The history query is not deployed to this backend. Push it with{" "}
            <code className="font-mono text-xs">npx convex deploy</code>.
          </p>
        ) : result.data.length === 0 ? (
          <p className="text-ink-2">
            Subscribed. No audits saved yet; new runs appear here automatically.
          </p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {result.data.map((a) => {
              const selected = selectedAuditId === a._id;
              const isSafe = a.status === "verified_safe";
              return (
                <li key={a._id}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setSelectedAuditId(selected ? null : a._id)
                    }
                    className={`flex items-baseline gap-2 rounded-control border px-3 py-1.5 text-left text-xs transition-colors ${
                      selected
                        ? "border-ink bg-ink text-white"
                        : "border-rule bg-inset hover:border-ink hover:bg-sheet"
                    }`}
                  >
                    <span className="font-medium">{a.title}</span>
                    <span
                      className={`font-mono tabular-nums ${
                        selected
                          ? "text-white/90"
                          : isSafe
                            ? "font-semibold text-safe"
                            : "font-semibold text-loss"
                      }`}
                    >
                      {a.totalExposurePer10kUsd > 0
                        ? `${money(a.totalExposurePer10kUsd, 0)}/10k`
                        : "0 exploits"}
                    </span>
                    <span className={selected ? "text-white/75" : "text-ink-3"}>
                      {isSafe ? "verified safe" : a.status.replace("_", " ")}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {selectedAuditId && (
        <AuditDetailInspector
          auditId={selectedAuditId}
          onClose={() => setSelectedAuditId(null)}
          onLoadPreset={onLoadPreset}
          onLoadUrl={onLoadUrl}
        />
      )}
    </section>
  );
}

export function ConvexLiveHistoryBar({
  onLoadPreset,
  onLoadUrl,
}: ConvexLiveHistoryBarProps) {
  const { isCloudConvexConnected: hasClient, convexUrl } = useConvexRuntime();

  if (hasClient) {
    return (
      <LiveConvexAuditLedger
        local={isLoopback(convexUrl)}
        onLoadPreset={onLoadPreset}
        onLoadUrl={onLoadUrl}
      />
    );
  }

  return (
    <section aria-label="Convex audit ledger" className="sheet px-5 py-3 text-[13px] text-ink-2">
      <span className="inline-flex items-center gap-2 font-medium text-ink">
        <ModeDot mode="local_verified" />
        Convex ledger is off
      </span>{" "}
      — set <code className="font-mono text-xs">NEXT_PUBLIC_CONVEX_URL</code> to enable live audit
      history, full-text clause search, and proof storage.
    </section>
  );
}
