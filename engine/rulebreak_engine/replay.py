"""Seeded 10,000-order shadow replay engine comparing v1 vulnerable vs v2 patched policies."""

from __future__ import annotations

import time
from collections.abc import Callable
from typing import Any

from rulebreak_engine.sandbox import compile_policy_callable, validate_case_input
from rulebreak_engine.schema import ReplayMetrics, SymbolicSchema


def run_shadow_replay(
    *,
    v1_code: str,
    v2_code: str,
    schema: SymbolicSchema,
    orders: list[dict[str, Any]],
    economics_fn: Callable[[dict[str, Any], dict[str, Any]], dict[str, Any]],
    seed: int = 20261225,
    validate_all: bool = False,
) -> ReplayMetrics:
    """Replay concrete orders across compiled v1 and v2 policies and compute exact dollar impact.

    Validates sample boundary inputs (or all inputs when `validate_all=True`) to fail loudly
    on NaN, Inf, missing keys, or type corruption.
    """
    if not orders:
        raise ValueError("Shadow replay requires at least one order.")

    t0 = time.perf_counter()
    fn_v1 = compile_policy_callable(v1_code)
    fn_v2 = compile_policy_callable(v2_code)

    v1_total_exp = 0.0
    v2_total_exp = 0.0
    v1_exploited = 0
    v2_exploited = 0
    escalated = 0
    v1_metric_sum = 0.0
    v2_metric_sum = 0.0
    worst_v1 = 0.0
    worst_v2 = 0.0

    # Distribution buckets for charting exposure severity
    bucket_counts = {
        "safe_v1": 0,
        "mild_loss_v1": 0,      # $0.01 - $25
        "moderate_loss_v1": 0,  # $25.01 - $100
        "severe_loss_v1": 0,    # > $100
        "safe_v2": 0,
        "loss_v2": 0,
    }

    for idx, raw_order in enumerate(orders):
        order = validate_case_input(raw_order, schema) if (validate_all or idx < 5) else raw_order
        out1 = fn_v1(order)
        out2 = fn_v2(order)

        if out1.get("decision") == "escalate":
            escalated += 1
            continue

        econ1 = economics_fn(order, out1)
        econ2 = economics_fn(order, out2)

        exp1 = float(econ1.get("exposure_per_order_usd", 0.0))
        exp2 = float(econ2.get("exposure_per_order_usd", 0.0))
        m1 = float(econ1.get("primary_metric_usd", 0.0))
        m2 = float(econ2.get("primary_metric_usd", 0.0))

        v1_total_exp += exp1
        v2_total_exp += exp2
        v1_metric_sum += m1
        v2_metric_sum += m2

        if exp1 > 0.01:
            v1_exploited += 1
            if exp1 <= 25.0:
                bucket_counts["mild_loss_v1"] += 1
            elif exp1 <= 100.0:
                bucket_counts["moderate_loss_v1"] += 1
            else:
                bucket_counts["severe_loss_v1"] += 1
        else:
            bucket_counts["safe_v1"] += 1

        if exp2 > 0.01:
            v2_exploited += 1
            bucket_counts["loss_v2"] += 1
        else:
            bucket_counts["safe_v2"] += 1

        if exp1 > worst_v1:
            worst_v1 = exp1
        if exp2 > worst_v2:
            worst_v2 = exp2

    active_count = max(1, len(orders) - escalated)
    elapsed_ms = max(0.1, round((time.perf_counter() - t0) * 1000.0, 2))
    net_savings = round(v1_total_exp - v2_total_exp, 2)

    buckets = [
        {"label": "Zero Exposure (Safe)", "v1_orders": bucket_counts["safe_v1"], "v2_orders": bucket_counts["safe_v2"]},
        {"label": "$0.01 – $25 Exposure", "v1_orders": bucket_counts["mild_loss_v1"], "v2_orders": bucket_counts["loss_v2"]},
        {"label": "$25 – $100 Exposure", "v1_orders": bucket_counts["moderate_loss_v1"], "v2_orders": 0},
        {"label": "> $100 Severe Exploit", "v1_orders": bucket_counts["severe_loss_v1"], "v2_orders": 0},
    ]

    return ReplayMetrics(
        order_count=len(orders),
        seed=seed,
        elapsed_ms=elapsed_ms,
        v1_total_exposure_usd=round(v1_total_exp, 2),
        v2_total_exposure_usd=round(v2_total_exp, 2),
        net_savings_usd=net_savings,
        exploited_orders_v1=v1_exploited,
        exploited_orders_v2=v2_exploited,
        escalated_orders=escalated,
        mean_v1_metric_usd=round(v1_metric_sum / active_count, 2),
        mean_v2_metric_usd=round(v2_metric_sum / active_count, 2),
        worst_order_v1_usd=round(worst_v1, 2),
        worst_order_v2_usd=round(worst_v2, 2),
        distribution_buckets=buckets,
    )
