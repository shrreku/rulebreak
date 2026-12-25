"""Tests for live URL / Markdown compiler with strict verbatim spans and Z3 proving."""

from __future__ import annotations

import pytest

from rulebreak_engine.url_compiler import compile_and_audit_markdown

SAMPLE_MARKDOWN = """# Acme Cloud Store — Holiday Promotions & Pricing Terms

## Discount Codes
Use promo code SAVE25 for 25% off your annual checkout cart.
Use partner code TEAM20 for an extra 20% off team upgrades.
New customers spending over $100 receive a $50 welcome credit automatically.
Refer a colleague and earn an additional $35 referral credit on orders over $75.

## Shipping & Guarantees
Free shipping applies to all orders over $100 gross subtotal.
"""


def test_markdown_url_compiler_extracts_verbatim_clauses_and_proves_unsat_patch() -> None:
    res = compile_and_audit_markdown(
        source_text=SAMPLE_MARKDOWN,
        source_url="https://acme-store.example/promos",
        title="Acme Holiday Promos",
        order_count=2000,
    )
    prov = res["provenance"]
    assert prov["gate_passed"] is True
    assert prov["verbatim_accuracy"] == 1.0
    assert prov["verified_clauses"] >= 4
    for clause in prov["clauses"]:
        s, e = clause["span_start"], clause["span_end"]
        assert SAMPLE_MARKDOWN[s:e] == clause["quote"]

    assert len(res["exploits"]) == 1
    assert res["exploits"][0]["z3_status"] == "SAT"
    assert res["exploits"][0]["exposure_per_order_usd"] > 0.0

    pv = res["patch_verification"]
    assert pv["all_unsat"] is True
    assert pv["invariants_passed"] == 4
    assert res["replay_10k"]["net_savings_usd"] > 0.0
    assert res["replay_10k"]["v2_total_exposure_usd"] == 0.0


def test_markdown_url_compiler_rejects_empty_or_tiny_input() -> None:
    with pytest.raises(ValueError, match="at least 20 characters"):
        compile_and_audit_markdown(source_text="short", source_url="https://x.test")
