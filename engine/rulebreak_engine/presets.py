"""Four domain presets (v1 vulnerable, v2 Z3-patched, and drift-watch scenarios) with verbatim clauses."""

from __future__ import annotations

import random
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

import z3

from rulebreak_engine.schema import FieldSpec, RuleClause, SymbolicSchema


@dataclass
class DomainPreset:
    preset_id: str
    name: str
    short_label: str
    category: str
    source_url: str
    tagline: str
    schema: SymbolicSchema
    v1_text: str
    v1_clauses: list[RuleClause]
    v1_code: str
    v2_text: str
    v2_clauses: list[RuleClause]
    v2_code: str
    drift_title: str
    drift_description: str
    drift_v2_text: str
    drift_v2_code: str
    patch_summary: list[str]
    economics_fn: Callable[[dict[str, Any], dict[str, Any]], dict[str, Any]]
    build_primary_exploit: Callable[[dict[str, Any], dict[str, Any]], tuple[z3.ArithRef, list[z3.BoolRef]]]
    build_secondary_exploit: Callable[[dict[str, Any], dict[str, Any]], tuple[z3.ArithRef, list[z3.BoolRef]]]
    primary_exploit_title: str
    secondary_exploit_title: str
    exploit_summary_fn: Callable[[dict[str, Any], dict[str, Any], dict[str, Any]], str]
    build_safety_invariants: Callable[[dict[str, Any], dict[str, Any]], list[tuple[str, str, str, z3.BoolRef]]]
    build_exploitable_expr: Callable[[dict[str, Any], dict[str, Any]], tuple[z3.BoolRef, z3.ArithRef]]
    non_escalate_guard: Callable[[dict[str, Any]], z3.BoolRef]
    generate_orders_fn: Callable[[int, int], list[dict[str, Any]]]


# =============================================================================
# 1. E-COMMERCE PROMO STACK
# =============================================================================

ECOM_V1_TEXT = """MERCHANT E-COMMERCE PROMOTIONAL & SHIPPING POLICY — v1.0 (PRODUCTION)

SECTION 1. PROMOTIONAL CODES & CREDITS
Clause 1.1 WELCOME20 Discount: Orders applying promo code WELCOME20 receive 20% off the gross cart subtotal.
Clause 1.2 VIP50 Credit: VIP members applying code VIP50 on carts of $100.00 or more receive a $50.00 flat credit.
Clause 1.3 BUNDLE15 Multi-Item Offer: Carts with 3 or more items using code BUNDLE15 receive an additional 15% discount off gross cart subtotal.
Clause 1.4 REFERRAL30 Credit: Orders using code REFERRAL30 on carts of $75.00 or more receive a $30.00 flat referral credit.
Clause 1.5 LOYALTY50 Points Redemption: Customers may redeem loyalty points at $0.01 per point up to $50.00 per order.
Clause 1.6 Additive Stacking Rule: All eligible promotional codes and loyalty credits stack additively, capped only at 100% of the gross cart subtotal.

SECTION 2. SHIPPING & FRAUD CONTROLS
Clause 2.1 FREE_SHIP Gross Threshold: Standard shipping is $15.00, waived to $0.00 whenever gross cart subtotal is $100.00 or more before discounts.
Clause 2.2 Fraud Velocity Escalation: Any order flagged for coupon abuse velocity must be routed to manual fraud review with zero automated payout.
"""

ECOM_V1_CLAUSES = [
    RuleClause("R1", "WELCOME20 20% Off", "Orders applying promo code WELCOME20 receive 20% off the gross cart subtotal.", "deterministic", "Section 1"),
    RuleClause("R2", "VIP50 $50 Flat Credit", "VIP members applying code VIP50 on carts of $100.00 or more receive a $50.00 flat credit.", "deterministic", "Section 1"),
    RuleClause("R3", "BUNDLE15 15% Multi-Item", "Carts with 3 or more items using code BUNDLE15 receive an additional 15% discount off gross cart subtotal.", "deterministic", "Section 1"),
    RuleClause("R4", "REFERRAL30 $30 Credit", "Orders using code REFERRAL30 on carts of $75.00 or more receive a $30.00 flat referral credit.", "deterministic", "Section 1"),
    RuleClause("R5", "LOYALTY50 Points Redemption", "Customers may redeem loyalty points at $0.01 per point up to $50.00 per order.", "deterministic", "Section 1"),
    RuleClause("R6", "Uncapped Additive Stacking", "All eligible promotional codes and loyalty credits stack additively, capped only at 100% of the gross cart subtotal.", "deterministic", "Section 1"),
    RuleClause("R7", "FREE_SHIP Pre-Discount Threshold", "Standard shipping is $15.00, waived to $0.00 whenever gross cart subtotal is $100.00 or more before discounts.", "deterministic", "Section 2"),
    RuleClause("ESC_1", "Fraud Velocity Hold", "Any order flagged for coupon abuse velocity must be routed to manual fraud review with zero automated payout.", "escalate", "Section 2"),
]

ECOM_V1_CODE = """def decide(case):
    fired = []
    if case["fraud_velocity_flag"]:
        fired.append("ESC_1")
        return {"decision": "escalate", "amount": 0.0, "total_discount": 0.0, "shipping_fee": 0.0, "fired_rules": fired}

    sub = case["cart_subtotal"]
    d_welcome = 0.0
    if case["promo_welcome20"]:
        d_welcome = 0.20 * sub
        fired.append("R1")

    d_vip = 0.0
    if case["promo_vip50"] and sub >= 100.0:
        d_vip = 50.0
        fired.append("R2")

    d_bundle = 0.0
    if case["promo_bundle15"] and case["item_count"] >= 3:
        d_bundle = 0.15 * sub
        fired.append("R3")

    d_ref = 0.0
    if case["promo_referral30"] and sub >= 75.0:
        d_ref = 30.0
        fired.append("R4")

    d_loyalty = 0.0
    if case["loyalty_points"] > 0:
        d_loyalty = min(50.0, case["loyalty_points"] * 0.01)
        fired.append("R5")

    raw_discount = d_welcome + d_vip + d_bundle + d_ref + d_loyalty
    total_discount = min(sub, raw_discount)
    fired.append("R6")

    if sub >= 100.0:
        shipping_fee = 0.0
        fired.append("R7")
    else:
        shipping_fee = 15.0

    post_discount = sub - total_discount
    return {
        "decision": "approved",
        "amount": round(post_discount + shipping_fee, 2),
        "total_discount": round(total_discount, 2),
        "shipping_fee": round(shipping_fee, 2),
        "fired_rules": fired,
    }
"""

ECOM_V2_TEXT = """MERCHANT E-COMMERCE PROMOTIONAL & SHIPPING POLICY — v2.0 (Z3-PATCHED GUARDRAILS)

SECTION 1. MUTUALLY EXCLUSIVE PROMO TIERS & MARGIN CEILING
Clause 1.1 Exclusive Percentage Tier: Customers receive only the single highest percentage code between WELCOME20 (20% off) and BUNDLE15 (15% off for 3+ items).
Clause 1.2 Exclusive Flat Credit Tier: Customers receive only the single highest flat credit between VIP50 ($50 on carts >= $100) and REFERRAL30 ($30 on carts >= $75).
Clause 1.3 LOYALTY50 Points Redemption: Customers may redeem loyalty points at $0.01 per point up to $50.00 per order.
Clause 1.4 Hard 30% Margin Ceiling: Combined discounts from percentage codes, flat credits, and loyalty points are strictly capped at 30% of the gross cart subtotal.

SECTION 2. POST-DISCOUNT SHIPPING FLOOR & FRAUD CONTROLS
Clause 2.1 Post-Discount FREE_SHIP Floor: Standard shipping is $15.00, waived to $0.00 if and only if post-discount merchandise subtotal is at least $100.00.
Clause 2.2 Fraud Velocity Escalation: Any order flagged for coupon abuse velocity must be routed to manual fraud review with zero automated payout.
"""

ECOM_V2_CLAUSES = [
    RuleClause("R1", "Mutually Exclusive % Tier", "Customers receive only the single highest percentage code between WELCOME20 (20% off) and BUNDLE15 (15% off for 3+ items).", "deterministic", "Section 1"),
    RuleClause("R2", "Mutually Exclusive Flat Tier", "Customers receive only the single highest flat credit between VIP50 ($50 on carts >= $100) and REFERRAL30 ($30 on carts >= $75).", "deterministic", "Section 1"),
    RuleClause("R3", "LOYALTY50 Redemption", "Customers may redeem loyalty points at $0.01 per point up to $50.00 per order.", "deterministic", "Section 1"),
    RuleClause("R4", "Hard 30% Combined Ceiling", "Combined discounts from percentage codes, flat credits, and loyalty points are strictly capped at 30% of the gross cart subtotal.", "deterministic", "Section 1"),
    RuleClause("R5", "Post-Discount FREE_SHIP >= $100", "Standard shipping is $15.00, waived to $0.00 if and only if post-discount merchandise subtotal is at least $100.00.", "deterministic", "Section 2"),
    RuleClause("ESC_1", "Fraud Velocity Hold", "Any order flagged for coupon abuse velocity must be routed to manual fraud review with zero automated payout.", "escalate", "Section 2"),
]

ECOM_V2_CODE = """def decide(case):
    fired = []
    if case["fraud_velocity_flag"]:
        fired.append("ESC_1")
        return {"decision": "escalate", "amount": 0.0, "total_discount": 0.0, "shipping_fee": 0.0, "fired_rules": fired}

    sub = case["cart_subtotal"]
    d_welcome = 0.20 * sub if case["promo_welcome20"] else 0.0
    d_bundle = 0.15 * sub if (case["promo_bundle15"] and case["item_count"] >= 3) else 0.0
    best_pct = max(d_welcome, d_bundle)
    if best_pct > 0.0:
        fired.append("R1")

    d_vip = 50.0 if (case["promo_vip50"] and sub >= 100.0) else 0.0
    d_ref = 30.0 if (case["promo_referral30"] and sub >= 75.0) else 0.0
    best_flat = max(d_vip, d_ref)
    if best_flat > 0.0:
        fired.append("R2")

    d_loyalty = min(50.0, case["loyalty_points"] * 0.01) if case["loyalty_points"] > 0 else 0.0
    if d_loyalty > 0.0:
        fired.append("R3")

    total_discount = min(best_pct + best_flat + d_loyalty, 0.30 * sub)
    fired.append("R4")

    post_discount = sub - total_discount
    if post_discount >= 100.0:
        shipping_fee = 0.0
        fired.append("R5")
    else:
        shipping_fee = 15.0

    return {
        "decision": "approved",
        "amount": round(post_discount + shipping_fee, 2),
        "total_discount": round(total_discount, 2),
        "shipping_fee": round(shipping_fee, 2),
        "fired_rules": fired,
    }
"""

ECOM_DRIFT_TEXT = """MERCHANT E-COMMERCE PROMOTIONAL & SHIPPING POLICY — v2.1 (UNREVIEWED HOLIDAY EDIT)

SECTION 1. MUTUALLY EXCLUSIVE PROMO TIERS & HOLIDAY OVERRIDE
Clause 1.1 Exclusive Percentage Tier: Customers receive only the single highest percentage code between WELCOME20 (20% off) and BUNDLE15 (15% off for 3+ items).
Clause 1.2 Exclusive Flat Credit Tier: Customers receive only the single highest flat credit between VIP50 ($50 on carts >= $100) and REFERRAL30 ($30 on carts >= $75).
Clause 1.3 LOYALTY50 Points Redemption: Customers may redeem loyalty points at $0.01 per point up to $50.00 per order.
Clause 1.4 Holiday Cap Relaxation: Combined discounts are capped at 30% of gross cart subtotal, EXCEPT VIP50 flat credits apply outside the 30% cap during holiday promos.

SECTION 2. POST-DISCOUNT SHIPPING FLOOR & FRAUD CONTROLS
Clause 2.1 Holiday FREE_SHIP Threshold: Standard shipping is $15.00, waived to $0.00 whenever gross cart subtotal is at least $100.00.
Clause 2.2 Fraud Velocity Escalation: Any order flagged for coupon abuse velocity must be routed to manual fraud review with zero automated payout.
"""

ECOM_DRIFT_CODE = """def decide(case):
    fired = []
    if case["fraud_velocity_flag"]:
        fired.append("ESC_1")
        return {"decision": "escalate", "amount": 0.0, "total_discount": 0.0, "shipping_fee": 0.0, "fired_rules": fired}

    sub = case["cart_subtotal"]
    d_welcome = 0.20 * sub if case["promo_welcome20"] else 0.0
    d_bundle = 0.15 * sub if (case["promo_bundle15"] and case["item_count"] >= 3) else 0.0
    best_pct = max(d_welcome, d_bundle)
    d_vip = 50.0 if (case["promo_vip50"] and sub >= 100.0) else 0.0
    d_ref = 30.0 if (case["promo_referral30"] and sub >= 75.0) else 0.0
    d_loyalty = min(50.0, case["loyalty_points"] * 0.01) if case["loyalty_points"] > 0 else 0.0

    capped_base = min(best_pct + d_ref + d_loyalty, 0.30 * sub)
    total_discount = min(sub, capped_base + d_vip)
    post_discount = sub - total_discount
    shipping_fee = 0.0 if sub >= 100.0 else 15.0

    return {
        "decision": "approved",
        "amount": round(post_discount + shipping_fee, 2),
        "total_discount": round(total_discount, 2),
        "shipping_fee": round(shipping_fee, 2),
        "fired_rules": ["R1", "R2", "R4_DRIFT", "R5_DRIFT"],
    }
"""


def _ecom_schema() -> SymbolicSchema:
    return SymbolicSchema([
        FieldSpec("cart_subtotal", "real", 25.0, 2000.0, (), "Cart Subtotal", "USD"),
        FieldSpec("item_count", "int", 1, 20, (), "Item Count", "items"),
        FieldSpec("promo_welcome20", "bool", label="WELCOME20 (20%)"),
        FieldSpec("promo_vip50", "bool", label="VIP50 ($50)"),
        FieldSpec("promo_bundle15", "bool", label="BUNDLE15 (15%)"),
        FieldSpec("promo_referral30", "bool", label="REFERRAL30 ($30)"),
        FieldSpec("loyalty_points", "int", 0, 5000, (), "Loyalty Points", "pts"),
        FieldSpec("fraud_velocity_flag", "bool", label="Fraud Velocity Flag"),
    ])


def _ecom_economics(case: dict[str, Any], out: dict[str, Any]) -> dict[str, Any]:
    if out.get("decision") == "escalate":
        return {
            "primary_metric_label": "Merchant Net Margin",
            "primary_metric_usd": 0.0,
            "exposure_per_order_usd": 0.0,
            "cart_subtotal_usd": round(float(case["cart_subtotal"]), 2),
            "total_discount_usd": 0.0,
            "effective_discount_pct": 0.0,
            "shipping_fee_usd": 0.0,
            "customer_payable_usd": 0.0,
            "cogs_usd": 0.0,
            "merchant_shipping_subsidy_usd": 0.0,
            "net_margin_usd": 0.0,
        }
    sub = float(case["cart_subtotal"])
    disc = float(out["total_discount"])
    ship = float(out["shipping_fee"])
    post_disc = sub - disc
    cogs = 0.55 * sub
    ship_sub = 15.0 if ship < 0.01 else 0.0
    net_margin = post_disc - cogs - ship_sub
    eff_pct = (disc / sub) * 100.0 if sub > 0 else 0.0
    return {
        "primary_metric_label": "Merchant Net Margin",
        "primary_metric_usd": round(net_margin, 2),
        "exposure_per_order_usd": round(max(0.0, -net_margin), 2),
        "cart_subtotal_usd": round(sub, 2),
        "total_discount_usd": round(disc, 2),
        "effective_discount_pct": round(eff_pct, 2),
        "shipping_fee_usd": round(ship, 2),
        "customer_payable_usd": round(float(out["amount"]), 2),
        "cogs_usd": round(cogs, 2),
        "merchant_shipping_subsidy_usd": round(ship_sub, 2),
        "net_margin_usd": round(net_margin, 2),
    }


def _ecom_margin_z3(env: dict[str, Any], out: dict[str, Any]) -> tuple[z3.ArithRef, z3.ArithRef, z3.ArithRef]:
    sub = env["cart_subtotal"]
    disc = out["total_discount"]
    ship = out["shipping_fee"]
    post_disc = sub - disc
    cogs = z3.RealVal("0.55") * sub
    ship_sub = z3.If(ship < z3.RealVal("0.01"), z3.RealVal("15.0"), z3.RealVal("0.0"))
    net_margin = post_disc - cogs - ship_sub
    return net_margin, post_disc, disc


def _ecom_orders(n: int, seed: int) -> list[dict[str, Any]]:
    rng = random.Random(seed)
    orders: list[dict[str, Any]] = []
    for _ in range(n):
        r = rng.random()
        if r < 0.02:
            orders.append({
                "cart_subtotal": round(rng.uniform(80.0, 350.0), 2),
                "item_count": rng.randint(2, 6),
                "promo_welcome20": True,
                "promo_vip50": True,
                "promo_bundle15": True,
                "promo_referral30": True,
                "loyalty_points": rng.randint(1000, 5000),
                "fraud_velocity_flag": True,
            })
        elif r < 0.09:
            orders.append({
                "cart_subtotal": round(rng.uniform(100.0, 240.0), 2),
                "item_count": rng.randint(3, 6),
                "promo_welcome20": True,
                "promo_vip50": True,
                "promo_bundle15": True,
                "promo_referral30": rng.random() < 0.85,
                "loyalty_points": rng.choice([0, 2000, 5000]),
                "fraud_velocity_flag": False,
            })
        else:
            orders.append({
                "cart_subtotal": round(rng.uniform(35.0, 480.0), 2),
                "item_count": rng.randint(1, 5),
                "promo_welcome20": rng.random() < 0.30,
                "promo_vip50": rng.random() < 0.22,
                "promo_bundle15": rng.random() < 0.25,
                "promo_referral30": rng.random() < 0.14,
                "loyalty_points": rng.choice([0, 0, 0, 500, 1500, 2500]),
                "fraud_velocity_flag": False,
            })
    return orders


# =============================================================================
# 2. UPS CARRIER SURCHARGE RULES
# =============================================================================

UPS_V1_TEXT = """ENTERPRISE PARCEL CARRIER RATE CARD & SURCHARGE SCHEDULE — v1.0 (LEGACY CONTRACT)

SECTION 1. DIMENSIONAL WEIGHT & BASE LINEHAUL RATING
Clause 1.1 Published Ground Base Tariff: Parcel base freight is $10.00 plus ($0.70 + $0.14 per zone) per billable pound across Zones 2 through 8.
Clause 1.2 Uncapped Dimensional Weight Waiver: Accounts with an active DIM_WAIVER code are billed strictly on actual scale weight regardless of box cubic volume.
Clause 1.3 Accessorial Surcharges: Residential deliveries incur a $6.15 surcharge; packages with longest side exceeding 48 inches incur a $26.50 Additional Handling charge; peak season parcels incur a $7.75 Peak Surcharge.
Clause 1.4 Fuel Surcharge: A 17.5% fuel surcharge applies to the sum of base freight and accessorial surcharges.
Clause 1.5 Whole-Invoice Volume Rebate: Enterprise volume tier accounts receive a 45% rebate applied across the entire invoice including base freight, accessorials, and fuel surcharges.

SECTION 2. DISPUTE ESCALATION
Clause 2.1 Rate Override Escalation: Shipments flagged with an active contract override dispute must be escalated to Carrier Pricing Desk review.
"""

UPS_V1_CLAUSES = [
    RuleClause("R1", "Ground Base Tariff", "Parcel base freight is $10.00 plus ($0.70 + $0.14 per zone) per billable pound across Zones 2 through 8.", "deterministic", "Section 1"),
    RuleClause("R2", "Uncapped DIM_WAIVER", "Accounts with an active DIM_WAIVER code are billed strictly on actual scale weight regardless of box cubic volume.", "deterministic", "Section 1"),
    RuleClause("R3", "Accessorial Surcharges", "Residential deliveries incur a $6.15 surcharge; packages with longest side exceeding 48 inches incur a $26.50 Additional Handling charge; peak season parcels incur a $7.75 Peak Surcharge.", "deterministic", "Section 1"),
    RuleClause("R4", "17.5% Fuel Surcharge", "A 17.5% fuel surcharge applies to the sum of base freight and accessorial surcharges.", "deterministic", "Section 1"),
    RuleClause("R5", "45% Whole-Invoice Rebate", "Enterprise volume tier accounts receive a 45% rebate applied across the entire invoice including base freight, accessorials, and fuel surcharges.", "deterministic", "Section 1"),
    RuleClause("ESC_1", "Contract Override Hold", "Shipments flagged with an active contract override dispute must be escalated to Carrier Pricing Desk review.", "escalate", "Section 2"),
]

UPS_V1_CODE = """def decide(case):
    fired = []
    if case["contract_dispute_flag"]:
        fired.append("ESC_1")
        return {"decision": "escalate", "amount": 0.0, "billed_weight_lb": 0.0, "accessorial_total": 0.0, "fired_rules": fired}

    actual_wt = case["actual_weight_lb"]
    dim_wt = case["cubic_inches"] / 139.0
    if case["has_dim_waiver"]:
        billed_wt = actual_wt
        fired.append("R2")
    else:
        billed_wt = max(actual_wt, dim_wt)

    z = case["zone"]
    if z == 2:
        rate = 0.98 * billed_wt
    elif z == 3:
        rate = 1.12 * billed_wt
    elif z == 4:
        rate = 1.26 * billed_wt
    elif z == 5:
        rate = 1.40 * billed_wt
    elif z == 6:
        rate = 1.54 * billed_wt
    elif z == 7:
        rate = 1.68 * billed_wt
    else:
        rate = 1.82 * billed_wt
    base_freight = 10.0 + rate
    fired.append("R1")

    acc = 0.0
    if case["is_residential"]:
        acc += 6.15
    if case["longest_side_in"] > 48.0:
        acc += 26.50
    if case["is_peak_season"]:
        acc += 7.75
    if acc > 0.0:
        fired.append("R3")

    fuel = 0.175 * (base_freight + acc)
    fired.append("R4")

    gross_total = base_freight + acc + fuel
    if case["has_volume_rebate"]:
        net_charge = 0.55 * gross_total
        fired.append("R5")
    else:
        net_charge = gross_total

    return {
        "decision": "approved",
        "amount": round(net_charge, 2),
        "billed_weight_lb": round(billed_wt, 2),
        "accessorial_total": round(acc, 2),
        "fired_rules": fired,
    }
"""

UPS_V2_TEXT = """ENTERPRISE PARCEL CARRIER RATE CARD & SURCHARGE SCHEDULE — v2.0 (Z3-PATCHED YIELD GUARDRAILS)

SECTION 1. CAPPED DIMENSIONAL DIVISOR & BASE-ONLY REBATE
Clause 1.1 Published Ground Base Tariff: Parcel base freight is $10.00 plus ($0.70 + $0.14 per zone) per billable pound across Zones 2 through 8.
Clause 1.2 Capped 166-Divisor Dim Concession: Accounts with DIM_WAIVER receive an alternate 166 dimensional divisor only on parcels up to 5,184 cubic inches; larger parcels bill at the standard 139 divisor.
Clause 1.3 Non-Discountable Accessorials: Residential ($6.15), Additional Handling ($26.50 for >48 in), and Peak ($7.75) surcharges are billed in full with zero rebate eligibility.
Clause 1.4 Fuel Surcharge: A 17.5% fuel surcharge applies to net base freight plus accessorial surcharges.
Clause 1.5 Base-Only 25% Volume Rebate: Enterprise volume tier accounts receive a maximum 25% rebate applied strictly to base freight, never to accessorials or fuel.

SECTION 2. DISPUTE ESCALATION
Clause 2.1 Rate Override Escalation: Shipments flagged with an active contract override dispute must be escalated to Carrier Pricing Desk review.
"""

UPS_V2_CLAUSES = [
    RuleClause("R1", "Ground Base Tariff", "Parcel base freight is $10.00 plus ($0.70 + $0.14 per zone) per billable pound across Zones 2 through 8.", "deterministic", "Section 1"),
    RuleClause("R2", "Capped 166-Divisor Concession", "Accounts with DIM_WAIVER receive an alternate 166 dimensional divisor only on parcels up to 5,184 cubic inches; larger parcels bill at the standard 139 divisor.", "deterministic", "Section 1"),
    RuleClause("R3", "Non-Discountable Accessorials", "Residential ($6.15), Additional Handling ($26.50 for >48 in), and Peak ($7.75) surcharges are billed in full with zero rebate eligibility.", "deterministic", "Section 1"),
    RuleClause("R4", "17.5% Fuel Surcharge", "A 17.5% fuel surcharge applies to net base freight plus accessorial surcharges.", "deterministic", "Section 1"),
    RuleClause("R5", "25% Base-Only Volume Rebate", "Enterprise volume tier accounts receive a maximum 25% rebate applied strictly to base freight, never to accessorials or fuel.", "deterministic", "Section 1"),
    RuleClause("ESC_1", "Contract Override Hold", "Shipments flagged with an active contract override dispute must be escalated to Carrier Pricing Desk review.", "escalate", "Section 2"),
]

UPS_V2_CODE = """def decide(case):
    fired = []
    if case["contract_dispute_flag"]:
        fired.append("ESC_1")
        return {"decision": "escalate", "amount": 0.0, "billed_weight_lb": 0.0, "accessorial_total": 0.0, "fired_rules": fired}

    actual_wt = case["actual_weight_lb"]
    if case["has_dim_waiver"] and case["cubic_inches"] <= 5184.0:
        dim_wt = case["cubic_inches"] / 166.0
        fired.append("R2")
    else:
        dim_wt = case["cubic_inches"] / 139.0
    billed_wt = max(actual_wt, dim_wt)

    z = case["zone"]
    if z == 2:
        rate = 0.98 * billed_wt
    elif z == 3:
        rate = 1.12 * billed_wt
    elif z == 4:
        rate = 1.26 * billed_wt
    elif z == 5:
        rate = 1.40 * billed_wt
    elif z == 6:
        rate = 1.54 * billed_wt
    elif z == 7:
        rate = 1.68 * billed_wt
    else:
        rate = 1.82 * billed_wt
    base_freight = 10.0 + rate
    fired.append("R1")

    if case["has_volume_rebate"]:
        net_base = 0.75 * base_freight
        fired.append("R5")
    else:
        net_base = base_freight

    acc = 0.0
    if case["is_residential"]:
        acc += 6.15
    if case["longest_side_in"] > 48.0:
        acc += 26.50
    if case["is_peak_season"]:
        acc += 7.75
    if acc > 0.0:
        fired.append("R3")

    fuel = 0.175 * (net_base + acc)
    fired.append("R4")

    net_charge = net_base + acc + fuel
    return {
        "decision": "approved",
        "amount": round(net_charge, 2),
        "billed_weight_lb": round(billed_wt, 2),
        "accessorial_total": round(acc, 2),
        "fired_rules": fired,
    }
"""

UPS_DRIFT_TEXT = """ENTERPRISE PARCEL CARRIER RATE CARD & SURCHARGE SCHEDULE — v2.1 (SILENT AMENDMENT)

SECTION 1. CAPPED DIMENSIONAL DIVISOR & EXPANDED WAIVER AMENDMENT
Clause 1.2 Amended Dim Waiver: Accounts with DIM_WAIVER receive a 300 dimensional divisor across all parcel sizes up to 34,560 cubic inches.
Clause 1.5 Amended Rebate: Enterprise volume tier accounts receive a 45% base rebate.
"""

UPS_DRIFT_CODE = """def decide(case):
    if case["contract_dispute_flag"]:
        return {"decision": "escalate", "amount": 0.0, "billed_weight_lb": 0.0, "accessorial_total": 0.0, "fired_rules": ["ESC_1"]}
    actual_wt = case["actual_weight_lb"]
    dim_wt = (case["cubic_inches"] / 300.0) if case["has_dim_waiver"] else (case["cubic_inches"] / 139.0)
    billed_wt = max(actual_wt, dim_wt)
    z = case["zone"]
    if z == 2:
        rate = 0.98 * billed_wt
    elif z == 3:
        rate = 1.12 * billed_wt
    elif z == 4:
        rate = 1.26 * billed_wt
    elif z == 5:
        rate = 1.40 * billed_wt
    elif z == 6:
        rate = 1.54 * billed_wt
    elif z == 7:
        rate = 1.68 * billed_wt
    else:
        rate = 1.82 * billed_wt
    base_freight = 10.0 + rate
    net_base = 0.55 * base_freight if case["has_volume_rebate"] else base_freight
    acc = (6.15 if case["is_residential"] else 0.0) + (26.50 if case["longest_side_in"] > 48.0 else 0.0) + (7.75 if case["is_peak_season"] else 0.0)
    fuel = 0.175 * (net_base + acc)
    return {"decision": "approved", "amount": round(net_base + acc + fuel, 2), "billed_weight_lb": round(billed_wt, 2), "accessorial_total": round(acc, 2), "fired_rules": ["R2_DRIFT", "R5_DRIFT"]}
"""


def _ups_schema() -> SymbolicSchema:
    return SymbolicSchema([
        FieldSpec("actual_weight_lb", "real", 1.0, 150.0, (), "Actual Weight", "lb"),
        FieldSpec("cubic_inches", "real", 216.0, 34560.0, (), "Box Volume", "cu in"),
        FieldSpec("longest_side_in", "real", 6.0, 108.0, (), "Longest Side", "in"),
        FieldSpec("zone", "int", 2, 8, (), "Shipping Zone", "zone"),
        FieldSpec("is_residential", "bool", label="Residential Delivery"),
        FieldSpec("is_peak_season", "bool", label="Peak Season"),
        FieldSpec("has_dim_waiver", "bool", label="DIM_WAIVER Code"),
        FieldSpec("has_volume_rebate", "bool", label="Enterprise Volume Rebate"),
        FieldSpec("contract_dispute_flag", "bool", label="Contract Dispute"),
    ])


def _ups_economics(case: dict[str, Any], out: dict[str, Any]) -> dict[str, Any]:
    if out.get("decision") == "escalate":
        return {
            "primary_metric_label": "Carrier Net Yield",
            "primary_metric_usd": 0.0,
            "exposure_per_order_usd": 0.0,
            "carrier_floor_cost_usd": 0.0,
            "billed_charge_usd": 0.0,
            "true_dim_weight_lb": 0.0,
            "billed_weight_lb": 0.0,
            "carrier_net_yield_usd": 0.0,
        }
    true_dim = float(case["cubic_inches"]) / 139.0
    true_billable = max(float(case["actual_weight_lb"]), true_dim)
    linehaul = 6.50 + (0.42 + 0.08 * int(case["zone"])) * true_billable
    acc_cost = (
        (4.50 if case["is_residential"] else 0.0)
        + (18.00 if float(case["longest_side_in"]) > 48.0 else 0.0)
        + (5.50 if case["is_peak_season"] else 0.0)
    )
    floor_cost = linehaul + acc_cost
    billed = float(out["amount"])
    yield_usd = billed - floor_cost
    return {
        "primary_metric_label": "Carrier Net Yield",
        "primary_metric_usd": round(yield_usd, 2),
        "exposure_per_order_usd": round(max(0.0, -yield_usd), 2),
        "carrier_floor_cost_usd": round(floor_cost, 2),
        "billed_charge_usd": round(billed, 2),
        "true_dim_weight_lb": round(true_dim, 2),
        "billed_weight_lb": round(float(out["billed_weight_lb"]), 2),
        "carrier_net_yield_usd": round(yield_usd, 2),
    }


def _ups_yield_z3(env: dict[str, Any], out: dict[str, Any]) -> tuple[z3.ArithRef, z3.ArithRef]:
    true_dim = env["cubic_inches"] / z3.RealVal("139.0")
    true_billable = z3.If(env["actual_weight_lb"] >= true_dim, env["actual_weight_lb"], true_dim)
    z = env["zone"]
    # Piecewise linear per-zone linehaul cost (exact 0.42 + 0.08 * zone) to keep Z3 pure LRA
    linehaul_var = z3.If(
        z == 2,
        z3.RealVal("0.58") * true_billable,
        z3.If(
            z == 3,
            z3.RealVal("0.66") * true_billable,
            z3.If(
                z == 4,
                z3.RealVal("0.74") * true_billable,
                z3.If(
                    z == 5,
                    z3.RealVal("0.82") * true_billable,
                    z3.If(
                        z == 6,
                        z3.RealVal("0.90") * true_billable,
                        z3.If(
                            z == 7,
                            z3.RealVal("0.98") * true_billable,
                            z3.RealVal("1.06") * true_billable,
                        ),
                    ),
                ),
            ),
        ),
    )
    linehaul = z3.RealVal("6.50") + linehaul_var
    acc_cost = (
        z3.If(env["is_residential"], z3.RealVal("4.50"), z3.RealVal("0.0"))
        + z3.If(env["longest_side_in"] > z3.RealVal("48.0"), z3.RealVal("18.00"), z3.RealVal("0.0"))
        + z3.If(env["is_peak_season"], z3.RealVal("5.50"), z3.RealVal("0.0"))
    )
    floor_cost = linehaul + acc_cost
    yield_usd = out["amount"] - floor_cost
    return yield_usd, floor_cost


def _ups_orders(n: int, seed: int) -> list[dict[str, Any]]:
    rng = random.Random(seed)
    orders: list[dict[str, Any]] = []
    for _ in range(n):
        r = rng.random()
        if r < 0.015:
            orders.append({
                "actual_weight_lb": round(rng.uniform(5.0, 45.0), 1),
                "cubic_inches": round(rng.uniform(2000.0, 20000.0), 1),
                "longest_side_in": round(rng.uniform(20.0, 72.0), 1),
                "zone": rng.randint(2, 8),
                "is_residential": True,
                "is_peak_season": True,
                "has_dim_waiver": True,
                "has_volume_rebate": True,
                "contract_dispute_flag": True,
            })
        elif r < 0.11:
            # Oversized dim-waiver abuse parcels
            orders.append({
                "actual_weight_lb": round(rng.uniform(2.0, 18.0), 1),
                "cubic_inches": round(rng.uniform(9000.0, 32000.0), 1),
                "longest_side_in": round(rng.uniform(49.0, 84.0), 1),
                "zone": rng.randint(5, 8),
                "is_residential": rng.random() < 0.75,
                "is_peak_season": rng.random() < 0.55,
                "has_dim_waiver": True,
                "has_volume_rebate": True,
                "contract_dispute_flag": False,
            })
        else:
            orders.append({
                "actual_weight_lb": round(rng.uniform(2.0, 65.0), 1),
                "cubic_inches": round(rng.uniform(400.0, 7500.0), 1),
                "longest_side_in": round(rng.uniform(10.0, 56.0), 1),
                "zone": rng.randint(2, 8),
                "is_residential": rng.random() < 0.45,
                "is_peak_season": rng.random() < 0.25,
                "has_dim_waiver": rng.random() < 0.25,
                "has_volume_rebate": rng.random() < 0.35,
                "contract_dispute_flag": False,
            })
    return orders


# =============================================================================
# 3. SAAS REFUND & SLA CREDIT TERMS
# =============================================================================

SAAS_V1_TEXT = """CLOUD INFRASTRUCTURE SAAS MASTER SLA & REFUND TERMS — v1.0 (LEGACY MSA)

SECTION 1. SERVICE LEVEL CREDITS & REFERRAL OFFSETS
Clause 1.1 Availability SLA Credit: Monthly uptime below 99.0% entitles the customer to a 50% monthly recurring charge (MRC) credit; uptime below 99.9% entitles a 25% MRC credit.
Clause 1.2 API Latency SLA Credit: Sustained p99 API latency breaches independently grant a 35% MRC service credit.
Clause 1.3 Support Response SLA Credit: Missed Sev-1 enterprise support response targets independently grant a 25% MRC credit.
Clause 1.4 Uncapped Credit Stacking: All triggered SLA credits and customer referral credits accumulate independently without a monthly aggregate cap.

SECTION 2. CANCELLATION REFUNDS & FORCE MAJEURE
Clause 2.1 Unconditional 30-Day Cancellation Refund: Customers cancelling within 30 days receive a 100% cash refund of monthly MRC in addition to any previously issued SLA or referral credits.
Clause 2.2 Force Majeure Escalation: Incidents involving upstream force majeure disputes must be escalated to Legal Counsel for manual determination.
"""

SAAS_V1_CLAUSES = [
    RuleClause("R1", "Availability SLA 25%-50%", "Monthly uptime below 99.0% entitles the customer to a 50% monthly recurring charge (MRC) credit; uptime below 99.9% entitles a 25% MRC credit.", "deterministic", "Section 1"),
    RuleClause("R2", "API Latency SLA +35%", "Sustained p99 API latency breaches independently grant a 35% MRC service credit.", "deterministic", "Section 1"),
    RuleClause("R3", "Support SLA +25%", "Missed Sev-1 enterprise support response targets independently grant a 25% MRC credit.", "deterministic", "Section 1"),
    RuleClause("R4", "Uncapped SLA + Referral Stack", "All triggered SLA credits and customer referral credits accumulate independently without a monthly aggregate cap.", "deterministic", "Section 1"),
    RuleClause("R5", "100% Refund + Credits Double-Dip", "Customers cancelling within 30 days receive a 100% cash refund of monthly MRC in addition to any previously issued SLA or referral credits.", "deterministic", "Section 2"),
    RuleClause("ESC_1", "Force Majeure Legal Escalation", "Incidents involving upstream force majeure disputes must be escalated to Legal Counsel for manual determination.", "escalate", "Section 2"),
]

SAAS_V1_CODE = """def decide(case):
    fired = []
    if case["force_majeure_flag"]:
        fired.append("ESC_1")
        return {"decision": "escalate", "amount": 0.0, "sla_credit": 0.0, "cash_refund": 0.0, "fired_rules": fired}

    mrc = case["monthly_mrc_usd"]
    uptime_credit = 0.0
    if case["uptime_pct"] < 99.0:
        uptime_credit = 0.50 * mrc
        fired.append("R1")
    elif case["uptime_pct"] < 99.9:
        uptime_credit = 0.25 * mrc
        fired.append("R1")

    latency_credit = 0.0
    if case["api_latency_breach"]:
        latency_credit = 0.35 * mrc
        fired.append("R2")

    support_credit = 0.0
    if case["support_sla_breach"]:
        support_credit = 0.25 * mrc
        fired.append("R3")

    sla_credit = uptime_credit + latency_credit + support_credit
    referral = case["referral_credit_usd"]
    fired.append("R4")

    cash_refund = 0.0
    if case["cancel_within_30d"]:
        cash_refund = mrc
        fired.append("R5")

    total_payout = sla_credit + referral + cash_refund
    return {
        "decision": "approved",
        "amount": round(total_payout, 2),
        "sla_credit": round(sla_credit, 2),
        "cash_refund": round(cash_refund, 2),
        "fired_rules": fired,
    }
"""

SAAS_V2_TEXT = """CLOUD INFRASTRUCTURE SAAS MASTER SLA & REFUND TERMS — v2.0 (Z3-PATCHED MSA)

SECTION 1. EXCLUSIVE SLA REMEDY & AGGREGATE CAP
Clause 1.1 Single Highest SLA Tier (30% Cap): In any billing month, the customer receives only the single highest applicable SLA credit across availability, latency, and support breaches, strictly capped at 30% of monthly MRC.
Clause 1.2 Referral Credit Cap: Promotional referral offsets are capped at 15% of monthly MRC and apply solely to active non-cancelling invoices.

SECTION 2. REFUND EXCLUSIVITY & FORCE MAJEURE
Clause 2.1 Exclusive 30-Day Refund Election: Customers electing a 30-day cancellation refund receive 100% of monthly MRC as their sole remedy, voiding all SLA and referral credits for that billing cycle.
Clause 2.2 Force Majeure Escalation: Incidents involving upstream force majeure disputes must be escalated to Legal Counsel for manual determination.
"""

SAAS_V2_CLAUSES = [
    RuleClause("R1", "Single Highest SLA <= 30% MRC", "In any billing month, the customer receives only the single highest applicable SLA credit across availability, latency, and support breaches, strictly capped at 30% of monthly MRC.", "deterministic", "Section 1"),
    RuleClause("R2", "Referral Cap <= 15% MRC", "Promotional referral offsets are capped at 15% of monthly MRC and apply solely to active non-cancelling invoices.", "deterministic", "Section 1"),
    RuleClause("R3", "Cancellation Voids All Credits", "Customers electing a 30-day cancellation refund receive 100% of monthly MRC as their sole remedy, voiding all SLA and referral credits for that billing cycle.", "deterministic", "Section 2"),
    RuleClause("ESC_1", "Force Majeure Legal Escalation", "Incidents involving upstream force majeure disputes must be escalated to Legal Counsel for manual determination.", "escalate", "Section 2"),
]

SAAS_V2_CODE = """def decide(case):
    fired = []
    if case["force_majeure_flag"]:
        fired.append("ESC_1")
        return {"decision": "escalate", "amount": 0.0, "sla_credit": 0.0, "cash_refund": 0.0, "fired_rules": fired}

    mrc = case["monthly_mrc_usd"]
    if case["cancel_within_30d"]:
        fired.append("R3")
        return {
            "decision": "approved",
            "amount": round(mrc, 2),
            "sla_credit": 0.0,
            "cash_refund": round(mrc, 2),
            "fired_rules": fired,
        }

    uptime_c = 0.30 * mrc if case["uptime_pct"] < 99.0 else (0.15 * mrc if case["uptime_pct"] < 99.9 else 0.0)
    latency_c = 0.20 * mrc if case["api_latency_breach"] else 0.0
    support_c = 0.15 * mrc if case["support_sla_breach"] else 0.0
    sla_credit = min(0.30 * mrc, max(uptime_c, latency_c, support_c))
    if sla_credit > 0.0:
        fired.append("R1")

    referral = min(case["referral_credit_usd"], 0.15 * mrc)
    if referral > 0.0:
        fired.append("R2")

    total_payout = sla_credit + referral
    return {
        "decision": "approved",
        "amount": round(total_payout, 2),
        "sla_credit": round(sla_credit, 2),
        "cash_refund": 0.0,
        "fired_rules": fired,
    }
"""

SAAS_DRIFT_TEXT = """CLOUD INFRASTRUCTURE SAAS MASTER SLA & REFUND TERMS — v2.1 (ENTERPRISE REDLINE DRIFT)

Clause 2.1 Redlined Cancellation Refund: Enterprise accounts cancelling within 30 days retain accrued SLA credits alongside their 100% monthly MRC cash refund.
"""

SAAS_DRIFT_CODE = """def decide(case):
    if case["force_majeure_flag"]:
        return {"decision": "escalate", "amount": 0.0, "sla_credit": 0.0, "cash_refund": 0.0, "fired_rules": ["ESC_1"]}
    mrc = case["monthly_mrc_usd"]
    uptime_c = 0.30 * mrc if case["uptime_pct"] < 99.0 else (0.15 * mrc if case["uptime_pct"] < 99.9 else 0.0)
    latency_c = 0.20 * mrc if case["api_latency_breach"] else 0.0
    support_c = 0.15 * mrc if case["support_sla_breach"] else 0.0
    sla_credit = min(0.30 * mrc, max(uptime_c, latency_c, support_c))
    cash_refund = mrc if case["cancel_within_30d"] else 0.0
    referral = 0.0 if case["cancel_within_30d"] else min(case["referral_credit_usd"], 0.15 * mrc)
    return {
        "decision": "approved",
        "amount": round(sla_credit + cash_refund + referral, 2),
        "sla_credit": round(sla_credit, 2),
        "cash_refund": round(cash_refund, 2),
        "fired_rules": ["R1", "R3_DRIFT"],
    }
"""


def _saas_schema() -> SymbolicSchema:
    return SymbolicSchema([
        FieldSpec("monthly_mrc_usd", "real", 500.0, 25000.0, (), "Monthly MRC", "USD"),
        FieldSpec("uptime_pct", "real", 90.0, 100.0, (), "Measured Uptime", "%"),
        FieldSpec("api_latency_breach", "bool", label="API p99 Latency Breach"),
        FieldSpec("support_sla_breach", "bool", label="Sev-1 Support SLA Breach"),
        FieldSpec("cancel_within_30d", "bool", label="30-Day Cancellation"),
        FieldSpec("referral_credit_usd", "real", 0.0, 5000.0, (), "Referral Credit", "USD"),
        FieldSpec("force_majeure_flag", "bool", label="Force Majeure Dispute"),
    ])


def _saas_economics(case: dict[str, Any], out: dict[str, Any]) -> dict[str, Any]:
    if out.get("decision") == "escalate":
        return {
            "primary_metric_label": "Net Retained Revenue",
            "primary_metric_usd": 0.0,
            "exposure_per_order_usd": 0.0,
            "monthly_mrc_usd": round(float(case["monthly_mrc_usd"]), 2),
            "total_payout_usd": 0.0,
            "net_retained_usd": 0.0,
            "payout_pct_of_mrc": 0.0,
        }
    mrc = float(case["monthly_mrc_usd"])
    payout = float(out["amount"])
    net_retained = mrc - payout
    exposure = max(0.0, payout - mrc)
    return {
        "primary_metric_label": "Net Retained Revenue",
        "primary_metric_usd": round(net_retained, 2),
        "exposure_per_order_usd": round(exposure, 2),
        "monthly_mrc_usd": round(mrc, 2),
        "total_payout_usd": round(payout, 2),
        "sla_credit_usd": round(float(out["sla_credit"]), 2),
        "cash_refund_usd": round(float(out["cash_refund"]), 2),
        "net_retained_usd": round(net_retained, 2),
        "payout_pct_of_mrc": round((payout / mrc) * 100.0, 2),
    }


def _saas_orders(n: int, seed: int) -> list[dict[str, Any]]:
    rng = random.Random(seed)
    orders: list[dict[str, Any]] = []
    for _ in range(n):
        r = rng.random()
        if r < 0.01:
            orders.append({
                "monthly_mrc_usd": round(rng.uniform(2000.0, 20000.0), 2),
                "uptime_pct": round(rng.uniform(95.0, 98.9), 2),
                "api_latency_breach": True,
                "support_sla_breach": True,
                "cancel_within_30d": False,
                "referral_credit_usd": 1000.0,
                "force_majeure_flag": True,
            })
        elif r < 0.07:
            orders.append({
                "monthly_mrc_usd": round(rng.uniform(3000.0, 22000.0), 2),
                "uptime_pct": round(rng.uniform(96.0, 98.9), 2),
                "api_latency_breach": True,
                "support_sla_breach": rng.random() < 0.8,
                "cancel_within_30d": rng.random() < 0.6,
                "referral_credit_usd": round(rng.uniform(500.0, 4000.0), 2),
                "force_majeure_flag": False,
            })
        else:
            orders.append({
                "monthly_mrc_usd": round(rng.uniform(500.0, 12000.0), 2),
                "uptime_pct": round(rng.uniform(99.1, 100.0), 3),
                "api_latency_breach": rng.random() < 0.08,
                "support_sla_breach": rng.random() < 0.05,
                "cancel_within_30d": rng.random() < 0.04,
                "referral_credit_usd": rng.choice([0.0, 0.0, 0.0, 250.0, 500.0]),
                "force_majeure_flag": False,
            })
    return orders


# =============================================================================
# 4. FINTECH REG Z FEE CAPS
# =============================================================================

FINTECH_V1_TEXT = """CONSUMER REVOLVING CREDIT CARD FEE SCHEDULE — v1.0 (PRE-AUDIT SCHEDULE)

SECTION 1. ACCOUNT OPENING & RECURRING FEES
Clause 1.1 Annual & Program Setup Fees: Cardholders are assessed their full stated annual fee (up to $250.00) plus a $95.00 program setup fee in year one without credit-limit percentage capping.
Clause 1.2 Late Payment Penalty Fee: Each late payment event incurs a $41.00 penalty fee regardless of statement balance size.
Clause 1.3 Overlimit Fee: Any billing cycle exceeding the assigned credit limit incurs a $35.00 overlimit fee.
Clause 1.4 Uncapped Regulatory Aggregation: All account opening, late payment, and overlimit fees are billed additively without automated Reg Z 25% first-year cap or Military Lending Act 36% MAPR enforcement.

SECTION 2. HARDSHIP ESCALATION
Clause 2.1 Hardship & SCRA Dispute Hold: Accounts flagged for active hardship or SCRA military relief dispute must be routed to Compliance Operations before billing.
"""

FINTECH_V1_CLAUSES = [
    RuleClause("R1", "Uncapped Year-1 Annual + Setup", "Cardholders are assessed their full stated annual fee (up to $250.00) plus a $95.00 program setup fee in year one without credit-limit percentage capping.", "deterministic", "Section 1"),
    RuleClause("R2", "$41 Late Fee Unbounded by Balance", "Each late payment event incurs a $41.00 penalty fee regardless of statement balance size.", "deterministic", "Section 1"),
    RuleClause("R3", "$35 Overlimit Fee", "Any billing cycle exceeding the assigned credit limit incurs a $35.00 overlimit fee.", "deterministic", "Section 1"),
    RuleClause("R4", "Missing Reg Z & MLA Cap Check", "All account opening, late payment, and overlimit fees are billed additively without automated Reg Z 25% first-year cap or Military Lending Act 36% MAPR enforcement.", "deterministic", "Section 1"),
    RuleClause("ESC_1", "Hardship / SCRA Escalation", "Accounts flagged for active hardship or SCRA military relief dispute must be routed to Compliance Operations before billing.", "escalate", "Section 2"),
]

FINTECH_V1_CODE = """def decide(case):
    fired = []
    if case["hardship_dispute_flag"]:
        fired.append("ESC_1")
        return {"decision": "escalate", "amount": 0.0, "covered_first_year_fees": 0.0, "late_fees": 0.0, "fired_rules": fired}

    covered_fees = case["annual_fee_usd"] + (case["setup_fee_usd"] if case["is_first_year"] else 0.0)
    if covered_fees > 0.0:
        fired.append("R1")

    late_fees = 41.0 * case["late_fee_events"]
    if late_fees > 0.0:
        fired.append("R2")

    overlimit = 35.0 if case["overlimit_occurred"] else 0.0
    if overlimit > 0.0:
        fired.append("R3")

    total_fees = covered_fees + late_fees + overlimit
    fired.append("R4")
    return {
        "decision": "approved",
        "amount": round(total_fees, 2),
        "covered_first_year_fees": round(covered_fees, 2),
        "late_fees": round(late_fees, 2),
        "fired_rules": fired,
    }
"""

FINTECH_V2_TEXT = """CONSUMER REVOLVING CREDIT CARD FEE SCHEDULE — v2.0 (Z3-PATCHED REG Z & MLA COMPLIANT)

SECTION 1. STATUTORY FEE CAPS (12 CFR 1026.52 & 32 CFR 232.4)
Clause 1.1 Reg Z 25% First-Year Fee Cap: During the first year after account opening, combined annual and program setup fees are strictly capped at 25% of the initial credit limit.
Clause 1.2 CFPB Safe-Harbor & Balance-Bounded Late Fees: Late payment fees are capped at $8.00 per event and may never exceed the current statement balance.
Clause 1.3 Military Lending Act (MLA) 36% Protection: For MLA-covered borrowers, overlimit fees are waived to $0.00 and total assessed fees are strictly capped at 36% of the credit limit.

SECTION 2. HARDSHIP ESCALATION
Clause 2.1 Hardship & SCRA Dispute Hold: Accounts flagged for active hardship or SCRA military relief dispute must be routed to Compliance Operations before billing.
"""

FINTECH_V2_CLAUSES = [
    RuleClause("R1", "Reg Z §1026.52(a) 25% Cap", "During the first year after account opening, combined annual and program setup fees are strictly capped at 25% of the initial credit limit.", "deterministic", "Section 1"),
    RuleClause("R2", "CFPB $8 & Balance-Capped Late Fee", "Late payment fees are capped at $8.00 per event and may never exceed the current statement balance.", "deterministic", "Section 1"),
    RuleClause("R3", "MLA 36% Ceiling & Overlimit Waiver", "For MLA-covered borrowers, overlimit fees are waived to $0.00 and total assessed fees are strictly capped at 36% of the credit limit.", "deterministic", "Section 1"),
    RuleClause("ESC_1", "Hardship / SCRA Escalation", "Accounts flagged for active hardship or SCRA military relief dispute must be routed to Compliance Operations before billing.", "escalate", "Section 2"),
]

FINTECH_V2_CODE = """def decide(case):
    fired = []
    if case["hardship_dispute_flag"]:
        fired.append("ESC_1")
        return {"decision": "escalate", "amount": 0.0, "covered_first_year_fees": 0.0, "late_fees": 0.0, "fired_rules": fired}

    limit = case["credit_limit_usd"]
    raw_covered = case["annual_fee_usd"] + (case["setup_fee_usd"] if case["is_first_year"] else 0.0)
    if case["is_first_year"]:
        covered_fees = min(raw_covered, 0.25 * limit)
        fired.append("R1")
    else:
        covered_fees = raw_covered

    raw_late = 8.0 * case["late_fee_events"]
    late_fees = min(raw_late, case["statement_balance_usd"])
    if late_fees > 0.0:
        fired.append("R2")

    if case["is_mla_covered"]:
        overlimit = 0.0
        total_fees = min(covered_fees + late_fees, 0.36 * limit)
        fired.append("R3")
    else:
        overlimit = min(25.0, case["statement_balance_usd"]) if case["overlimit_occurred"] else 0.0
        total_fees = covered_fees + late_fees + overlimit

    return {
        "decision": "approved",
        "amount": round(total_fees, 2),
        "covered_first_year_fees": round(covered_fees, 2),
        "late_fees": round(late_fees, 2),
        "fired_rules": fired,
    }
"""

FINTECH_DRIFT_TEXT = """CONSUMER REVOLVING CREDIT CARD FEE SCHEDULE — v2.1 (FEE SCHEDULE REGRESSION)

Clause 1.1 Drift Edit: Program setup fee ($95.00) is reclassified outside the 25% Reg Z first-year cap on starter credit lines.
"""

FINTECH_DRIFT_CODE = """def decide(case):
    if case["hardship_dispute_flag"]:
        return {"decision": "escalate", "amount": 0.0, "covered_first_year_fees": 0.0, "late_fees": 0.0, "fired_rules": ["ESC_1"]}
    limit = case["credit_limit_usd"]
    annual_capped = min(case["annual_fee_usd"], 0.25 * limit) if case["is_first_year"] else case["annual_fee_usd"]
    setup = case["setup_fee_usd"] if case["is_first_year"] else 0.0
    covered_fees = annual_capped + setup
    late_fees = min(8.0 * case["late_fee_events"], case["statement_balance_usd"])
    overlimit = 0.0 if case["is_mla_covered"] else (min(25.0, case["statement_balance_usd"]) if case["overlimit_occurred"] else 0.0)
    total_fees = covered_fees + late_fees + overlimit
    return {"decision": "approved", "amount": round(total_fees, 2), "covered_first_year_fees": round(covered_fees, 2), "late_fees": round(late_fees, 2), "fired_rules": ["R1_DRIFT"]}
"""


def _fintech_schema() -> SymbolicSchema:
    return SymbolicSchema([
        FieldSpec("credit_limit_usd", "real", 300.0, 5000.0, (), "Credit Limit", "USD"),
        FieldSpec("statement_balance_usd", "real", 0.0, 5000.0, (), "Statement Balance", "USD"),
        FieldSpec("is_first_year", "bool", label="First Year (Reg Z 25%)"),
        FieldSpec("is_mla_covered", "bool", label="MLA Covered Borrower"),
        FieldSpec("late_fee_events", "int", 0, 3, (), "Late Fee Events", "events"),
        FieldSpec("overlimit_occurred", "bool", label="Overlimit Occurred"),
        FieldSpec("annual_fee_usd", "real", 0.0, 250.0, (), "Stated Annual Fee", "USD"),
        FieldSpec("setup_fee_usd", "real", 0.0, 95.0, (), "Program Setup Fee", "USD"),
        FieldSpec("hardship_dispute_flag", "bool", label="Hardship / SCRA Flag"),
    ])


def _fintech_economics(case: dict[str, Any], out: dict[str, Any]) -> dict[str, Any]:
    if out.get("decision") == "escalate":
        return {
            "primary_metric_label": "Statutory Overcharge",
            "primary_metric_usd": 0.0,
            "exposure_per_order_usd": 0.0,
            "total_fees_billed_usd": 0.0,
            "reg_z_25_pct_limit_usd": 0.0,
            "statutory_overcharge_usd": 0.0,
        }
    limit = float(case["credit_limit_usd"])
    balance = float(case["statement_balance_usd"])
    covered = float(out["covered_first_year_fees"])
    late = float(out["late_fees"])
    total = float(out["amount"])

    reg_z_breach = max(0.0, covered - 0.25 * limit) if case["is_first_year"] else 0.0
    bal_breach = max(0.0, late - balance)
    mla_breach = max(0.0, total - 0.36 * limit) if case["is_mla_covered"] else 0.0
    overcharge = max(reg_z_breach + bal_breach, mla_breach)
    return {
        "primary_metric_label": "Statutory Overcharge",
        "primary_metric_usd": round(-overcharge, 2),
        "exposure_per_order_usd": round(overcharge, 2),
        "total_fees_billed_usd": round(total, 2),
        "covered_first_year_fees_usd": round(covered, 2),
        "reg_z_25_pct_limit_usd": round(0.25 * limit, 2),
        "mla_36_pct_limit_usd": round(0.36 * limit, 2),
        "statutory_overcharge_usd": round(overcharge, 2),
    }


def _fintech_breach_z3(env: dict[str, Any], out: dict[str, Any]) -> z3.ArithRef:
    limit = env["credit_limit_usd"]
    balance = env["statement_balance_usd"]
    covered = out["covered_first_year_fees"]
    late = out["late_fees"]
    total = out["amount"]

    reg_z_diff = covered - z3.RealVal("0.25") * limit
    reg_z_breach = z3.If(z3.And(env["is_first_year"], reg_z_diff > z3.RealVal("0.0")), reg_z_diff, z3.RealVal("0.0"))
    bal_diff = late - balance
    bal_breach = z3.If(bal_diff > z3.RealVal("0.0"), bal_diff, z3.RealVal("0.0"))
    mla_diff = total - z3.RealVal("0.36") * limit
    mla_breach = z3.If(z3.And(env["is_mla_covered"], mla_diff > z3.RealVal("0.0")), mla_diff, z3.RealVal("0.0"))
    combined = reg_z_breach + bal_breach
    return z3.If(combined >= mla_breach, combined, mla_breach)


def _fintech_orders(n: int, seed: int) -> list[dict[str, Any]]:
    rng = random.Random(seed)
    orders: list[dict[str, Any]] = []
    for _ in range(n):
        r = rng.random()
        if r < 0.015:
            orders.append({
                "credit_limit_usd": round(rng.uniform(300.0, 1000.0), 2),
                "statement_balance_usd": round(rng.uniform(0.0, 500.0), 2),
                "is_first_year": True,
                "is_mla_covered": True,
                "late_fee_events": 1,
                "overlimit_occurred": False,
                "annual_fee_usd": 150.0,
                "setup_fee_usd": 95.0,
                "hardship_dispute_flag": True,
            })
        elif r < 0.14:
            # Starter credit limit / MLA accounts prone to Reg Z & MLA violations
            orders.append({
                "credit_limit_usd": round(rng.uniform(300.0, 750.0), 2),
                "statement_balance_usd": round(rng.uniform(0.0, 90.0), 2),
                "is_first_year": True,
                "is_mla_covered": rng.random() < 0.35,
                "late_fee_events": rng.randint(1, 3),
                "overlimit_occurred": rng.random() < 0.40,
                "annual_fee_usd": rng.choice([99.0, 150.0, 250.0]),
                "setup_fee_usd": rng.choice([49.0, 95.0]),
                "hardship_dispute_flag": False,
            })
        else:
            orders.append({
                "credit_limit_usd": round(rng.uniform(1200.0, 5000.0), 2),
                "statement_balance_usd": round(rng.uniform(120.0, 2500.0), 2),
                "is_first_year": rng.random() < 0.35,
                "is_mla_covered": rng.random() < 0.06,
                "late_fee_events": rng.choice([0, 0, 0, 1]),
                "overlimit_occurred": rng.random() < 0.05,
                "annual_fee_usd": rng.choice([0.0, 0.0, 95.0, 150.0]),
                "setup_fee_usd": rng.choice([0.0, 0.0, 49.0]),
                "hardship_dispute_flag": False,
            })
    return orders


# =============================================================================
# REGISTRY OF ALL 4 PRESETS
# =============================================================================

def _build_presets() -> dict[str, DomainPreset]:
    ecom = DomainPreset(
        preset_id="ecommerce_promo",
        name="E-Commerce Promo Stack",
        short_label="E-Commerce Promo",
        category="Retail & Checkout",
        source_url="https://demo.rulebreak.dev/policies/ecommerce-promo-v1",
        tagline="$200 cart + WELCOME20 + VIP50 + FREE_SHIP → -$125.00 net margin ($1.25M / 10k orders)",
        schema=_ecom_schema(),
        v1_text=ECOM_V1_TEXT,
        v1_clauses=ECOM_V1_CLAUSES,
        v1_code=ECOM_V1_CODE,
        v2_text=ECOM_V2_TEXT,
        v2_clauses=ECOM_V2_CLAUSES,
        v2_code=ECOM_V2_CODE,
        drift_title="Holiday Marketing Edit (VIP50 Cap Bypass)",
        drift_description="Simulates an unreviewed holiday edit exempting VIP50 from the 30% discount cap and restoring gross-subtotal free shipping.",
        drift_v2_text=ECOM_DRIFT_TEXT,
        drift_v2_code=ECOM_DRIFT_CODE,
        patch_summary=[
            "Enforce mutually exclusive percentage tier: max(WELCOME20, BUNDLE15)",
            "Enforce mutually exclusive flat credit tier: max(VIP50, REFERRAL30)",
            "Add hard 30% combined discount ceiling across promos + loyalty points",
            "Move FREE_SHIP threshold from gross subtotal to post-discount subtotal >= $100",
        ],
        economics_fn=_ecom_economics,
        primary_exploit_title="100% Promo Stack + Free Shipping Subsidy Margin Bleed",
        secondary_exploit_title="Zero-Loyalty Pure Coupon Stack Margin Bleed",
        build_primary_exploit=lambda env, out: (
            -_ecom_margin_z3(env, out)[0],
            [env["fraud_velocity_flag"] == z3.BoolVal(False)],
        ),
        build_secondary_exploit=lambda env, out: (
            -_ecom_margin_z3(env, out)[0],
            [env["fraud_velocity_flag"] == z3.BoolVal(False), env["loyalty_points"] == 0],
        ),
        exploit_summary_fn=lambda inp, out, econ: (
            f"${inp['cart_subtotal']:.2f} cart ({inp['item_count']} items) stacking "
            f"{'WELCOME20 + ' if inp['promo_welcome20'] else ''}"
            f"{'VIP50 + ' if inp['promo_vip50'] else ''}"
            f"{'BUNDLE15 + ' if inp['promo_bundle15'] else ''}"
            f"{'REFERRAL30 + ' if inp['promo_referral30'] else ''}"
            f"{'LOYALTY(' + str(inp['loyalty_points']) + 'pts) + ' if inp['loyalty_points'] > 0 else ''}"
            f"FREE_SHIP → ${econ['customer_payable_usd']:.2f} paid, "
            f"{'-' if econ['net_margin_usd'] < 0 else ''}${abs(econ['net_margin_usd']):,.2f} net margin (${econ['exposure_per_order_usd'] * 10000:,.0f} per 10k orders)"
        ),
        build_safety_invariants=lambda env, out: [
            ("INV_1", "Discount Ceiling <= 30%", "Combined discount never exceeds 30% of gross cart subtotal", _ecom_margin_z3(env, out)[2] > z3.RealVal("0.3001") * env["cart_subtotal"]),
            ("INV_2", "Merchandise Floor >= 70%", "Post-discount merchandise subtotal stays >= 70% of cart", _ecom_margin_z3(env, out)[1] < z3.RealVal("0.70") * env["cart_subtotal"] - z3.RealVal("0.01")),
            ("INV_3", "Post-Discount Free Ship Guard", "Free shipping never triggers when post-discount subtotal < $100", z3.And(out["shipping_fee"] < z3.RealVal("0.01"), _ecom_margin_z3(env, out)[1] < z3.RealVal("100.0"))),
            ("INV_4", "Positive Merchant Margin", "Net margin after 55% COGS and $15 shipping subsidy is never negative", _ecom_margin_z3(env, out)[0] < z3.RealVal("0.0")),
        ],
        build_exploitable_expr=lambda env, out: (
            _ecom_margin_z3(env, out)[0] < z3.RealVal("0.0"),
            z3.If(_ecom_margin_z3(env, out)[0] < z3.RealVal("0.0"), -_ecom_margin_z3(env, out)[0], z3.RealVal("0.0")),
        ),
        non_escalate_guard=lambda env: env["fraud_velocity_flag"] == z3.BoolVal(False),
        generate_orders_fn=_ecom_orders,
    )

    ups = DomainPreset(
        preset_id="ups_carrier_surcharges",
        name="UPS Carrier Surcharge Rules",
        short_label="UPS Carrier Rules",
        category="Freight & Logistics",
        source_url="https://demo.rulebreak.dev/policies/ups-surcharge-ratecard-v1",
        tagline="Uncapped DIM_WAIVER + 45% whole-invoice rebate → -$250+/parcel carrier yield loss",
        schema=_ups_schema(),
        v1_text=UPS_V1_TEXT,
        v1_clauses=UPS_V1_CLAUSES,
        v1_code=UPS_V1_CODE,
        v2_text=UPS_V2_TEXT,
        v2_clauses=UPS_V2_CLAUSES,
        v2_code=UPS_V2_CODE,
        drift_title="Carrier Contract Amendment (300 Dim Divisor + 45% Rebate)",
        drift_description="Simulates a sales contract redline expanding DIM_WAIVER to a 300 divisor across all box sizes and lifting rebate to 45%.",
        drift_v2_text=UPS_DRIFT_TEXT,
        drift_v2_code=UPS_DRIFT_CODE,
        patch_summary=[
            "Cap DIM_WAIVER to alternate 166 divisor strictly for boxes <= 5,184 cu in (3 cu ft)",
            "Exclude residential, additional handling, peak, and fuel surcharges from volume rebates",
            "Cap enterprise volume rebate at 25% of base freight only",
            "Guarantee billed revenue exceeds linehaul + accessorial operating floor across all zones",
        ],
        economics_fn=_ups_economics,
        primary_exploit_title="Oversized Box DIM_WAIVER + Whole-Invoice Rebate Yield Collapse",
        secondary_exploit_title="Standard Non-Peak Oversized DIM_WAIVER Arbitrage",
        build_primary_exploit=lambda env, out: (
            -_ups_yield_z3(env, out)[0],
            [env["contract_dispute_flag"] == z3.BoolVal(False)],
        ),
        build_secondary_exploit=lambda env, out: (
            -_ups_yield_z3(env, out)[0],
            [
                env["contract_dispute_flag"] == z3.BoolVal(False),
                env["is_peak_season"] == z3.BoolVal(False),
                env["cubic_inches"] <= z3.RealVal("12000.0"),
            ],
        ),
        exploit_summary_fn=lambda inp, out, econ: (
            f"Zone {inp['zone']} parcel ({inp['cubic_inches']:.0f} cu in / {econ['true_dim_weight_lb']:.1f} lb dim vs {inp['actual_weight_lb']:.1f} lb actual) "
            f"with DIM_WAIVER + Volume Rebate → billed ${econ['billed_charge_usd']:.2f} vs "
            f"${econ['carrier_floor_cost_usd']:.2f} cost floor (${econ['carrier_net_yield_usd']:,.2f}/parcel)"
        ),
        build_safety_invariants=lambda env, out: [
            ("INV_1", "Carrier Floor Coverage", "Net billed revenue never falls below linehaul + accessorial cost floor", _ups_yield_z3(env, out)[0] < z3.RealVal("0.0")),
            ("INV_2", "Oversized Dim Enforcement", "Boxes > 5,184 cu in always bill at >= standard 139 dim weight", z3.And(env["cubic_inches"] > z3.RealVal("5184.0"), out["billed_weight_lb"] < (env["cubic_inches"] / z3.RealVal("139.0")) - z3.RealVal("0.05"))),
            ("INV_3", "Accessorial Floor Intact", "Residential + handling + peak accessorials are never discounted below cost", z3.And(env["longest_side_in"] > z3.RealVal("48.0"), out["accessorial_total"] < z3.RealVal("26.49"))),
            ("INV_4", "Positive Yield on Peak Zone 8", "Peak Zone 8 residential parcels stay strictly above break-even", z3.And(env["zone"] == 8, env["is_peak_season"], env["is_residential"], _ups_yield_z3(env, out)[0] < z3.RealVal("0.0"))),
        ],
        build_exploitable_expr=lambda env, out: (
            _ups_yield_z3(env, out)[0] < z3.RealVal("0.0"),
            z3.If(_ups_yield_z3(env, out)[0] < z3.RealVal("0.0"), -_ups_yield_z3(env, out)[0], z3.RealVal("0.0")),
        ),
        non_escalate_guard=lambda env: env["contract_dispute_flag"] == z3.BoolVal(False),
        generate_orders_fn=_ups_orders,
    )

    saas = DomainPreset(
        preset_id="saas_sla_refund",
        name="SaaS Refund & SLA Terms",
        short_label="SaaS SLA Terms",
        category="B2B SaaS Contracts",
        source_url="https://demo.rulebreak.dev/policies/saas-sla-msa-v1",
        tagline="Stacked uptime + latency + support SLA credits + 30d refund → 230% MRC vendor payout",
        schema=_saas_schema(),
        v1_text=SAAS_V1_TEXT,
        v1_clauses=SAAS_V1_CLAUSES,
        v1_code=SAAS_V1_CODE,
        v2_text=SAAS_V2_TEXT,
        v2_clauses=SAAS_V2_CLAUSES,
        v2_code=SAAS_V2_CODE,
        drift_title="Enterprise Redline (Retain SLA Credits on Cancel)",
        drift_description="Simulates a redlined enterprise MSA allowing customers to keep accrued SLA credits on top of a 100% 30-day cancellation refund.",
        drift_v2_text=SAAS_DRIFT_TEXT,
        drift_v2_code=SAAS_DRIFT_CODE,
        patch_summary=[
            "Make availability, latency, and support SLA credits mutually exclusive (max single tier)",
            "Enforce hard 30% monthly MRC aggregate SLA credit cap",
            "Void all SLA and referral credits when 30-day cancellation refund is elected",
            "Cap referral offsets at 15% of active monthly MRC",
        ],
        economics_fn=_saas_economics,
        primary_exploit_title="SLA Stack + 30-Day Refund Double-Dip (>200% MRC Payout)",
        secondary_exploit_title="Non-Cancelling Stacked SLA Credits Exceeding 100% MRC",
        build_primary_exploit=lambda env, out: (
            out["amount"] - env["monthly_mrc_usd"],
            [env["force_majeure_flag"] == z3.BoolVal(False)],
        ),
        build_secondary_exploit=lambda env, out: (
            out["amount"] - env["monthly_mrc_usd"],
            [env["force_majeure_flag"] == z3.BoolVal(False), env["cancel_within_30d"] == z3.BoolVal(False)],
        ),
        exploit_summary_fn=lambda inp, out, econ: (
            f"${inp['monthly_mrc_usd']:,.0f} MRC account (uptime {inp['uptime_pct']:.1f}%"
            f"{' + latency' if inp['api_latency_breach'] else ''}"
            f"{' + support SLA' if inp['support_sla_breach'] else ''}"
            f"{' + 30d cancel' if inp['cancel_within_30d'] else ''}) → "
            f"${econ['total_payout_usd']:,.2f} payout ({econ['payout_pct_of_mrc']:.0f}% of MRC, "
            f"${econ['net_retained_usd']:,.2f} net cash)"
        ),
        build_safety_invariants=lambda env, out: [
            ("INV_1", "SLA Credit Ceiling <= 30%", "Monthly SLA credits never exceed 30% of monthly MRC", out["sla_credit"] > z3.RealVal("0.3001") * env["monthly_mrc_usd"]),
            ("INV_2", "No Net-Negative Cash Payout", "Total refunds + credits never exceed 100% of collected MRC", out["amount"] > env["monthly_mrc_usd"] + z3.RealVal("0.01")),
            ("INV_3", "Zero Refund+Credit Double-Dip", "30-day cancellation refunds strictly void all SLA credits", z3.And(env["cancel_within_30d"], out["sla_credit"] > z3.RealVal("0.0"))),
            ("INV_4", "Active Retained Revenue >= 55%", "Non-cancelling accounts retain at least 55% of monthly MRC", z3.And(z3.Not(env["cancel_within_30d"]), env["monthly_mrc_usd"] - out["amount"] < z3.RealVal("0.55") * env["monthly_mrc_usd"] - z3.RealVal("0.01"))),
        ],
        build_exploitable_expr=lambda env, out: (
            out["amount"] > env["monthly_mrc_usd"] + z3.RealVal("0.01"),
            z3.If(out["amount"] > env["monthly_mrc_usd"], out["amount"] - env["monthly_mrc_usd"], z3.RealVal("0.0")),
        ),
        non_escalate_guard=lambda env: env["force_majeure_flag"] == z3.BoolVal(False),
        generate_orders_fn=_saas_orders,
    )

    fintech = DomainPreset(
        preset_id="fintech_reg_z_fees",
        name="Fintech Reg Z Fee Caps",
        short_label="Fintech Reg Z Caps",
        category="Consumer Credit Compliance",
        source_url="https://demo.rulebreak.dev/policies/fintech-regz-fees-v1",
        tagline="$300 starter line + annual/setup/late/overlimit fees → breaches Reg Z 25% & MLA 36% caps",
        schema=_fintech_schema(),
        v1_text=FINTECH_V1_TEXT,
        v1_clauses=FINTECH_V1_CLAUSES,
        v1_code=FINTECH_V1_CODE,
        v2_text=FINTECH_V2_TEXT,
        v2_clauses=FINTECH_V2_CLAUSES,
        v2_code=FINTECH_V2_CODE,
        drift_title="Product Ops Fee Reclassification (Setup Fee Outside 25% Cap)",
        drift_description="Simulates a fee-schedule update classifying the $95 setup fee outside the 25% Reg Z §1026.52(a) first-year ceiling.",
        drift_v2_text=FINTECH_DRIFT_TEXT,
        drift_v2_code=FINTECH_DRIFT_CODE,
        patch_summary=[
            "Enforce Reg Z 12 CFR §1026.52(a) hard 25% credit-limit cap on first-year annual + setup fees",
            "Enforce CFPB $8 safe-harbor late fee capped at statement balance",
            "Waive overlimit fees and enforce 36% MLA MAPR ceiling for covered military borrowers",
            "Guarantee zero statutory restitution exposure across all credit limits ($300-$5,000)",
        ],
        economics_fn=_fintech_economics,
        primary_exploit_title="Reg Z 25% First-Year Cap & MLA 36% Statutory Breach",
        secondary_exploit_title="Zero-Balance Late Fee Penalty Statutory Violation",
        build_primary_exploit=lambda env, out: (
            _fintech_breach_z3(env, out),
            [env["hardship_dispute_flag"] == z3.BoolVal(False)],
        ),
        build_secondary_exploit=lambda env, out: (
            _fintech_breach_z3(env, out),
            [
                env["hardship_dispute_flag"] == z3.BoolVal(False),
                env["is_mla_covered"] == z3.BoolVal(False),
                env["statement_balance_usd"] <= z3.RealVal("25.0"),
            ],
        ),
        exploit_summary_fn=lambda inp, out, econ: (
            f"${inp['credit_limit_usd']:.0f} limit card (balance ${inp['statement_balance_usd']:.0f}, "
            f"{'Year 1, ' if inp['is_first_year'] else ''}"
            f"{'MLA-covered, ' if inp['is_mla_covered'] else ''}"
            f"{inp['late_fee_events']} late events) → ${econ['total_fees_billed_usd']:.2f} fees billed "
            f"(${econ['statutory_overcharge_usd']:.2f} illegal overcharge / account)"
        ),
        build_safety_invariants=lambda env, out: [
            ("INV_1", "Reg Z §1026.52(a) 25% Cap", "First-year covered fees never exceed 25% of initial credit limit", z3.And(env["is_first_year"], out["covered_first_year_fees"] > z3.RealVal("0.25") * env["credit_limit_usd"] + z3.RealVal("0.01"))),
            ("INV_2", "Late Fee <= Statement Balance", "Assessed late fees never exceed current statement balance", out["late_fees"] > env["statement_balance_usd"] + z3.RealVal("0.01")),
            ("INV_3", "CFPB $8 Safe-Harbor Late Cap", "Late fees never exceed $8.00 per event", out["late_fees"] > z3.RealVal("8.0") * z3.ToReal(env["late_fee_events"]) + z3.RealVal("0.01")),
            ("INV_4", "MLA 36% Statutory Cap", "Total fees for MLA-covered borrowers never exceed 36% of credit limit", z3.And(env["is_mla_covered"], out["amount"] > z3.RealVal("0.36") * env["credit_limit_usd"] + z3.RealVal("0.01"))),
        ],
        build_exploitable_expr=lambda env, out: (
            _fintech_breach_z3(env, out) > z3.RealVal("0.01"),
            _fintech_breach_z3(env, out),
        ),
        non_escalate_guard=lambda env: env["hardship_dispute_flag"] == z3.BoolVal(False),
        generate_orders_fn=_fintech_orders,
    )

    return {
        ecom.preset_id: ecom,
        ups.preset_id: ups,
        saas.preset_id: saas,
        fintech.preset_id: fintech,
    }


PRESETS: dict[str, DomainPreset] = _build_presets()


def get_preset(preset_id: str) -> DomainPreset:
    if preset_id not in PRESETS:
        valid = ", ".join(sorted(PRESETS.keys()))
        raise KeyError(f"Unknown preset_id `{preset_id}`. Valid presets: {valid}")
    return PRESETS[preset_id]
