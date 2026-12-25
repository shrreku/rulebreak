"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  FileText,
  CheckCircle2,
  ShieldX,
  Search,
  FlaskConical,
  Loader2,
} from "lucide-react";
import type { ProvenanceReportData, RuleClauseItem } from "@/lib/types";

interface VerbatimPolicyViewerProps {
  sourceText: string;
  sourceUrl: string;
  provenance: ProvenanceReportData;
  activeRuleId: string | null;
  onSelectRule: (ruleId: string) => void;
  presetId?: string;
}

interface TextSegment {
  text: string;
  clause?: RuleClauseItem;
}

function buildHighlightedSegments(
  sourceText: string,
  clauses: RuleClauseItem[],
): TextSegment[] {
  const validSpans = clauses
    .filter(
      (c) =>
        c.verified &&
        typeof c.span_start === "number" &&
        typeof c.span_end === "number" &&
        c.span_start >= 0 &&
        c.span_end > c.span_start &&
        c.span_end <= sourceText.length,
    )
    .sort((a, b) => (a.span_start ?? 0) - (b.span_start ?? 0));

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const clause of validSpans) {
    const start = clause.span_start ?? 0;
    const end = clause.span_end ?? 0;
    if (start < cursor) continue;
    if (start > cursor) {
      segments.push({ text: sourceText.slice(cursor, start) });
    }
    segments.push({ text: sourceText.slice(start, end), clause });
    cursor = end;
  }

  if (cursor < sourceText.length) {
    segments.push({ text: sourceText.slice(cursor) });
  }
  return segments;
}

export function VerbatimPolicyViewer({
  sourceText,
  sourceUrl,
  provenance,
  activeRuleId,
  onSelectRule,
  presetId,
}: VerbatimPolicyViewerProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [hallucinationDemo, setHallucinationDemo] = useState<{
    loading: boolean;
    result: null | {
      rejected: boolean;
      originalQuote: string;
      injectedQuote: string;
      reason: string;
    };
  }>({ loading: false, result: null });

  const spanRefs = useRef<Record<string, HTMLSpanElement | null>>({});

  useEffect(() => {
    setHallucinationDemo({ loading: false, result: null });
  }, [sourceText]);

  useEffect(() => {
    if (!activeRuleId) return;
    const el = spanRefs.current[activeRuleId];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeRuleId]);

  const segments = useMemo(
    () => buildHighlightedSegments(sourceText, provenance.clauses),
    [sourceText, provenance.clauses],
  );

  const filteredClauses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return provenance.clauses;
    return provenance.clauses.filter(
      (c) =>
        c.rule_id.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.quote.toLowerCase().includes(q),
    );
  }, [provenance.clauses, searchQuery]);

  const handleTestHallucination = async () => {
    if (!presetId) return;
    setHallucinationDemo({ loading: true, result: null });
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test_hallucination",
          presetId,
        }),
      });
      const data = (await res.json()) as {
        gate_rejected_as_expected?: boolean;
        original_verbatim_quote?: string;
        injected_hallucinated_quote?: string;
        provenance_report?: { failures?: Array<{ reason: string }> };
      };
      setHallucinationDemo({
        loading: false,
        result: {
          rejected: Boolean(data.gate_rejected_as_expected),
          originalQuote: data.original_verbatim_quote ?? "",
          injectedQuote: data.injected_hallucinated_quote ?? "",
          reason:
            data.provenance_report?.failures?.[0]?.reason ??
            "Verbatim citation gate rejected paraphrased quote.",
        },
      });
    } catch (err) {
      setHallucinationDemo({
        loading: false,
        result: {
          rejected: true,
          originalQuote: "",
          injectedQuote: "",
          reason: err instanceof Error ? err.message : String(err),
        },
      });
    }
  };

  return (
    <div className="flex flex-col rounded-xl border border-[#e3dfd4] bg-white shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e3dfd4] px-4 py-3">
        <div>
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-stone-600" />
            <h2 className="text-sm font-semibold text-[#141413]">
              Verbatim Citation Grounding
            </h2>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono-tech text-[10px] font-semibold ${
                provenance.gate_passed
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                  : "border-red-300 bg-red-50 text-red-800"
              }`}
            >
              {provenance.gate_passed ? (
                <CheckCircle2 className="h-3 w-3" />
              ) : (
                <ShieldX className="h-3 w-3" />
              )}
              {provenance.verified_clauses}/{provenance.total_clauses} EXACT VERBATIM (
              {Math.round(provenance.verbatim_accuracy * 100)}%)
            </span>
          </div>
          <p className="mt-0.5 truncate font-mono-tech text-[11px] text-stone-500">
            {sourceUrl}
          </p>
        </div>

        {presetId && (
          <button
            type="button"
            disabled={hallucinationDemo.loading}
            onClick={handleTestHallucination}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 transition hover:bg-amber-100"
            title="Inject a paraphrased 1-word hallucination and watch the Verbatim Citation Gate reject it loudly"
          >
            {hallucinationDemo.loading ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <FlaskConical className="h-3 w-3" />
            )}
            <span>Test Hallucination Gate</span>
          </button>
        )}
      </div>

      {hallucinationDemo.result && (
        <div className="border-b border-red-200 bg-red-50/90 px-4 py-3 text-xs text-red-950">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] font-bold uppercase tracking-wider text-red-800">
              <ShieldX className="h-3.5 w-3.5" />
              HALLUCINATION REJECTED LOUDLY (GATE PASSED = FALSE)
            </span>
            <button
              type="button"
              onClick={() => setHallucinationDemo({ loading: false, result: null })}
              className="text-[11px] font-medium text-red-700 underline hover:text-red-900"
            >
              Dismiss
            </button>
          </div>
          <p className="mt-1 text-red-900">{hallucinationDemo.result.reason}</p>
          {hallucinationDemo.result.injectedQuote && (
            <div className="mt-2 grid gap-1.5 rounded-lg border border-red-200 bg-white/80 p-2 font-mono-tech text-[11px]">
              <div className="text-red-700">
                <span className="font-bold">Injected (rejected):</span>{" "}
                {hallucinationDemo.result.injectedQuote}
              </div>
              <div className="text-emerald-800">
                <span className="font-bold">Source verbatim:</span>{" "}
                {hallucinationDemo.result.originalQuote}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Compiled Rule Chips + Clause Search */}
      <div className="border-b border-[#e3dfd4] bg-[#faf9f6] p-3">
        <div className="flex items-center gap-2 rounded-lg border border-[#e3dfd4] bg-white px-2.5 py-1.5">
          <Search className="h-3.5 w-3.5 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search compiled clauses (backed by Convex searchIndex in cloud mode)..."
            className="w-full bg-transparent text-xs text-[#141413] placeholder:text-stone-400 focus:outline-none"
          />
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {filteredClauses.map((clause) => {
            const isSelected = activeRuleId === clause.rule_id;
            return (
              <button
                key={clause.rule_id}
                type="button"
                onClick={() => onSelectRule(clause.rule_id)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                  isSelected
                    ? "border-red-600 bg-red-600 text-white shadow-2xs"
                    : clause.mode === "escalate"
                      ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                      : "border-[#dcd7c9] bg-white text-stone-700 hover:border-stone-400"
                }`}
              >
                <span className="font-mono-tech font-bold">{clause.rule_id}</span>
                <span className="max-w-[170px] truncate">{clause.title}</span>
                {clause.span_start !== null && clause.span_end !== null && (
                  <span
                    className={`font-mono-tech text-[9px] ${
                      isSelected ? "text-red-100" : "text-stone-400"
                    }`}
                  >
                    [{clause.span_start}:{clause.span_end}]
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Exact Verbatim Source Policy Document */}
      <div className="max-h-[540px] overflow-y-auto p-4">
        <div className="mb-2 flex items-center justify-between text-[11px] text-stone-500">
          <span>Click any rule badge or exploit clause to jump to exact verbatim span</span>
          <span className="font-mono-tech">{sourceText.length.toLocaleString()} chars</span>
        </div>
        <pre className="whitespace-pre-wrap rounded-lg border border-[#ebe7dc] bg-[#fcfbf8] p-4 font-mono-tech text-xs leading-6 text-stone-800">
          {segments.map((seg, idx) => {
            if (!seg.clause) {
              return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
            }
            const c = seg.clause;
            const isActive = activeRuleId === c.rule_id;
            return (
              <span
                key={`${c.rule_id}-${idx}`}
                ref={(el) => {
                  spanRefs.current[c.rule_id] = el;
                }}
                onClick={() => onSelectRule(c.rule_id)}
                className={`cursor-pointer rounded px-0.5 py-0.5 transition ${
                  isActive
                    ? "span-flash bg-red-200/90 text-red-950 ring-2 ring-red-500"
                    : c.mode === "escalate"
                      ? "bg-amber-100/90 text-amber-950 hover:bg-amber-200"
                      : "bg-emerald-100/80 text-emerald-950 hover:bg-emerald-200/90"
                }`}
                title={`${c.rule_id}: ${c.title} [chars ${c.span_start}..${c.span_end}]`}
              >
                <span className="mr-1 inline-block rounded bg-[#141413] px-1 py-0 text-[9px] font-bold text-white align-middle">
                  {c.rule_id}
                </span>
                {seg.text}
              </span>
            );
          })}
        </pre>
      </div>
    </div>
  );
}
