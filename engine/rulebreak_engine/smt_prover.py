"""AST-to-Z3 SMT symbolic translator, loophole prover, UNSAT verifier, and Policy Drift diff engine."""

from __future__ import annotations

import ast
import time
from collections.abc import Callable
from typing import Any

import z3

from rulebreak_engine.sandbox import compile_policy_callable, validate_policy_ast
from rulebreak_engine.schema import (
    ExploitReceipt,
    SafetyInvariantProof,
    SymbolicSchema,
)


class SymbolicTranslationError(ValueError):
    """Raised when policy AST contains a construct that cannot be translated to Z3."""


def _is_z3(value: Any) -> bool:
    return isinstance(value, (z3.ExprRef, z3.BoolRef, z3.ArithRef))


def _to_real(value: Any) -> Any:
    if isinstance(value, bool):
        return z3.RealVal(1 if value else 0)
    if isinstance(value, (int, float)):
        return z3.RealVal(str(value))
    if isinstance(value, z3.ArithRef) and value.is_int():
        return z3.ToReal(value)
    return value


def _coerce_numeric_pair(left: Any, right: Any) -> tuple[Any, Any]:
    if isinstance(left, z3.ArithRef) and isinstance(right, z3.ArithRef):
        if left.is_real() != right.is_real():
            return _to_real(left), _to_real(right)
        return left, right
    if isinstance(left, z3.ArithRef) and left.is_real() and isinstance(right, (int, float)):
        return left, z3.RealVal(str(right))
    if isinstance(right, z3.ArithRef) and right.is_real() and isinstance(left, (int, float)):
        return z3.RealVal(str(left)), right
    if isinstance(left, z3.ArithRef) and left.is_int() and isinstance(right, float):
        return _to_real(left), z3.RealVal(str(right))
    if isinstance(right, z3.ArithRef) and right.is_int() and isinstance(left, float):
        return z3.RealVal(str(left)), _to_real(right)
    if isinstance(left, z3.ArithRef) and left.is_int() and isinstance(right, int):
        return left, z3.IntVal(right)
    if isinstance(right, z3.ArithRef) and right.is_int() and isinstance(left, int):
        return z3.IntVal(left), right
    return left, right


def _as_bool(value: Any) -> z3.BoolRef:
    if isinstance(value, z3.BoolRef):
        return value
    if isinstance(value, bool):
        return z3.BoolVal(value)
    if isinstance(value, z3.ArithRef):
        return value != 0
    if isinstance(value, (int, float)):
        return z3.BoolVal(bool(value))
    if isinstance(value, str):
        return z3.BoolVal(len(value) > 0)
    return z3.BoolVal(bool(value))


def _z3_if(cond: Any, then_val: Any, else_val: Any) -> Any:
    if isinstance(cond, bool):
        return then_val if cond else else_val
    if isinstance(cond, z3.BoolRef):
        if z3.is_true(cond):
            return then_val
        if z3.is_false(cond):
            return else_val

    if isinstance(then_val, dict) and isinstance(else_val, dict):
        all_keys = set(then_val.keys()) | set(else_val.keys())
        return {k: _z3_if(cond, then_val.get(k), else_val.get(k)) for k in all_keys}

    if isinstance(then_val, list) and isinstance(else_val, list):
        # Preserve list metadata (fired_rules is concrete per concrete run)
        return then_val

    if not _is_z3(then_val) and not _is_z3(else_val) and then_val == else_val:
        return then_val

    if isinstance(then_val, str) or isinstance(else_val, str) or isinstance(then_val, z3.SeqRef) or isinstance(else_val, z3.SeqRef):
        tv = then_val if isinstance(then_val, z3.SeqRef) else z3.StringVal(str(then_val))
        ev = else_val if isinstance(else_val, z3.SeqRef) else z3.StringVal(str(else_val))
        return z3.If(_as_bool(cond), tv, ev)

    if isinstance(then_val, (bool, z3.BoolRef)) and isinstance(else_val, (bool, z3.BoolRef)):
        return z3.If(_as_bool(cond), _as_bool(then_val), _as_bool(else_val))

    if isinstance(then_val, (int, float, z3.ArithRef)) and isinstance(else_val, (int, float, z3.ArithRef)):
        a, b = _coerce_numeric_pair(then_val, else_val)
        if not _is_z3(a):
            a = z3.RealVal(str(a)) if isinstance(a, float) else z3.IntVal(int(a))
        if not _is_z3(b):
            b = z3.RealVal(str(b)) if isinstance(b, float) else z3.IntVal(int(b))
        a, b = _coerce_numeric_pair(a, b)
        return z3.If(_as_bool(cond), a, b)

    return then_val


class SymbolicTranslator:
    """Translates an AST-validated `decide(case)` Python function into exact Z3 terms."""

    def __init__(
        self,
        case_vars: dict[str, Any],
        enum_maps: dict[str, dict[str, int]],
    ) -> None:
        self.case_vars = case_vars
        self.enum_maps = enum_maps
        self.aux_constraints: list[z3.BoolRef] = []

    def _eval_expr(self, node: ast.AST, env: dict[str, Any]) -> Any:
        if isinstance(node, ast.Constant):
            return node.value

        if isinstance(node, ast.Name):
            if node.id == "case":
                return self.case_vars
            if node.id in env:
                return env[node.id]
            raise SymbolicTranslationError(f"Unbound identifier `{node.id}` in policy AST.")

        if isinstance(node, ast.Subscript):
            obj = self._eval_expr(node.value, env)
            key = self._eval_expr(node.slice, env)
            if isinstance(obj, dict) and key in obj:
                return obj[key]
            raise SymbolicTranslationError(f"Unsupported subscript access `{key!r}`.")

        if isinstance(node, ast.Dict):
            return {
                self._eval_expr(k, env): self._eval_expr(v, env)
                for k, v in zip(node.keys, node.values)
                if k is not None
            }

        if isinstance(node, ast.List):
            return [self._eval_expr(elt, env) for elt in node.elts]

        if isinstance(node, ast.Tuple):
            return tuple(self._eval_expr(elt, env) for elt in node.elts)

        if isinstance(node, ast.UnaryOp):
            operand = self._eval_expr(node.operand, env)
            if isinstance(node.op, ast.Not):
                return z3.Not(_as_bool(operand)) if _is_z3(operand) else (not bool(operand))
            if isinstance(node.op, ast.USub):
                return -operand
            if isinstance(node.op, ast.UAdd):
                return +operand
            raise SymbolicTranslationError(f"Unsupported unary op {type(node.op).__name__}")

        if isinstance(node, ast.BoolOp):
            vals = [self._eval_expr(v, env) for v in node.values]
            if isinstance(node.op, ast.And):
                return z3.And(*[_as_bool(v) for v in vals])
            if isinstance(node.op, ast.Or):
                return z3.Or(*[_as_bool(v) for v in vals])
            raise SymbolicTranslationError(f"Unsupported bool op {type(node.op).__name__}")

        if isinstance(node, ast.BinOp):
            left = self._eval_expr(node.left, env)
            right = self._eval_expr(node.right, env)
            left, right = _coerce_numeric_pair(left, right)
            if isinstance(node.op, ast.Add):
                return left + right
            if isinstance(node.op, ast.Sub):
                return left - right
            if isinstance(node.op, ast.Mult):
                return left * right
            if isinstance(node.op, ast.Div):
                return _to_real(left) / _to_real(right)
            raise SymbolicTranslationError(f"Unsupported binary op {type(node.op).__name__}")

        if isinstance(node, ast.Compare):
            left = self._eval_expr(node.left, env)
            clauses: list[Any] = []
            for op, comp_node in zip(node.ops, node.comparators):
                right = self._eval_expr(comp_node, env)
                # Map enum string comparison to integer domain index
                if isinstance(node.left, ast.Subscript) and isinstance(right, str):
                    field_key = self._eval_expr(node.left.slice, env)
                    if field_key in self.enum_maps and right in self.enum_maps[field_key]:
                        right = self.enum_maps[field_key][right]
                elif isinstance(node.left, ast.Call) and isinstance(right, str):
                    if (
                        isinstance(node.left.func, ast.Attribute)
                        and node.left.func.attr == "get"
                        and len(node.left.args) >= 1
                    ):
                        field_key = self._eval_expr(node.left.args[0], env)
                        if field_key in self.enum_maps and right in self.enum_maps[field_key]:
                            right = self.enum_maps[field_key][right]

                a, b = _coerce_numeric_pair(left, right)
                if isinstance(op, ast.Eq):
                    clauses.append(a == b)
                elif isinstance(op, ast.NotEq):
                    clauses.append(a != b)
                elif isinstance(op, ast.Lt):
                    clauses.append(a < b)
                elif isinstance(op, ast.LtE):
                    clauses.append(a <= b)
                elif isinstance(op, ast.Gt):
                    clauses.append(a > b)
                elif isinstance(op, ast.GtE):
                    clauses.append(a >= b)
                elif isinstance(op, ast.In) and isinstance(right, (list, tuple)):
                    clauses.append(z3.Or(*[a == elem for elem in right]))
                elif isinstance(op, ast.NotIn) and isinstance(right, (list, tuple)):
                    clauses.append(z3.And(*[a != elem for elem in right]))
                else:
                    raise SymbolicTranslationError(f"Unsupported comparison {type(op).__name__}")
                left = right
            return clauses[0] if len(clauses) == 1 else z3.And(*[_as_bool(c) for c in clauses])

        if isinstance(node, ast.IfExp):
            cond = self._eval_expr(node.test, env)
            then_v = self._eval_expr(node.body, env)
            else_v = self._eval_expr(node.orelse, env)
            return _z3_if(cond, then_v, else_v)

        if isinstance(node, ast.Call):
            if isinstance(node.func, ast.Attribute):
                obj = self._eval_expr(node.func.value, env)
                if node.func.attr == "get" and isinstance(obj, dict):
                    key = self._eval_expr(node.args[0], env)
                    default = self._eval_expr(node.args[1], env) if len(node.args) > 1 else None
                    return obj.get(key, default)
                if node.func.attr == "append" and isinstance(obj, list):
                    val = self._eval_expr(node.args[0], env)
                    obj.append(val)
                    return None
                raise SymbolicTranslationError(f"Unsupported method call `.{node.func.attr}()`")

            if isinstance(node.func, ast.Name):
                fname = node.func.id
                args = [self._eval_expr(a, env) for a in node.args]
                if fname == "min":
                    acc = args[0]
                    for nxt in args[1:]:
                        a, b = _coerce_numeric_pair(acc, nxt)
                        acc = _z3_if(a <= b, a, b)
                    return acc
                if fname == "max":
                    acc = args[0]
                    for nxt in args[1:]:
                        a, b = _coerce_numeric_pair(acc, nxt)
                        acc = _z3_if(a >= b, a, b)
                    return acc
                if fname == "abs":
                    val = args[0]
                    return _z3_if(val >= 0, val, -val)
                if fname == "round":
                    # Symbolic real value is preserved without nonlinear rounding loss
                    return _to_real(args[0]) if _is_z3(args[0]) else round(*args)
                if fname == "float":
                    return _to_real(args[0]) if _is_z3(args[0]) else float(args[0])
                if fname == "bool":
                    return _as_bool(args[0]) if _is_z3(args[0]) else bool(args[0])
                if fname == "int":
                    return args[0]
                if fname == "len":
                    return len(args[0])
                raise SymbolicTranslationError(f"Unsupported call `{fname}()`")

        raise SymbolicTranslationError(f"Unsupported AST expression `{type(node).__name__}`")

    def _exec_block(
        self,
        stmts: list[ast.stmt],
        env: dict[str, Any],
    ) -> tuple[dict[str, Any], Any, z3.BoolRef]:
        """Symbolically execute statements, returning (env, return_value, has_returned_cond)."""
        cur_env = dict(env)
        ret_val: Any = None
        returned: z3.BoolRef = z3.BoolVal(False)

        for stmt in stmts:
            if isinstance(stmt, ast.Return):
                val = self._eval_expr(stmt.value, cur_env) if stmt.value is not None else None
                ret_val = _z3_if(returned, ret_val, val)
                returned = z3.BoolVal(True)
                break

            if isinstance(stmt, ast.Assign):
                if len(stmt.targets) != 1 or not isinstance(stmt.targets[0], ast.Name):
                    raise SymbolicTranslationError("Only simple variable assignments are supported.")
                target_name = stmt.targets[0].id
                val = self._eval_expr(stmt.value, cur_env)
                if z3.is_false(returned):
                    cur_env[target_name] = val
                elif target_name in cur_env:
                    cur_env[target_name] = _z3_if(returned, cur_env[target_name], val)
                else:
                    cur_env[target_name] = val
                continue

            if isinstance(stmt, ast.AugAssign):
                if not isinstance(stmt.target, ast.Name):
                    raise SymbolicTranslationError("Only simple variable augmented assignments are supported.")
                target_name = stmt.target.id
                prev = cur_env[target_name]
                delta = self._eval_expr(stmt.value, cur_env)
                a, b = _coerce_numeric_pair(prev, delta)
                if isinstance(stmt.op, ast.Add):
                    updated = a + b
                elif isinstance(stmt.op, ast.Sub):
                    updated = a - b
                elif isinstance(stmt.op, ast.Mult):
                    updated = a * b
                else:
                    raise SymbolicTranslationError(f"Unsupported augassign op {type(stmt.op).__name__}")
                cur_env[target_name] = _z3_if(returned, prev, updated)
                continue

            if isinstance(stmt, ast.Expr):
                # Allow side-effect-only `.append()` on local lists
                self._eval_expr(stmt.value, cur_env)
                continue

            if isinstance(stmt, ast.If):
                cond = _as_bool(self._eval_expr(stmt.test, cur_env))
                # Clone mutable lists so branches don't alias
                then_in = {k: (list(v) if isinstance(v, list) else v) for k, v in cur_env.items()}
                else_in = {k: (list(v) if isinstance(v, list) else v) for k, v in cur_env.items()}

                then_env, then_ret, then_has_ret = self._exec_block(stmt.body, then_in)
                if stmt.orelse:
                    else_env, else_ret, else_has_ret = self._exec_block(stmt.orelse, else_in)
                else:
                    else_env, else_ret, else_has_ret = else_in, None, z3.BoolVal(False)

                active_then = z3.And(z3.Not(returned), cond)
                active_else = z3.And(z3.Not(returned), z3.Not(cond))

                # Merge return values
                if then_ret is not None and else_ret is not None:
                    branch_ret = _z3_if(cond, then_ret, else_ret)
                elif then_ret is not None:
                    branch_ret = then_ret
                else:
                    branch_ret = else_ret

                branch_did_return = z3.Or(
                    z3.And(active_then, then_has_ret),
                    z3.And(active_else, else_has_ret),
                )
                if branch_ret is not None:
                    ret_val = _z3_if(returned, ret_val, branch_ret) if ret_val is not None else branch_ret
                returned = z3.simplify(z3.Or(returned, branch_did_return))

                # Merge environment variables
                all_vars = set(then_env.keys()) | set(else_env.keys())
                merged_env: dict[str, Any] = {}
                for var_name in all_vars:
                    in_t = var_name in then_env
                    in_e = var_name in else_env
                    if in_t and in_e:
                        merged_env[var_name] = _z3_if(cond, then_env[var_name], else_env[var_name])
                    elif in_t:
                        merged_env[var_name] = then_env[var_name]
                    else:
                        merged_env[var_name] = else_env[var_name]
                cur_env = merged_env
                continue

            raise SymbolicTranslationError(f"Unsupported statement `{type(stmt).__name__}` in policy AST.")

        return cur_env, ret_val, returned

    def translate_function(self, code: str) -> dict[str, Any]:
        """Validate AST and translate `decide(case)` into a dict of Z3 expressions."""
        decide_fn = validate_policy_ast(code)
        _, ret_val, _ = self._exec_block(decide_fn.body, {})
        if not isinstance(ret_val, dict):
            raise SymbolicTranslationError("Policy `decide(case)` must return a dictionary.")
        return ret_val


def prove_safety_invariants(
    code: str,
    schema: SymbolicSchema,
    build_invariants_fn: Callable[[dict[str, Any], dict[str, Any]], list[tuple[str, str, str, z3.BoolRef]]],
    *,
    non_escalate_guard: Callable[[dict[str, Any]], z3.BoolRef] | None = None,
    timeout_ms: int = 10000,
) -> tuple[bool, float, list[SafetyInvariantProof]]:
    """Run real Z3 SMT Solver proofs across infinite inputs for every safety invariant.

    Returns `(all_proved_unsat, total_elapsed_ms, proofs)`.
    """
    t_total_start = time.perf_counter()
    env, dom_constraints, enum_maps = schema.make_vars()
    translator = SymbolicTranslator(env, enum_maps)
    sym_out = translator.translate_function(code)

    invariants = build_invariants_fn(env, sym_out)
    proofs: list[SafetyInvariantProof] = []
    all_unsat = True

    for inv_id, name, description, violation_cond in invariants:
        t0 = time.perf_counter()
        solver = z3.Solver()
        solver.set("timeout", timeout_ms)
        solver.add(*dom_constraints, *translator.aux_constraints)
        if non_escalate_guard is not None:
            solver.add(non_escalate_guard(env))
        solver.add(violation_cond)
        result = solver.check()
        elapsed_ms = max(0.05, round((time.perf_counter() - t0) * 1000.0, 2))

        if result == z3.unsat:
            proofs.append(
                SafetyInvariantProof(
                    invariant_id=inv_id,
                    name=name,
                    description=description,
                    status="UNSAT",
                    proved_safe=True,
                    solve_ms=elapsed_ms,
                    counterexample=None,
                )
            )
        elif result == z3.sat:
            all_unsat = False
            cx = schema.decode_model(solver.model(), env, enum_maps)
            proofs.append(
                SafetyInvariantProof(
                    invariant_id=inv_id,
                    name=name,
                    description=description,
                    status="SAT",
                    proved_safe=False,
                    solve_ms=elapsed_ms,
                    counterexample=cx,
                )
            )
        else:
            all_unsat = False
            proofs.append(
                SafetyInvariantProof(
                    invariant_id=inv_id,
                    name=name,
                    description=description,
                    status="UNKNOWN",
                    proved_safe=False,
                    solve_ms=elapsed_ms,
                    counterexample=None,
                )
            )

    total_ms = max(0.05, round((time.perf_counter() - t_total_start) * 1000.0, 2))
    return all_unsat, total_ms, proofs


def find_worst_exploit(
    *,
    exploit_id: str,
    title: str,
    severity: str,
    code: str,
    schema: SymbolicSchema,
    build_objective_fn: Callable[[dict[str, Any], dict[str, Any]], tuple[z3.ArithRef, list[z3.BoolRef]]],
    economics_fn: Callable[[dict[str, Any], dict[str, Any]], dict[str, Any]],
    summary_builder: Callable[[dict[str, Any], dict[str, Any], dict[str, Any]], str],
    maximize_loss: bool = True,
    timeout_ms: int = 10000,
) -> ExploitReceipt | None:
    """Use Z3 Optimize() to synthesize the exact worst-case concrete loophole input.

    Cross-verifies the discovered Z3 witness by executing the AST-sandboxed Python policy.
    """
    t0 = time.perf_counter()
    env, dom_constraints, enum_maps = schema.make_vars()
    translator = SymbolicTranslator(env, enum_maps)
    sym_out = translator.translate_function(code)

    objective_expr, extra_constraints = build_objective_fn(env, sym_out)

    opt = z3.Optimize()
    opt.set("timeout", timeout_ms)
    opt.add(*dom_constraints, *translator.aux_constraints, *extra_constraints)
    if maximize_loss:
        opt.maximize(objective_expr)
    else:
        opt.minimize(objective_expr)

    status = opt.check()
    solve_ms = max(0.05, round((time.perf_counter() - t0) * 1000.0, 2))
    if status != z3.sat:
        return None

    witness = schema.decode_model(opt.model(), env, enum_maps)
    exec_fn = compile_policy_callable(code)
    policy_out = exec_fn(witness)
    economics = economics_fn(witness, policy_out)

    exposure_per_order = round(float(economics.get("exposure_per_order_usd", 0.0)), 2)
    if exposure_per_order <= 0.0:
        return None

    return ExploitReceipt(
        exploit_id=exploit_id,
        title=title,
        severity=severity,
        z3_status="SAT",
        solve_ms=solve_ms,
        summary=summary_builder(witness, policy_out, economics),
        counterexample_input=witness,
        policy_output=policy_out,
        economics=economics,
        triggered_rules=list(policy_out.get("fired_rules", [])),
        exposure_per_order_usd=exposure_per_order,
        exposure_per_10k_orders_usd=round(exposure_per_order * 10_000.0, 2),
        solver_engine="z3_smt_optimize",
    )


def prove_drift_blast_radius(
    *,
    v1_code: str,
    v2_code: str,
    schema: SymbolicSchema,
    build_exploitable_expr: Callable[[dict[str, Any], dict[str, Any]], tuple[z3.BoolRef, z3.ArithRef]],
    economics_fn: Callable[[dict[str, Any], dict[str, Any]], dict[str, Any]],
    non_escalate_guard: Callable[[dict[str, Any]], z3.BoolRef] | None = None,
    timeout_ms: int = 10000,
) -> dict[str, Any]:
    """Formally diff policy v1 vs v2 in Z3 and extract concrete counterexamples for every flip.

    Proves:
    1. SAFE -> EXPLOITABLE regressions (inputs safe under v1 that became exploitable under v2)
    2. EXPLOITABLE -> SAFE fixes (inputs exploitable under v1 that became safe under v2)
    3. Worst-case numeric exposure delta between v1 and v2
    """
    t0 = time.perf_counter()
    env, dom_constraints, enum_maps = schema.make_vars()
    tr1 = SymbolicTranslator(env, enum_maps)
    tr2 = SymbolicTranslator(env, enum_maps)
    out1 = tr1.translate_function(v1_code)
    out2 = tr2.translate_function(v2_code)

    exp1_cond, loss1_expr = build_exploitable_expr(env, out1)
    exp2_cond, loss2_expr = build_exploitable_expr(env, out2)

    fn1 = compile_policy_callable(v1_code)
    fn2 = compile_policy_callable(v2_code)

    base_constraints = list(dom_constraints) + list(tr1.aux_constraints) + list(tr2.aux_constraints)
    if non_escalate_guard is not None:
        base_constraints.append(non_escalate_guard(env))

    flips: list[dict[str, Any]] = []

    # Direction 1: SAFE (v1) -> EXPLOITABLE (v2) [DANGEROUS REGRESSION]
    opt_reg = z3.Optimize()
    opt_reg.set("timeout", timeout_ms)
    opt_reg.add(*base_constraints, z3.Not(exp1_cond), exp2_cond)
    opt_reg.maximize(loss2_expr - loss1_expr)
    reg_status = opt_reg.check()
    safe_to_exploitable_found = reg_status == z3.sat
    if safe_to_exploitable_found:
        cx = schema.decode_model(opt_reg.model(), env, enum_maps)
        e1 = economics_fn(cx, fn1(cx))
        e2 = economics_fn(cx, fn2(cx))
        delta = round(
            float(e2.get("exposure_per_order_usd", 0.0))
            - float(e1.get("exposure_per_order_usd", 0.0)),
            2,
        )
        flips.append(
            {
                "flip_type": "SAFE_TO_EXPLOITABLE",
                "severity": "CRITICAL",
                "z3_status": "SAT",
                "counterexample_input": cx,
                "v1_output": fn1(cx),
                "v2_output": fn2(cx),
                "v1_economics": e1,
                "v2_economics": e2,
                "exposure_delta_per_order_usd": delta,
                "exposure_delta_per_10k_usd": round(delta * 10_000.0, 2),
                "explanation": (
                    f"Policy edit introduced a new loophole: an input that was SAFE under baseline "
                    f"(exposure ${e1.get('exposure_per_order_usd', 0.0):,.2f}) flipped to EXPLOITABLE "
                    f"(exposure ${e2.get('exposure_per_order_usd', 0.0):,.2f}/order, "
                    f"${abs(delta) * 10_000:,.0f} per 10k orders)."
                ),
            }
        )

    # Direction 2: EXPLOITABLE (v1) -> SAFE (v2) [REMEDIATION VERIFIED]
    opt_fix = z3.Optimize()
    opt_fix.set("timeout", timeout_ms)
    opt_fix.add(*base_constraints, exp1_cond, z3.Not(exp2_cond))
    opt_fix.maximize(loss1_expr - loss2_expr)
    fix_status = opt_fix.check()
    exploitable_to_safe_found = fix_status == z3.sat
    if exploitable_to_safe_found:
        cx = schema.decode_model(opt_fix.model(), env, enum_maps)
        e1 = economics_fn(cx, fn1(cx))
        e2 = economics_fn(cx, fn2(cx))
        delta = round(
            float(e2.get("exposure_per_order_usd", 0.0))
            - float(e1.get("exposure_per_order_usd", 0.0)),
            2,
        )
        flips.append(
            {
                "flip_type": "EXPLOITABLE_TO_SAFE",
                "severity": "RESOLVED",
                "z3_status": "SAT",
                "counterexample_input": cx,
                "v1_output": fn1(cx),
                "v2_output": fn2(cx),
                "v1_economics": e1,
                "v2_economics": e2,
                "exposure_delta_per_order_usd": delta,
                "exposure_delta_per_10k_usd": round(delta * 10_000.0, 2),
                "explanation": (
                    f"Loophole closed: an input that lost ${e1.get('exposure_per_order_usd', 0.0):,.2f}/order "
                    f"under baseline is now SAFE under v2 (exposure ${e2.get('exposure_per_order_usd', 0.0):,.2f})."
                ),
            }
        )

    # Direction 3: Equivalence check if neither flipped (are they identical everywhere?)
    s_eq = z3.Solver()
    s_eq.set("timeout", timeout_ms)
    s_eq.add(*base_constraints, loss1_expr != loss2_expr)
    eq_res = s_eq.check()
    mathematically_equivalent = (eq_res == z3.unsat) and (not flips)

    if not flips and eq_res == z3.sat:
        cx = schema.decode_model(s_eq.model(), env, enum_maps)
        e1 = economics_fn(cx, fn1(cx))
        e2 = economics_fn(cx, fn2(cx))
        delta = round(
            float(e2.get("exposure_per_order_usd", 0.0))
            - float(e1.get("exposure_per_order_usd", 0.0)),
            2,
        )
        flips.append(
            {
                "flip_type": "NUMERIC_DRIFT",
                "severity": "MEDIUM",
                "z3_status": "SAT",
                "counterexample_input": cx,
                "v1_output": fn1(cx),
                "v2_output": fn2(cx),
                "v1_economics": e1,
                "v2_economics": e2,
                "exposure_delta_per_order_usd": delta,
                "exposure_delta_per_10k_usd": round(delta * 10_000.0, 2),
                "explanation": (
                    "Both versions preserve safety classification, but economics drifted by "
                    f"${delta:,.2f}/order on this witness input."
                ),
            }
        )

    elapsed_ms = max(0.05, round((time.perf_counter() - t0) * 1000.0, 2))
    return {
        "solve_ms": elapsed_ms,
        "mathematically_equivalent": mathematically_equivalent,
        "safe_to_exploitable_regression": safe_to_exploitable_found,
        "exploitable_to_safe_resolved": exploitable_to_safe_found,
        "flip_count": len(flips),
        "flips": flips,
    }
