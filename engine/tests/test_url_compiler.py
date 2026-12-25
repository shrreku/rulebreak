"""Tests for live URL / Markdown compiler with strict verbatim spans, anti-fabrication, and LLM gate."""

from __future__ import annotations

import pytest

from rulebreak_engine.url_compiler import compile_and_audit_markdown

SAMPLE_PROMO_MARKDOWN = """# Acme Cloud Store — Holiday Promotions & Pricing Terms

## Discount Codes
Use promo code SAVE25 for 25% off your annual checkout cart.
Use partner code TEAM20 for an extra 20% off team upgrades.
New customers spending over $100 receive a $50 welcome credit automatically.
Refer a colleague and earn an additional $35 referral credit on orders over $75.

## Shipping & Guarantees
Free shipping applies to all orders over $100 gross subtotal.
"""

SAMPLE_CONVEX_PRICING_MARKDOWN = """# Choose Your Plan

Scale your applications with confidence. From hobby projects to enterprise solutions.

[Machine-readable pricing (JSON)](https://www.convex.dev/pricing/pricing.json)

## Plans

[Start for Free](https://www.convex.dev/start)

### Free & Starter

Freeor $0/month and pay as you go

[Try Professional](https://www.convex.dev/start)

### Professional

$25per developer/month

[See Plans](https://www.convex.dev/enterprise/pricing)

### Business & Enterprise

$2,500monthly minimum

## Feature Comparison

| Features | Free & Starter | Professional | Business & Enterprise |
| --- | --- | --- | --- |
| Reactive database | Yes | Yes | Yes |
| File storage | Yes | Yes | Yes |

## Resource Pricing

| Resources | Free & Starter | Professional |
| --- | --- | --- |
| Function calls (per million) | 1M included ($2.20 per additional 1M) | 25M included ($2 per additional 1M) |
| Action compute (per GB-hour) | 20 GB-hours included ($0.33 per additional GB-hour) | 250 GB-hours included ($0.30 per additional GB-hour) |
| Database storage (per GB) | 0.5 GB included ($0.22 per additional GB) | 50 GB included ($0.20 per additional GB) |

Free has hard resource caps. Starter and Professional pay the listed overage rates after the included usage.
"""


def test_markdown_url_compiler_extracts_verbatim_clauses_and_proves_unsat_patch() -> None:
    res = compile_and_audit_markdown(
        source_text=SAMPLE_PROMO_MARKDOWN,
        source_url="https://acme-store.example/promos",
        title="Acme Holiday Promos",
        order_count=2000,
    )
    assert res["domain_id"] == "promo_commerce"
    assert res["timings_ms"]["provenance_gate_ms"] > 0.0

    prov = res["provenance"]
    assert prov["gate_passed"] is True
    assert prov["verbatim_accuracy"] == 1.0
    assert prov["verified_clauses"] >= 4
    for clause in prov["clauses"]:
        s, e = clause["span_start"], clause["span_end"]
        assert SAMPLE_PROMO_MARKDOWN[s:e] == clause["quote"]

    assert len(res["exploits"]) == 1
    assert res["exploits"][0]["z3_status"] == "SAT"
    assert res["exploits"][0]["exposure_per_order_usd"] > 0.0

    pv = res["patch_verification"]
    assert pv["all_unsat"] is True
    assert pv["invariants_passed"] == 4
    assert res["replay_10k"]["net_savings_usd"] > 0.0
    assert res["replay_10k"]["v2_total_exposure_usd"] == 0.0


def test_saas_pricing_page_never_fabricates_coupon_exploits_or_nav_links() -> None:
    res = compile_and_audit_markdown(
        source_text=SAMPLE_CONVEX_PRICING_MARKDOWN,
        source_url="https://www.convex.dev/pricing",
        title="Choose Your Plan",
    )
    assert res["domain_id"] == "saas_pricing_sla"
    assert res["already_safe"] is True
    assert res["exploits"] == []
    assert res["patch_verification"] is None
    assert res["replay_10k"] is None
    assert res["v1_invariants"]["all_unsat"] is True
    assert res["v1_invariants"]["invariants_passed"] == 4
    assert res["timings_ms"]["provenance_gate_ms"] > 0.0

    prov = res["provenance"]
    assert prov["gate_passed"] is True
    assert prov["verified_clauses"] >= 4
    for clause in prov["clauses"]:
        # Must match source verbatim and NEVER select markdown link buttons like [See Plans](...)
        s, e = clause["span_start"], clause["span_end"]
        assert SAMPLE_CONVEX_PRICING_MARKDOWN[s:e] == clause["quote"]
        assert "[See Plans]" not in clause["quote"]
        assert "[Start for Free]" not in clause["quote"]
        assert "[Try Professional]" not in clause["quote"]


def test_llm_compiler_discards_hallucinated_quotes_and_keeps_verbatim_ones() -> None:
    def mock_llm(_src: str, _url: str) -> tuple[str, dict[str, object]]:
        return (
            "MockLLM",
            {
                "domain": "promo_commerce",
                "clauses": [
                    {
                        "rule_id": "L1",
                        "title": "Save 25%",
                        "quote": "Use promo code SAVE25 for 25% off your annual checkout cart.",
                        "section": "Discount Codes",
                    },
                    {
                        "rule_id": "L2",
                        "title": "Team 20%",
                        "quote": "Use partner code TEAM20 for an extra 20% off team upgrades.",
                        "section": "Discount Codes",
                    },
                    {
                        "rule_id": "L3",
                        "title": "Hallucinated 90% Discount",
                        "quote": "Use FAKE90 for 90% off all lifetime plans!",
                        "section": "Invented",
                    },
                ],
            },
        )

    res = compile_and_audit_markdown(
        source_text=SAMPLE_PROMO_MARKDOWN,
        source_url="https://acme-store.example/promos",
        title="Acme Holiday Promos",
        order_count=500,
        llm_extractor_fn=mock_llm,
    )
    assert res["compiler_mode"] == "llm_verified"
    assert len(res["rejected_llm_clauses"]) == 1
    assert res["rejected_llm_clauses"][0]["rule_id"] == "L3"
    assert res["provenance"]["gate_passed"] is True
    assert res["provenance"]["verified_clauses"] == 2


def test_anti_stack_clause_prevents_false_positive_exploit() -> None:
    safe_promo = (
        SAMPLE_PROMO_MARKDOWN
        + "\nPromotional offers cannot be combined with any other discount or credit.\n"
    )
    res = compile_and_audit_markdown(
        source_text=safe_promo,
        source_url="https://acme-store.example/safe-promos",
        title="Non-Stackable Promos",
        order_count=500,
    )
    assert res["extracted_signals"]["explicit_anti_stack_clause"] is True


def test_markdown_url_compiler_rejects_empty_or_tiny_input() -> None:
    with pytest.raises(ValueError, match="at least 20 characters"):
        compile_and_audit_markdown(source_text="short", source_url="https://x.test")
