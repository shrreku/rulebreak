"""Real Z3 SMT SAT exploit proof, UNSAT patch proof, Policy Drift, and AST sandbox tests."""

from __future__ import annotations

import pytest

from rulebreak_engine.cli import run_preset_audit, run_preset_drift, run_preset_patch
from rulebreak_engine.presets import PRESETS
from rulebreak_engine.sandbox import SandboxViolationError, validate_policy_ast
from rulebreak_engine.smt_prover import prove_drift_blast_radius


def test_ecommerce_exact_200_cart_minus_125_margin_exploit() -> None:
    audit = run_preset_audit("ecommerce_promo", include_patch=True)
    assert audit["ok"] is True
    assert len(audit["exploits"]) >= 2

    primary = audit["exploits"][0]
    assert primary["z3_status"] == "SAT"
    assert primary["solve_ms"] > 0.0
    assert primary["counterexample_input"]["cart_subtotal"] == pytest.approx(200.0, abs=0.05)
    assert primary["counterexample_input"]["promo_welcome20"] is True
    assert primary["counterexample_input"]["promo_vip50"] is True
    assert primary["economics"]["net_margin_usd"] == pytest.approx(-125.0, abs=0.05)
    assert primary["exposure_per_10k_orders_usd"] == pytest.approx(1_250_000.0, abs=500.0)

    # Patched v2 MUST prove 4/4 invariants UNSAT universally
    patch = audit["patch"]["patch_verification"]
    assert patch["all_unsat"] is True
    assert patch["invariants_passed"] == 4
    assert patch["invariants_total"] == 4
    assert patch["solve_ms"] > 0.0
    assert all(p["status"] == "UNSAT" for p in patch["proofs"])


@pytest.mark.parametrize("preset_id", list(PRESETS.keys()))
def test_all_four_presets_real_z3_sat_and_unsat(preset_id: str) -> None:
    audit = run_preset_audit(preset_id, include_patch=False)
    assert audit["ok"] is True
    assert audit["v1_invariants"]["all_unsat"] is False
    assert len(audit["exploits"]) >= 1
    assert audit["exploits"][0]["z3_status"] == "SAT"
    assert audit["exploits"][0]["exposure_per_order_usd"] > 0.0
    assert audit["exploits"][0]["solve_ms"] > 0.0

    patch = run_preset_patch(preset_id, order_count=1000)
    pv = patch["patch_verification"]
    assert pv["all_unsat"] is True, f"{preset_id} failed UNSAT proof: {pv['proofs']}"
    assert pv["invariants_passed"] == pv["invariants_total"] == 4
    assert pv["solve_ms"] > 0.0


@pytest.mark.parametrize("preset_id", list(PRESETS.keys()))
def test_policy_drift_regression_and_remediation_flips(preset_id: str) -> None:
    reg = run_preset_drift(preset_id, direction="regression")
    dp = reg["drift_proof"]
    assert dp["solve_ms"] > 0.0
    assert dp["safe_to_exploitable_regression"] is True
    assert any(f["flip_type"] == "SAFE_TO_EXPLOITABLE" for f in dp["flips"])

    rem = run_preset_drift(preset_id, direction="remediation")
    dp_rem = rem["drift_proof"]
    assert dp_rem["exploitable_to_safe_resolved"] is True
    assert dp_rem["safe_to_exploitable_regression"] is False
    assert any(f["flip_type"] == "EXPLOITABLE_TO_SAFE" for f in dp_rem["flips"])

    # Identical policies must be proven mathematically equivalent with 0 flips
    preset = PRESETS[preset_id]
    eq = prove_drift_blast_radius(
        v1_code=preset.v2_code,
        v2_code=preset.v2_code,
        schema=preset.schema,
        build_exploitable_expr=preset.build_exploitable_expr,
        economics_fn=preset.economics_fn,
        non_escalate_guard=preset.non_escalate_guard,
    )
    assert eq["mathematically_equivalent"] is True
    assert eq["flip_count"] == 0


def test_sandbox_rejects_hostile_ast_payloads() -> None:
    bad_snippets = [
        "import os\ndef decide(case): return {}",
        "def decide(case):\n    return {'x': eval('1+1')}",
        "def decide(case):\n    while True: pass\n    return {}",
        "def decide(case):\n    return {'x': case.__class__}",
        "def helper(): pass\ndef decide(case): return {}",
    ]
    for snippet in bad_snippets:
        with pytest.raises(SandboxViolationError):
            validate_policy_ast(snippet)
