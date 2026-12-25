"""Active-branch verification and forced-failure/fallback contract tests for CLI & engine."""

from __future__ import annotations

import io
import json
import sys
from unittest.mock import patch

from rulebreak_engine.cli import main, run_hallucination_test


def test_active_z3_branch_cli_emits_real_non_zero_telemetry() -> None:
    buf = io.StringIO()
    with patch.object(sys, "stdout", buf):
        rc = main(["audit", "--preset", "ecommerce_promo", "--include-patch"])
    assert rc == 0
    data = json.loads(buf.getvalue())
    assert data["ok"] is True
    assert data["execution_mode"] == "local_verified_z3"
    assert data["engine_version"].startswith("z3-")
    assert data["timings_ms"]["z3_exploit_prover_ms"] > 0.0
    assert data["timings_ms"]["z3_patch_unsat_ms"] > 0.0
    assert data["timings_ms"]["replay_10k_ms"] > 0.0
    assert data["exploits"][0]["solver_engine"] == "z3_smt_optimize"


def test_forced_failure_unknown_preset_returns_explicit_error_not_silent_fallback() -> None:
    buf = io.StringIO()
    with patch.object(sys, "stdout", buf):
        rc = main(["audit", "--preset", "nonexistent_preset_xyz"])
    assert rc == 1
    data = json.loads(buf.getvalue())
    assert data["ok"] is False
    assert data["error_type"] == "KeyError"
    assert "nonexistent_preset_xyz" in data["error"]


def test_forced_hallucination_demo_reports_explicit_rejection() -> None:
    res = run_hallucination_test("ecommerce_promo")
    assert res["ok"] is True
    assert res["gate_rejected_as_expected"] is True
    assert res["provenance_report"]["gate_passed"] is False
    assert res["provenance_report"]["failed_clauses"] == 1
    assert len(res["provenance_report"]["failures"]) == 1
