"""Seeded 10k-order shadow replay determinism and hostile payload tests."""

from __future__ import annotations

import math

import pytest

from rulebreak_engine.presets import PRESETS
from rulebreak_engine.replay import run_shadow_replay
from rulebreak_engine.sandbox import InputValidationError, validate_case_input


@pytest.mark.parametrize("preset_id", list(PRESETS.keys()))
def test_10k_shadow_replay_deterministic_and_zero_post_patch_exposure(preset_id: str) -> None:
    preset = PRESETS[preset_id]
    orders_a = preset.generate_orders_fn(10_000, 20261225)
    orders_b = preset.generate_orders_fn(10_000, 20261225)
    assert orders_a == orders_b

    rep = run_shadow_replay(
        v1_code=preset.v1_code,
        v2_code=preset.v2_code,
        schema=preset.schema,
        orders=orders_a,
        economics_fn=preset.economics_fn,
        seed=20261225,
    )
    assert rep.order_count == 10_000
    assert rep.elapsed_ms > 0.0
    assert rep.v1_total_exposure_usd > 0.0
    assert rep.v2_total_exposure_usd == 0.0
    assert rep.exploited_orders_v1 > 0
    assert rep.exploited_orders_v2 == 0
    assert rep.net_savings_usd == pytest.approx(rep.v1_total_exposure_usd, abs=0.05)


def test_hostile_input_payloads_fail_loudly() -> None:
    preset = PRESETS["ecommerce_promo"]
    valid = {
        "cart_subtotal": 150.0,
        "item_count": 3,
        "promo_welcome20": True,
        "promo_vip50": False,
        "promo_bundle15": False,
        "promo_referral30": False,
        "loyalty_points": 0,
        "fraud_velocity_flag": False,
    }
    assert validate_case_input(valid, preset.schema)["cart_subtotal"] == 150.0

    # NaN rejection
    bad_nan = dict(valid, cart_subtotal=math.nan)
    with pytest.raises(InputValidationError, match="NaN"):
        validate_case_input(bad_nan, preset.schema)

    # Inf rejection
    bad_inf = dict(valid, cart_subtotal=math.inf)
    with pytest.raises(InputValidationError, match="NaN or Inf"):
        validate_case_input(bad_inf, preset.schema)

    # Missing required field
    missing = dict(valid)
    del missing["promo_vip50"]
    with pytest.raises(InputValidationError, match="Missing required field"):
        validate_case_input(missing, preset.schema)

    # Bool masquerading as int
    bool_for_int = dict(valid, item_count=True)
    with pytest.raises(InputValidationError, match="must be int"):
        validate_case_input(bool_for_int, preset.schema)

    # Negative / out-of-bounds subtotal
    neg_sub = dict(valid, cart_subtotal=-50.0)
    with pytest.raises(InputValidationError, match="below lower bound"):
        validate_case_input(neg_sub, preset.schema)

    # Empty order list
    with pytest.raises(ValueError, match="at least one order"):
        run_shadow_replay(
            v1_code=preset.v1_code,
            v2_code=preset.v2_code,
            schema=preset.schema,
            orders=[],
            economics_fn=preset.economics_fn,
        )
