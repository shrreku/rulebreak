"""Verbatim clause span citation gate.

Every compiled rule MUST cite an exact, contiguous verbatim substring of the source
policy document. If a quote is paraphrased, truncated with invented words, or has
an invalid character span, the gate fails loudly so hallucinated rules can never
silently enter Z3 verification.
"""

from __future__ import annotations

import difflib
from dataclasses import asdict, dataclass
from typing import Any

from rulebreak_engine.schema import RuleClause


class ProvenanceError(ValueError):
    """Raised when one or more compiled rules fail exact verbatim citation verification."""

    def __init__(self, message: str, failed_clauses: list[dict[str, Any]]) -> None:
        super().__init__(message)
        self.failed_clauses = failed_clauses


@dataclass
class ProvenanceReport:
    """Structured receipt from the Verbatim Citation Gate."""

    gate_passed: bool
    total_clauses: int
    verified_clauses: int
    failed_clauses: int
    verbatim_accuracy: float
    clauses: list[RuleClause]
    failures: list[dict[str, Any]]

    def to_dict(self) -> dict[str, Any]:
        return {
            "gate_passed": self.gate_passed,
            "total_clauses": self.total_clauses,
            "verified_clauses": self.verified_clauses,
            "failed_clauses": self.failed_clauses,
            "verbatim_accuracy": self.verbatim_accuracy,
            "clauses": [c.to_dict() for c in self.clauses],
            "failures": self.failures,
        }


def _find_closest_excerpt(source_text: str, quote: str) -> str:
    """Locate the closest line in source_text to give a crisp failure diagnostic."""
    lines = [ln.strip() for ln in source_text.splitlines() if ln.strip()]
    if not lines:
        return ""
    matches = difflib.get_close_matches(quote.strip(), lines, n=1, cutoff=0.2)
    if matches:
        return matches[0][:200]
    best_line = max(
        lines,
        key=lambda ln: difflib.SequenceMatcher(None, quote[:160], ln[:160]).ratio(),
    )
    return best_line[:200]


def verify_clauses_verbatim(
    source_text: str,
    clauses: list[RuleClause],
    *,
    fail_loud: bool = True,
) -> ProvenanceReport:
    """Verify every RuleClause quote matches `source_text` verbatim at exact character offsets.

    Rules:
    - Empty source text or empty quote is always rejected.
    - Duplicate rule_ids are rejected loudly.
    - If `span_start` and `span_end` are already set, checks `source_text[start:end] == quote`.
    - Otherwise locates the exact substring via `source_text.find(quote)` and records
      `[span_start, span_end)` so the UI can highlight the exact character range.
    - If `fail_loud=True` and ANY clause fails verification, raises `ProvenanceError`.
    """
    if not isinstance(source_text, str) or not source_text.strip():
        failure = {
            "rule_id": "*",
            "reason": "Source policy text is empty; verbatim provenance cannot be verified.",
            "quote": "",
            "closest_source_excerpt": "",
        }
        if fail_loud:
            raise ProvenanceError(failure["reason"], [failure])
        return ProvenanceReport(
            gate_passed=False,
            total_clauses=len(clauses),
            verified_clauses=0,
            failed_clauses=max(1, len(clauses)),
            verbatim_accuracy=0.0,
            clauses=[],
            failures=[failure],
        )

    verified_list: list[RuleClause] = []
    failures: list[dict[str, Any]] = []
    seen_ids: set[str] = set()

    for clause in clauses:
        rule_id = (clause.rule_id or "").strip()
        quote = clause.quote if isinstance(clause.quote, str) else ""

        if not rule_id:
            reason = "Rule is missing a non-empty rule_id."
            verified_list.append(
                RuleClause(
                    rule_id=rule_id,
                    title=clause.title,
                    quote=quote,
                    mode=clause.mode,
                    section=clause.section,
                    span_start=None,
                    span_end=None,
                    verified=False,
                    mismatch_reason=reason,
                )
            )
            failures.append(
                {
                    "rule_id": rule_id or "<missing>",
                    "reason": reason,
                    "quote": quote,
                    "closest_source_excerpt": "",
                }
            )
            continue

        if rule_id in seen_ids:
            reason = f"Duplicate rule_id `{rule_id}` detected in compiled policy."
            verified_list.append(
                RuleClause(
                    rule_id=rule_id,
                    title=clause.title,
                    quote=quote,
                    mode=clause.mode,
                    section=clause.section,
                    span_start=None,
                    span_end=None,
                    verified=False,
                    mismatch_reason=reason,
                )
            )
            failures.append(
                {
                    "rule_id": rule_id,
                    "reason": reason,
                    "quote": quote,
                    "closest_source_excerpt": "",
                }
            )
            continue
        seen_ids.add(rule_id)

        if not quote or not quote.strip():
            reason = f"Rule `{rule_id}` has an empty quote."
            verified_list.append(
                RuleClause(
                    rule_id=rule_id,
                    title=clause.title,
                    quote=quote,
                    mode=clause.mode,
                    section=clause.section,
                    span_start=None,
                    span_end=None,
                    verified=False,
                    mismatch_reason=reason,
                )
            )
            failures.append(
                {
                    "rule_id": rule_id,
                    "reason": reason,
                    "quote": quote,
                    "closest_source_excerpt": "",
                }
            )
            continue

        # Validate explicit offsets if supplied; otherwise resolve exact match.
        if clause.span_start is not None or clause.span_end is not None:
            start = clause.span_start
            end = clause.span_end
            if (
                start is None
                or end is None
                or start < 0
                or end > len(source_text)
                or start >= end
            ):
                reason = (
                    f"Rule `{rule_id}` has out-of-bounds span [{start}, {end}) "
                    f"for source length {len(source_text)}."
                )
                closest = _find_closest_excerpt(source_text, quote)
                verified_list.append(
                    RuleClause(
                        rule_id=rule_id,
                        title=clause.title,
                        quote=quote,
                        mode=clause.mode,
                        section=clause.section,
                        span_start=start,
                        span_end=end,
                        verified=False,
                        mismatch_reason=reason,
                    )
                )
                failures.append(
                    {
                        "rule_id": rule_id,
                        "reason": reason,
                        "quote": quote,
                        "closest_source_excerpt": closest,
                    }
                )
                continue

            slice_text = source_text[start:end]
            if slice_text != quote:
                reason = (
                    f"Rule `{rule_id}` span [{start}:{end}] mismatch: "
                    f"expected verbatim {slice_text!r} but got {quote!r}."
                )
                verified_list.append(
                    RuleClause(
                        rule_id=rule_id,
                        title=clause.title,
                        quote=quote,
                        mode=clause.mode,
                        section=clause.section,
                        span_start=start,
                        span_end=end,
                        verified=False,
                        mismatch_reason=reason,
                    )
                )
                failures.append(
                    {
                        "rule_id": rule_id,
                        "reason": reason,
                        "quote": quote,
                        "closest_source_excerpt": slice_text[:200],
                    }
                )
                continue

            verified_list.append(
                RuleClause(
                    rule_id=rule_id,
                    title=clause.title,
                    quote=quote,
                    mode=clause.mode,
                    section=clause.section,
                    span_start=start,
                    span_end=end,
                    verified=True,
                    mismatch_reason=None,
                )
            )
        else:
            idx = source_text.find(quote)
            if idx == -1:
                closest = _find_closest_excerpt(source_text, quote)
                reason = (
                    f"Verbatim citation mismatch on `{rule_id}`: cited quote does not appear "
                    "character-for-character in source policy (possible hallucination or paraphrase)."
                )
                verified_list.append(
                    RuleClause(
                        rule_id=rule_id,
                        title=clause.title,
                        quote=quote,
                        mode=clause.mode,
                        section=clause.section,
                        span_start=None,
                        span_end=None,
                        verified=False,
                        mismatch_reason=reason,
                    )
                )
                failures.append(
                    {
                        "rule_id": rule_id,
                        "reason": reason,
                        "quote": quote,
                        "closest_source_excerpt": closest,
                    }
                )
                continue

            verified_list.append(
                RuleClause(
                    rule_id=rule_id,
                    title=clause.title,
                    quote=quote,
                    mode=clause.mode,
                    section=clause.section,
                    span_start=idx,
                    span_end=idx + len(quote),
                    verified=True,
                    mismatch_reason=None,
                )
            )

    total = len(clauses)
    n_verified = sum(1 for c in verified_list if c.verified)
    n_failed = len(failures)
    accuracy = round(n_verified / total, 4) if total > 0 else 0.0
    gate_passed = total > 0 and n_failed == 0

    report = ProvenanceReport(
        gate_passed=gate_passed,
        total_clauses=total,
        verified_clauses=n_verified,
        failed_clauses=n_failed,
        verbatim_accuracy=accuracy,
        clauses=verified_list,
        failures=failures,
    )

    if fail_loud and not gate_passed:
        summary = "; ".join(f["reason"] for f in failures) or "No clauses provided."
        raise ProvenanceError(f"Verbatim Citation Gate FAILED: {summary}", failures)

    return report
