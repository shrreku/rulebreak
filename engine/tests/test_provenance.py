"""Tests for Verbatim Citation Gate including hallucination rejection and hostile inputs."""

from __future__ import annotations

import pytest

from rulebreak_engine.presets import PRESETS
from rulebreak_engine.provenance import ProvenanceError, verify_clauses_verbatim
from rulebreak_engine.schema import RuleClause


def test_all_presets_pass_verbatim_gate_v1_and_v2() -> None:
    for preset_id, preset in PRESETS.items():
        r1 = verify_clauses_verbatim(preset.v1_text, preset.v1_clauses, fail_loud=True)
        assert r1.gate_passed, f"{preset_id} v1 failed verbatim provenance"
        assert r1.verbatim_accuracy == 1.0
        for clause in r1.clauses:
            assert clause.span_start is not None and clause.span_end is not None
            assert preset.v1_text[clause.span_start : clause.span_end] == clause.quote

        r2 = verify_clauses_verbatim(preset.v2_text, preset.v2_clauses, fail_loud=True)
        assert r2.gate_passed, f"{preset_id} v2 failed verbatim provenance"
        assert r2.verbatim_accuracy == 1.0
        for clause in r2.clauses:
            assert clause.span_start is not None and clause.span_end is not None
            assert preset.v2_text[clause.span_start : clause.span_end] == clause.quote


def test_paraphrased_or_hallucinated_quote_fails_loudly() -> None:
    preset = PRESETS["ecommerce_promo"]
    mutated = list(preset.v1_clauses)
    mutated[0] = RuleClause(
        rule_id="R1",
        title="Hallucinated 25% Discount",
        quote="Orders applying promo code WELCOME20 receive 25% off the gross cart subtotal.",
    )
    with pytest.raises(ProvenanceError) as exc_info:
        verify_clauses_verbatim(preset.v1_text, mutated, fail_loud=True)
    assert len(exc_info.value.failed_clauses) == 1
    assert exc_info.value.failed_clauses[0]["rule_id"] == "R1"
    assert "WELCOME20 receive 20%" in exc_info.value.failed_clauses[0]["closest_source_excerpt"]


def test_hostile_provenance_boundary_inputs() -> None:
    src = "Clause 1: Receive 15% off orders over $50."

    # Empty source text
    with pytest.raises(ProvenanceError):
        verify_clauses_verbatim("   ", [RuleClause("R1", "T", "15% off")], fail_loud=True)

    # Duplicate rule IDs
    dup_clauses = [
        RuleClause("R1", "First", "Receive 15% off"),
        RuleClause("R1", "Duplicate", "orders over $50."),
    ]
    with pytest.raises(ProvenanceError) as dup_exc:
        verify_clauses_verbatim(src, dup_clauses, fail_loud=True)
    assert "Duplicate rule_id" in dup_exc.value.failed_clauses[0]["reason"]

    # Out-of-bounds span
    oob_clause = [RuleClause("R1", "OOB", "Receive 15% off", span_start=-1, span_end=500)]
    with pytest.raises(ProvenanceError):
        verify_clauses_verbatim(src, oob_clause, fail_loud=True)

    # Wrong explicit span offset (off-by-one)
    off_by_one = [RuleClause("R1", "OffByOne", "Clause 1", span_start=1, span_end=9)]
    with pytest.raises(ProvenanceError):
        verify_clauses_verbatim(src, off_by_one, fail_loud=True)

    # Empty quote
    with pytest.raises(ProvenanceError):
        verify_clauses_verbatim(src, [RuleClause("R1", "Empty", "")], fail_loud=True)
