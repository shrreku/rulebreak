"""CLI & JSON bridge for running RuleBreak Z3 SMT audits, patches, drift diffs, and hallucination checks.

Invoked both locally via Node `execFile` and remotely inside Daytona cloud sandboxes.
Reads JSON payload from stdin or CLI args and writes structured JSON to stdout.
"""

from __future__ import annotations

import argparse
import difflib
import json
import sys
import time
from typing import Any

import z3

from rulebreak_engine.presets import PRESETS, get_preset
from rulebreak_engine.provenance import ProvenanceError, verify_clauses_verbatim
from rulebreak_engine.replay import run_shadow_replay
from rulebreak_engine.schema import RuleClause
from rulebreak_engine.smt_prover import (
    find_worst_exploit,
    prove_drift_blast_radius,
    prove_safety_invariants,
)
from rulebreak_engine.url_compiler import compile_and_audit_markdown


def run_preset_audit(preset_id: str, *, include_patch: bool = False, seed: int = 20261225) -> dict[str, Any]:
    """Execute the full Z3 SMT loophole audit (and optional v2 UNSAT patch + 10k replay) on a preset."""
    t_total = time.perf_counter()
    preset = get_preset(preset_id)

    t_prov = time.perf_counter()
    prov_v1 = verify_clauses_verbatim(preset.v1_text, preset.v1_clauses, fail_loud=True)
    prov_ms = max(0.05, round((time.perf_counter() - t_prov) * 1000.0, 2))

    # Prove v1 violates safety invariants and synthesize exact Z3 Optimize counterexamples
    t_exp = time.perf_counter()
    primary = find_worst_exploit(
        exploit_id="EXP_1",
        title=preset.primary_exploit_title,
        severity="CRITICAL",
        code=preset.v1_code,
        schema=preset.schema,
        build_objective_fn=preset.build_primary_exploit,
        economics_fn=preset.economics_fn,
        summary_builder=preset.exploit_summary_fn,
    )
    secondary = find_worst_exploit(
        exploit_id="EXP_2",
        title=preset.secondary_exploit_title,
        severity="HIGH",
        code=preset.v1_code,
        schema=preset.schema,
        build_objective_fn=preset.build_secondary_exploit,
        economics_fn=preset.economics_fn,
        summary_builder=preset.exploit_summary_fn,
    )
    v1_all_safe, v1_inv_ms, v1_invariants = prove_safety_invariants(
        code=preset.v1_code,
        schema=preset.schema,
        build_invariants_fn=preset.build_safety_invariants,
        non_escalate_guard=preset.non_escalate_guard,
    )
    exploit_stage_ms = max(0.05, round((time.perf_counter() - t_exp) * 1000.0, 2))

    exploits = [e.to_dict() for e in (primary, secondary) if e is not None]

    result: dict[str, Any] = {
        "ok": True,
        "engine_version": f"z3-{z3.get_version_string()}",
        "execution_mode": "local_verified_z3",
        "preset_id": preset.preset_id,
        "name": preset.name,
        "category": preset.category,
        "source_url": preset.source_url,
        "tagline": preset.tagline,
        "source_text": preset.v1_text,
        "schema": preset.schema.to_dict(),
        "provenance": prov_v1.to_dict(),
        "v1_code": preset.v1_code,
        "v1_invariants": {
            "all_unsat": v1_all_safe,
            "solve_ms": v1_inv_ms,
            "invariants_passed": sum(1 for p in v1_invariants if p.proved_safe),
            "invariants_total": len(v1_invariants),
            "proofs": [p.to_dict() for p in v1_invariants],
        },
        "exploits": exploits,
        "timings_ms": {
            "provenance_gate_ms": prov_ms,
            "z3_exploit_prover_ms": exploit_stage_ms,
        },
        "drift_scenario": {
            "title": preset.drift_title,
            "description": preset.drift_description,
            "baseline_text": preset.v2_text,
            "candidate_text": preset.drift_v2_text,
        },
    }

    if include_patch:
        patch_data = run_preset_patch(preset_id, seed=seed)
        result["patch"] = patch_data
        result["timings_ms"]["z3_patch_unsat_ms"] = patch_data["patch_verification"]["solve_ms"]
        result["timings_ms"]["replay_10k_ms"] = patch_data["replay_10k"]["elapsed_ms"]

    result["timings_ms"]["total_ms"] = max(0.1, round((time.perf_counter() - t_total) * 1000.0, 2))
    return result


def run_preset_patch(preset_id: str, *, order_count: int = 10_000, seed: int = 20261225) -> dict[str, Any]:
    """Generate v2 patch diff, verify verbatim v2 citations, prove 4/4 invariants UNSAT, and run 10k replay."""
    preset = get_preset(preset_id)
    prov_v2 = verify_clauses_verbatim(preset.v2_text, preset.v2_clauses, fail_loud=True)

    all_unsat, proof_ms, proofs = prove_safety_invariants(
        code=preset.v2_code,
        schema=preset.schema,
        build_invariants_fn=preset.build_safety_invariants,
        non_escalate_guard=preset.non_escalate_guard,
    )

    orders = preset.generate_orders_fn(order_count, seed)
    replay = run_shadow_replay(
        v1_code=preset.v1_code,
        v2_code=preset.v2_code,
        schema=preset.schema,
        orders=orders,
        economics_fn=preset.economics_fn,
        seed=seed,
    )

    diff_lines = list(
        difflib.unified_diff(
            preset.v1_code.splitlines(),
            preset.v2_code.splitlines(),
            fromfile=f"{preset_id}_v1.py",
            tofile=f"{preset_id}_v2_patched.py",
            lineterm="",
        )
    )

    return {
        "ok": True,
        "engine_version": f"z3-{z3.get_version_string()}",
        "preset_id": preset.preset_id,
        "v2_text": preset.v2_text,
        "v2_provenance": prov_v2.to_dict(),
        "v2_code": preset.v2_code,
        "patch_summary": preset.patch_summary,
        "code_diff": "\n".join(diff_lines),
        "patch_verification": {
            "all_unsat": all_unsat,
            "solve_ms": proof_ms,
            "invariants_passed": sum(1 for p in proofs if p.proved_safe),
            "invariants_total": len(proofs),
            "proofs": [p.to_dict() for p in proofs],
        },
        "replay_10k": replay.to_dict(),
    }


def run_preset_drift(preset_id: str, *, direction: str = "regression") -> dict[str, Any]:
    """Run Z3 Policy Drift Watch comparing two policy versions and proving exact flip witnesses."""
    preset = get_preset(preset_id)
    if direction == "remediation":
        base_label = "v1 (Vulnerable Production)"
        cand_label = "v2 (Z3-Patched Guardrails)"
        v1_text, v2_text = preset.v1_text, preset.v2_text
        v1_code, v2_code = preset.v1_code, preset.v2_code
    else:
        base_label = "v2 (Verified Safe Baseline)"
        cand_label = f"v2.1 ({preset.drift_title})"
        v1_text, v2_text = preset.v2_text, preset.drift_v2_text
        v1_code, v2_code = preset.v2_code, preset.drift_v2_code

    diff_result = prove_drift_blast_radius(
        v1_code=v1_code,
        v2_code=v2_code,
        schema=preset.schema,
        build_exploitable_expr=preset.build_exploitable_expr,
        economics_fn=preset.economics_fn,
        non_escalate_guard=preset.non_escalate_guard,
    )

    text_diff = list(
        difflib.unified_diff(
            v1_text.splitlines(),
            v2_text.splitlines(),
            fromfile=base_label,
            tofile=cand_label,
            lineterm="",
        )
    )

    return {
        "ok": True,
        "engine_version": f"z3-{z3.get_version_string()}",
        "preset_id": preset.preset_id,
        "direction": direction,
        "baseline_label": base_label,
        "candidate_label": cand_label,
        "drift_title": preset.drift_title,
        "drift_description": preset.drift_description,
        "policy_text_diff": "\n".join(text_diff),
        "drift_proof": diff_result,
    }


def run_hallucination_test(preset_id: str, mutated_quote: str | None = None) -> dict[str, Any]:
    """Demonstrate loud rejection when a single cited quote is paraphrased or hallucinated."""
    preset = get_preset(preset_id)
    clauses = list(preset.v1_clauses)
    target = clauses[0]
    bad_quote = mutated_quote or (
        target.quote.replace("20%", "25%")
        if "20%" in target.quote
        else f"{target.quote[:32]} [PARAPHRASED BY MODEL]"
    )
    clauses[0] = RuleClause(
        rule_id=target.rule_id,
        title=target.title,
        quote=bad_quote,
        mode=target.mode,
        section=target.section,
    )
    report = verify_clauses_verbatim(preset.v1_text, clauses, fail_loud=False)
    return {
        "ok": True,
        "gate_rejected_as_expected": not report.gate_passed,
        "original_verbatim_quote": target.quote,
        "injected_hallucinated_quote": bad_quote,
        "provenance_report": report.to_dict(),
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="RuleBreak Z3 SMT Engine CLI")
    parser.add_argument(
        "command",
        choices=["list", "audit", "patch", "drift", "audit_markdown", "test_hallucination"],
    )
    parser.add_argument("--preset", default="ecommerce_promo")
    parser.add_argument("--include-patch", action="store_true")
    parser.add_argument("--direction", default="regression", choices=["regression", "remediation"])
    parser.add_argument("--seed", type=int, default=20261225)
    parser.add_argument("--stdin-json", action="store_true")
    args = parser.parse_args(argv)

    payload: dict[str, Any] = {}
    if args.stdin_json:
        raw = sys.stdin.read()
        if raw.strip():
            payload = json.loads(raw)

    try:
        if args.command == "list":
            out = {
                "ok": True,
                "engine_version": f"z3-{z3.get_version_string()}",
                "presets": [
                    {
                        "preset_id": p.preset_id,
                        "name": p.name,
                        "short_label": p.short_label,
                        "category": p.category,
                        "source_url": p.source_url,
                        "tagline": p.tagline,
                        "clause_count": len(p.v1_clauses),
                    }
                    for p in PRESETS.values()
                ],
            }
        elif args.command == "audit":
            preset_id = str(payload.get("preset_id", args.preset))
            inc_patch = bool(payload.get("include_patch", args.include_patch))
            seed = int(payload.get("seed", args.seed))
            out = run_preset_audit(preset_id, include_patch=inc_patch, seed=seed)
        elif args.command == "patch":
            preset_id = str(payload.get("preset_id", args.preset))
            seed = int(payload.get("seed", args.seed))
            order_count = int(payload.get("order_count", 10_000))
            out = run_preset_patch(preset_id, order_count=order_count, seed=seed)
        elif args.command == "drift":
            preset_id = str(payload.get("preset_id", args.preset))
            direction = str(payload.get("direction", args.direction))
            out = run_preset_drift(preset_id, direction=direction)
        elif args.command == "audit_markdown":
            source_text = str(payload.get("source_text", ""))
            source_url = str(payload.get("source_url", "https://custom-url.example"))
            title = str(payload.get("title", "Live URL Policy Audit"))
            seed = int(payload.get("seed", args.seed))
            out = compile_and_audit_markdown(
                source_text=source_text,
                source_url=source_url,
                title=title,
                seed=seed,
            )
            out["ok"] = True
            out["engine_version"] = f"z3-{z3.get_version_string()}"
            out["execution_mode"] = "local_verified_z3"
        elif args.command == "test_hallucination":
            preset_id = str(payload.get("preset_id", args.preset))
            mutated = payload.get("mutated_quote")
            out = run_hallucination_test(preset_id, mutated_quote=mutated)
        else:
            raise ValueError(f"Unsupported command {args.command}")
    except ProvenanceError as exc:
        err_out = {"ok": False, "error_type": "ProvenanceError", "error": str(exc), "failed_clauses": exc.failed_clauses}
        sys.stdout.write(json.dumps(err_out))
        return 1
    except (ValueError, KeyError, RuntimeError) as exc:
        err_out = {"ok": False, "error_type": type(exc).__name__, "error": str(exc)}
        sys.stdout.write(json.dumps(err_out))
        return 1

    sys.stdout.write(json.dumps(out))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
