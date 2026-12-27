"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import type { ProvenanceReportData, RuleClauseItem } from "@/lib/types";
import { count } from "./format";

export interface RuleFocus {
  ruleId: string;
  /** 0 on first load; goes up on every click so the same clause can flash again. */
  nonce: number;
}

interface VerbatimPolicyViewerProps {
  sourceText: string;
  sourceUrl: string;
  provenance: ProvenanceReportData;
  /** Clauses the selected exploit relies on. */
  triggeredRules: string[];
  focus: RuleFocus | null;
  onSelectRule: (ruleId: string) => void;
  presetId?: string;
  patched?: { text: string; provenance: ProvenanceReportData } | null;
}

interface Piece {
  text: string;
  clause?: RuleClauseItem;
}

interface Line {
  start: number;
  pieces: Piece[];
  /** Clauses whose span begins on this line, shown in the margin. */
  opens: RuleClauseItem[];
}

/** Split the untouched source into lines, marking each verified character span. */
function buildLines(source: string, clauses: RuleClauseItem[]): Line[] {
  const spans = clauses
    .filter(
      (c) =>
        c.verified &&
        c.span_start !== null &&
        c.span_end !== null &&
        c.span_start >= 0 &&
        c.span_end > c.span_start &&
        c.span_end <= source.length,
    )
    .map((clause) => ({
      clause,
      start: clause.span_start as number,
      end: clause.span_end as number,
    }))
    .sort((a, b) => a.start - b.start);

  // Spans that overlap an earlier one are skipped, so no character is drawn twice.
  const flat: typeof spans = [];
  for (const s of spans) {
    if (flat.length === 0 || s.start >= flat[flat.length - 1].end) flat.push(s);
  }

  const lines: Line[] = [];
  let lineStart = 0;
  for (const text of source.split("\n")) {
    const lineEnd = lineStart + text.length;
    const pieces: Piece[] = [];
    let cursor = lineStart;
    for (const s of flat) {
      const from = Math.max(s.start, lineStart);
      const to = Math.min(s.end, lineEnd);
      if (from >= to) continue;
      if (from > cursor) pieces.push({ text: source.slice(cursor, from) });
      pieces.push({ text: source.slice(from, to), clause: s.clause });
      cursor = to;
    }
    if (cursor < lineEnd) pieces.push({ text: source.slice(cursor, lineEnd) });
    lines.push({
      start: lineStart,
      pieces,
      opens: flat
        .filter((s) => s.start >= lineStart && s.start < lineEnd)
        .map((s) => s.clause),
    });
    lineStart = lineEnd + 1;
  }
  return lines;
}

const HEADING = /^(#{1,6}\s|SECTION\s+\d)/;

type GateTest =
  | { state: "idle" }
  | { state: "running" }
  | { state: "done"; rejected: boolean; original: string; injected: string; reason: string }
  | { state: "error"; message: string };

export function VerbatimPolicyViewer({
  sourceText,
  sourceUrl,
  provenance,
  triggeredRules,
  focus,
  onSelectRule,
  presetId,
  patched,
}: VerbatimPolicyViewerProps) {
  const [query, setQuery] = useState("");
  const [version, setVersion] = useState<"v1" | "v2">("v1");
  const [gateTest, setGateTest] = useState<GateTest>({ state: "idle" });
  const [v2Rule, setV2Rule] = useState<RuleFocus | null>(null);

  const rootRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const markRefs = useRef<Record<string, HTMLElement | null>>({});

  const showingPatch = version === "v2" && Boolean(patched);
  const text = showingPatch && patched ? patched.text : sourceText;
  const report = showingPatch && patched ? patched.provenance : provenance;
  const activeFocus = showingPatch ? v2Rule : focus;
  const activeId = activeFocus?.ruleId ?? null;
  const active = report.clauses.find((c) => c.rule_id === activeId) ?? null;

  const lines = useMemo(() => buildLines(text, report.clauses), [text, report.clauses]);
  const triggered = useMemo(() => new Set(triggeredRules), [triggeredRules]);

  // A new patch is worth seeing; the v1 tab stays one click away.
  useEffect(() => {
    if (patched) setVersion("v2");
  }, [patched]);

  // Rules opened from the receipt are always v1 clauses.
  useEffect(() => {
    if (focus && focus.nonce > 0) setVersion("v1");
  }, [focus]);

  useEffect(() => {
    if (!activeFocus) return;
    const box = scrollRef.current;
    const mark = markRefs.current[activeFocus.ruleId];
    if (!box || !mark) return;
    const smooth = activeFocus.nonce > 0 ? "smooth" : "auto";
    const top =
      mark.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
    box.scrollTo({ top: Math.max(0, top - box.clientHeight / 3), behavior: smooth });

    // Only a click may move the page itself, and only when the source is off screen.
    if (activeFocus.nonce > 0 && rootRef.current) {
      const r = rootRef.current.getBoundingClientRect();
      if (r.bottom < 160 || r.top > window.innerHeight - 160) {
        rootRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  }, [activeFocus, showingPatch]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return report.clauses.filter((c) =>
      [c.rule_id, c.title, c.quote].some((s) => s.toLowerCase().includes(q)),
    );
  }, [report.clauses, query]);

  const select = (ruleId: string) => {
    if (showingPatch) setV2Rule((p) => ({ ruleId, nonce: (p?.nonce ?? 0) + 1 }));
    else onSelectRule(ruleId);
  };

  const runGateTest = async () => {
    if (!presetId) return;
    setGateTest({ state: "running" });
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test_hallucination", presetId }),
      });
      const data = (await res.json()) as {
        error?: string;
        gate_rejected_as_expected?: boolean;
        original_verbatim_quote?: string;
        injected_hallucinated_quote?: string;
        provenance_report?: { failures?: Array<{ reason: string }> };
      };
      if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
      setGateTest({
        state: "done",
        rejected: Boolean(data.gate_rejected_as_expected),
        original: data.original_verbatim_quote ?? "",
        injected: data.injected_hallucinated_quote ?? "",
        reason: data.provenance_report?.failures?.[0]?.reason ?? "",
      });
    } catch (err) {
      setGateTest({ state: "error", message: err instanceof Error ? err.message : String(err) });
    }
  };

  const markTone = (c: RuleClauseItem): string => {
    const isActive = c.rule_id === activeId;
    if (showingPatch) {
      if (c.mode === "escalate") return "bg-transparent underline decoration-rule-strong decoration-dashed hover:decoration-ink";
      return isActive
        ? "bg-safe text-white clause-flash-safe"
        : "bg-safe-wash text-ink hover:bg-safe-line";
    }
    if (triggered.has(c.rule_id)) {
      return isActive ? "bg-loss text-white clause-flash" : "bg-loss-wash text-ink hover:bg-loss-line";
    }
    if (isActive) return "bg-ink text-white";
    return "bg-transparent underline decoration-rule-strong decoration-1 hover:decoration-ink";
  };

  const idTone = (c: RuleClauseItem): string => {
    if (!showingPatch && triggered.has(c.rule_id)) return "text-loss";
    if (showingPatch && c.mode !== "escalate") return "text-safe";
    return "text-ink-2";
  };

  const tabs = patched ? (["v1", "v2"] as const) : (["v1"] as const);

  return (
    <section
      ref={rootRef}
      aria-label="Source policy"
      className="sheet flex max-h-[34rem] min-h-0 scroll-mt-[calc(var(--header-h)+12px)] flex-col lg:max-h-[calc(100dvh-var(--header-h)-24px)]"
    >
      <div className="border-b border-rule px-4 pb-3 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <h2 className="text-[15px] font-bold text-ink">Exact Source Policy</h2>
          <span
            className={`rounded-[3px] px-2 py-0.5 text-xs font-semibold ${
              report.gate_passed
                ? "bg-safe-wash text-safe"
                : "bg-loss-wash text-loss"
            }`}
          >
            {report.verified_clauses}/{report.total_clauses} exact quotes verified
          </span>
        </div>
        <p className="mt-1 text-xs text-ink-2">
          Every rule is locked character-for-character to the highlighted text below (zero AI paraphrasing).
        </p>
        <a
          href={sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-1 block truncate font-mono text-[11px] text-ink-3 hover:text-ink hover:underline"
        >
          {sourceUrl}
        </a>

        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <div className="relative min-w-40 flex-1">
            <Search
              aria-hidden
              className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-3"
            />
            <input
              type="search"
              aria-label="Search clauses"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Filter ${report.total_clauses} quotes...`}
              className="h-9 w-full rounded-control border border-rule pl-8 pr-2 text-base placeholder:text-ink-3 sm:text-[13px]"
            />
          </div>
          {presetId && (
            <button
              type="button"
              disabled={gateTest.state === "running"}
              onClick={() => void runGateTest()}
              title="Alters one word in a quote to prove the Verbatim Citation Gate refuses hallucinated rules"
              className="btn px-3 text-xs font-semibold"
            >
              {gateTest.state === "running" ? "Testing gate..." : "Test fake quote gate"}
            </button>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-3">
          {showingPatch ? (
            <span className="flex items-center gap-1.5">
              <span aria-hidden className="inline-block h-2.5 w-3.5 rounded-[2px] bg-safe-wash border border-safe-line" />
              Patched v2 guardrail clause
            </span>
          ) : (
            <span className="flex items-center gap-1.5">
              <span aria-hidden className="inline-block h-2.5 w-3.5 rounded-[2px] bg-loss-wash border border-loss-line" />
              Highlighted = clause enabling the loophole
            </span>
          )}
          <span>Click any rule ID on left to jump</span>
        </div>
      </div>

      {gateTest.state !== "idle" && gateTest.state !== "running" && (
        <div role="status" className="border-b border-rule bg-inset px-4 py-3 text-[13px]">
          <div className="flex items-baseline justify-between gap-4">
            <strong className="font-semibold">
              {gateTest.state === "error"
                ? "The gate test did not run"
                : gateTest.rejected
                  ? "Fake citation rejected"
                  : "The gate let a fake citation through"}
            </strong>
            <button
              type="button"
              onClick={() => setGateTest({ state: "idle" })}
              className="text-ink-2 underline underline-offset-2 hover:text-ink"
            >
              Dismiss
            </button>
          </div>
          {gateTest.state === "error" ? (
            <p className="mt-1 text-loss">{gateTest.message}</p>
          ) : (
            <>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 font-serif">
                <dt className="font-sans text-ink-3">Injected</dt>
                <dd className="text-loss line-through decoration-1">{gateTest.injected}</dd>
                <dt className="font-sans text-ink-3">Source</dt>
                <dd>{gateTest.original}</dd>
              </dl>
              {gateTest.reason && (
                <p className="mt-2 text-xs text-ink-2">{gateTest.reason.replaceAll("`", "")}</p>
              )}
            </>
          )}
        </div>
      )}

      {report.failures.length > 0 && (
        <div className="border-b border-rule bg-loss-wash px-4 py-2 text-[13px]">
          <strong className="font-semibold text-loss">Citations not found in the source: </strong>
          {report.failures.map((f) => f.rule_id).join(", ")}
        </div>
      )}

      {tabs.length > 1 && (
        <div role="group" aria-label="Policy version" className="flex border-b border-rule">
          {tabs.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={version === v}
              onClick={() => setVersion(v)}
              className={`relative min-h-10 flex-1 border-rule text-[13px] last:border-l ${
                version === v ? "font-semibold" : "bg-inset text-ink-2 hover:text-ink"
              }`}
            >
              {version === v && (
                <span
                  aria-hidden
                  className={`absolute inset-x-0 top-0 h-0.5 ${v === "v1" ? "bg-loss" : "bg-safe"}`}
                />
              )}
              {v === "v1" ? "v1 in production" : "v2 patched"}
            </button>
          ))}
        </div>
      )}

      {matches && (
        <ul className="scroll-quiet max-h-52 shrink-0 overflow-y-auto border-b border-rule bg-inset">
          {matches.length === 0 && (
            <li className="px-4 py-3 text-[13px] text-ink-2">
              No clause mentions &ldquo;{query.trim()}&rdquo;.
            </li>
          )}
          {matches.map((c) => (
            <li key={c.rule_id}>
              <button
                type="button"
                onClick={() => select(c.rule_id)}
                className="flex w-full gap-3 px-4 py-2 text-left text-[13px] hover:bg-sheet"
              >
                <span className={`w-11 shrink-0 font-mono text-xs leading-5 font-semibold ${idTone(c)}`}>
                  {c.rule_id}
                </span>
                <span className="min-w-0">
                  <span className="font-medium">{c.title}</span>
                  <span className="block truncate text-ink-3">{c.quote}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div
        ref={scrollRef}
        role="region"
        aria-label="Policy text"
        tabIndex={0}
        className="scroll-quiet min-h-0 flex-1 overflow-y-auto py-3 pr-4 font-serif text-[15px] leading-[1.6]"
      >
        {lines.map((line) =>
          line.pieces.length === 0 ? (
            <div key={line.start} className="h-3" />
          ) : (
            <div key={line.start} className="grid grid-cols-[3.75rem_1fr] py-0.5">
              <span className="flex flex-col items-end pr-3 font-mono text-xs leading-6">
                {line.opens.map((c) => (
                  <button
                    key={c.rule_id}
                    type="button"
                    onClick={() => select(c.rule_id)}
                    aria-label={`${c.rule_id}: ${c.title}`}
                    title={c.title}
                    className={`font-semibold hover:underline ${idTone(c)}`}
                  >
                    {c.rule_id}
                  </button>
                ))}
              </span>
              <p
                className={`min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere] ${
                  HEADING.test(line.pieces[0].text) ? "font-semibold" : ""
                }`}
              >
                {line.pieces.map((p, i) => {
                  const c = p.clause;
                  if (!c) return <React.Fragment key={i}>{p.text}</React.Fragment>;
                  const isActive = c.rule_id === activeId;
                  return (
                    <mark
                      // Remounting on each click restarts the flash.
                      key={`${i}-${isActive ? activeFocus?.nonce : "rest"}`}
                      ref={(el) => {
                        if (el) markRefs.current[c.rule_id] = el;
                      }}
                      onClick={() => select(c.rule_id)}
                      className={`cursor-pointer rounded-[2px] box-decoration-clone px-0.5 underline-offset-4 transition-colors ${markTone(c)}`}
                    >
                      {p.text}
                    </mark>
                  );
                })}
              </p>
            </div>
          ),
        )}
      </div>

      <div className="flex min-h-10 flex-wrap items-baseline justify-between gap-x-4 border-t border-rule px-4 py-2 text-[13px]">
        {active ? (
          <span className="min-w-0">
            <span className={`font-mono text-xs font-semibold ${idTone(active)}`}>
              {active.rule_id}
            </span>{" "}
            <span className="font-medium">{active.title}</span>
            {active.mode === "escalate" && (
              <span className="text-ink-3"> (goes to human review)</span>
            )}
          </span>
        ) : (
          <span className="text-ink-3">Select a clause to see its exact position.</span>
        )}
        <span className="font-mono text-xs tabular-nums text-ink-3">
          {active && active.span_start !== null && active.span_end !== null
            ? `chars ${count(active.span_start)}\u2013${count(active.span_end)} of ${count(text.length)}`
            : `${count(text.length)} chars`}
        </span>
      </div>
    </section>
  );
}
