"""Core typed schemas for RuleBreak SMT verification, provenance, replay, and drift diffs."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any

import z3


@dataclass(frozen=True)
class FieldSpec:
    """Symbolic and runtime domain specification for a single policy input variable."""

    name: str
    kind: str  # "int" | "real" | "bool" | "enum"
    low: float | None = None
    high: float | None = None
    values: tuple[str, ...] = ()
    label: str = ""
    unit: str = ""

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class SymbolicSchema:
    """Typed symbolic schema that builds Z3 variables, domain bounds, and model decoders."""

    fields: list[FieldSpec]

    def make_vars(
        self, prefix: str = ""
    ) -> tuple[dict[str, Any], list[z3.BoolRef], dict[str, dict[str, int]]]:
        env: dict[str, Any] = {}
        constraints: list[z3.BoolRef] = []
        enum_maps: dict[str, dict[str, int]] = {}
        for f in self.fields:
            var_name = f"{prefix}{f.name}"
            if f.kind == "int":
                var = z3.Int(var_name)
                if f.low is not None:
                    constraints.append(var >= int(f.low))
                if f.high is not None:
                    constraints.append(var <= int(f.high))
                env[f.name] = var
            elif f.kind == "real":
                var = z3.Real(var_name)
                if f.low is not None:
                    constraints.append(var >= z3.RealVal(str(f.low)))
                if f.high is not None:
                    constraints.append(var <= z3.RealVal(str(f.high)))
                env[f.name] = var
            elif f.kind == "bool":
                env[f.name] = z3.Bool(var_name)
            elif f.kind == "enum":
                if not f.values:
                    raise ValueError(f"Enum FieldSpec `{f.name}` requires non-empty values")
                var = z3.Int(var_name)
                mapping = {val: idx for idx, val in enumerate(f.values)}
                enum_maps[f.name] = mapping
                constraints.append(var >= 0)
                constraints.append(var < len(f.values))
                env[f.name] = var
            else:
                raise ValueError(f"Unsupported FieldSpec kind: {f.kind!r}")
        return env, constraints, enum_maps

    def decode_model(
        self,
        model: z3.ModelRef,
        env: dict[str, Any],
        enum_maps: dict[str, dict[str, int]],
    ) -> dict[str, Any]:
        decoded: dict[str, Any] = {}
        reverse_enums = {
            fname: {idx: label for label, idx in mapping.items()}
            for fname, mapping in enum_maps.items()
        }
        for f in self.fields:
            raw_val = model.evaluate(env[f.name], model_completion=True)
            if f.kind == "bool":
                decoded[f.name] = z3.is_true(raw_val)
            elif f.kind == "int":
                decoded[f.name] = int(raw_val.as_long())
            elif f.kind == "real":
                if isinstance(raw_val, z3.RatNumRef):
                    decoded[f.name] = round(
                        float(raw_val.numerator_as_long())
                        / float(raw_val.denominator_as_long()),
                        4,
                    )
                else:
                    text = str(raw_val).replace("?", "")
                    decoded[f.name] = round(float(text), 4)
            elif f.kind == "enum":
                idx = int(raw_val.as_long())
                decoded[f.name] = reverse_enums[f.name].get(idx, f.values[0])
        return decoded

    def to_dict(self) -> list[dict[str, Any]]:
        return [f.to_dict() for f in self.fields]


@dataclass
class RuleClause:
    """Single compiled policy rule linked to an exact verbatim span in the source policy."""

    rule_id: str
    title: str
    quote: str
    mode: str = "deterministic"  # "deterministic" | "escalate"
    section: str = "Section 1"
    span_start: int | None = None
    span_end: int | None = None
    verified: bool = False
    mismatch_reason: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class SafetyInvariantSpec:
    """A universal safety property checked by Z3 against a compiled policy."""

    invariant_id: str
    name: str
    description: str
    violation_expression: str


@dataclass
class SafetyInvariantProof:
    """Result of proving one invariant across infinite symbolic inputs."""

    invariant_id: str
    name: str
    description: str
    status: str  # "UNSAT" | "SAT" | "UNKNOWN"
    proved_safe: bool
    solve_ms: float
    counterexample: dict[str, Any] | None = None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class ExploitReceipt:
    """Concrete Z3-proven loophole with exact input witness and financial impact."""

    exploit_id: str
    title: str
    severity: str  # "CRITICAL" | "HIGH" | "MEDIUM"
    z3_status: str  # "SAT"
    solve_ms: float
    summary: str
    counterexample_input: dict[str, Any]
    policy_output: dict[str, Any]
    economics: dict[str, Any]
    triggered_rules: list[str]
    exposure_per_order_usd: float
    exposure_per_10k_orders_usd: float
    solver_engine: str = "z3_smt_optimize"

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class ReplayMetrics:
    """Result of running a seeded 10,000-case shadow replay."""

    order_count: int
    seed: int
    elapsed_ms: float
    v1_total_exposure_usd: float
    v2_total_exposure_usd: float
    net_savings_usd: float
    exploited_orders_v1: int
    exploited_orders_v2: int
    escalated_orders: int
    mean_v1_metric_usd: float
    mean_v2_metric_usd: float
    worst_order_v1_usd: float
    worst_order_v2_usd: float
    distribution_buckets: list[dict[str, Any]] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)
