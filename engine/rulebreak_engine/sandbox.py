"""Restricted AST sandbox validator and deterministic executor for compiled policy code."""

from __future__ import annotations

import ast
import math
from collections.abc import Callable
from typing import Any

from rulebreak_engine.schema import SymbolicSchema


class SandboxViolationError(ValueError):
    """Raised when policy code violates the restricted AST security whitelist."""


class InputValidationError(ValueError):
    """Raised when an input payload contains invalid, NaN, Inf, or out-of-type values."""


ALLOWED_BUILTINS: dict[str, Any] = {
    "min": min,
    "max": max,
    "abs": abs,
    "round": round,
    "int": int,
    "float": float,
    "bool": bool,
    "len": len,
}

ALLOWED_AST_NODES: tuple[type[ast.AST], ...] = (
    ast.Module,
    ast.FunctionDef,
    ast.arguments,
    ast.arg,
    ast.Return,
    ast.Assign,
    ast.AugAssign,
    ast.If,
    ast.IfExp,
    ast.Expr,
    ast.BoolOp,
    ast.And,
    ast.Or,
    ast.BinOp,
    ast.Add,
    ast.Sub,
    ast.Mult,
    ast.Div,
    ast.FloorDiv,
    ast.Mod,
    ast.UnaryOp,
    ast.UAdd,
    ast.USub,
    ast.Not,
    ast.Compare,
    ast.Eq,
    ast.NotEq,
    ast.Lt,
    ast.LtE,
    ast.Gt,
    ast.GtE,
    ast.In,
    ast.NotIn,
    ast.Call,
    ast.Subscript,
    ast.Attribute,
    ast.Constant,
    ast.Name,
    ast.Load,
    ast.Store,
    ast.Dict,
    ast.List,
    ast.Tuple,
)

ALLOWED_METHODS = {"get", "append"}


def validate_policy_ast(code: str) -> ast.FunctionDef:
    """Validate that `code` defines a single pure `decide(case)` function within the AST whitelist."""
    if not isinstance(code, str) or not code.strip():
        raise SandboxViolationError("Policy code is empty.")

    try:
        tree = ast.parse(code)
    except SyntaxError as exc:
        raise SandboxViolationError(f"Policy syntax error on line {exc.lineno}: {exc.msg}") from exc

    funcs = [node for node in tree.body if isinstance(node, ast.FunctionDef)]
    if len(funcs) != 1 or funcs[0].name != "decide":
        raise SandboxViolationError("Policy must define exactly one top-level `decide(case)` function.")

    if len(tree.body) != 1:
        raise SandboxViolationError("Only a single top-level `decide(case)` function is permitted.")

    decide_fn = funcs[0]
    if len(decide_fn.args.args) != 1 or decide_fn.args.args[0].arg != "case":
        raise SandboxViolationError("`decide` must accept a single positional argument named `case`.")

    for node in ast.walk(tree):
        if not isinstance(node, ALLOWED_AST_NODES):
            raise SandboxViolationError(
                f"Disallowed AST construct `{type(node).__name__}` on line {getattr(node, 'lineno', '?')}."
            )
        if isinstance(node, ast.Name) and node.id.startswith("__"):
            raise SandboxViolationError(f"Dunder identifier `{node.id}` is forbidden in policy sandbox.")
        if isinstance(node, ast.Attribute):
            if node.attr.startswith("__") or node.attr not in ALLOWED_METHODS:
                raise SandboxViolationError(
                    f"Disallowed attribute access `.{node.attr}` on line {node.lineno}."
                )
        if isinstance(node, ast.Call):
            if isinstance(node.func, ast.Name):
                if node.func.id not in ALLOWED_BUILTINS:
                    raise SandboxViolationError(
                        f"Disallowed function call `{node.func.id}()` on line {node.lineno}."
                    )
            elif isinstance(node.func, ast.Attribute):
                if node.func.attr not in ALLOWED_METHODS:
                    raise SandboxViolationError(
                        f"Disallowed method call `.{node.func.attr}()` on line {node.lineno}."
                    )
            else:
                raise SandboxViolationError(f"Dynamic call target forbidden on line {node.lineno}.")

    return decide_fn


def compile_policy_callable(code: str) -> Callable[[dict[str, Any]], dict[str, Any]]:
    """Compile validated policy code into an isolated callable with zero external builtins."""
    validate_policy_ast(code)
    compiled = compile(code, "<rulebreak-policy>", "exec")
    namespace: dict[str, Any] = {"__builtins__": dict(ALLOWED_BUILTINS)}
    exec(compiled, namespace, namespace)  # noqa: S102 — strictly AST-whitelisted above
    decide_fn = namespace["decide"]
    if not callable(decide_fn):
        raise SandboxViolationError("Compiled `decide` symbol is not callable.")
    return decide_fn


def validate_case_input(case: dict[str, Any], schema: SymbolicSchema) -> dict[str, Any]:
    """Validate and coerce an input payload against SymbolicSchema, rejecting NaN/Inf/missing fields."""
    if not isinstance(case, dict):
        raise InputValidationError(f"Expected dict input case, got {type(case).__name__}.")

    cleaned: dict[str, Any] = {}
    for spec in schema.fields:
        if spec.name not in case:
            raise InputValidationError(f"Missing required field `{spec.name}`.")
        val = case[spec.name]
        if val is None:
            raise InputValidationError(f"Field `{spec.name}` cannot be None.")

        if spec.kind == "bool":
            if not isinstance(val, bool):
                raise InputValidationError(
                    f"Field `{spec.name}` must be bool, got {type(val).__name__}."
                )
            cleaned[spec.name] = val
        elif spec.kind == "int":
            if isinstance(val, bool) or not isinstance(val, int):
                raise InputValidationError(
                    f"Field `{spec.name}` must be int, got {type(val).__name__}."
                )
            if spec.low is not None and val < int(spec.low):
                raise InputValidationError(
                    f"Field `{spec.name}`={val} below lower bound {int(spec.low)}."
                )
            if spec.high is not None and val > int(spec.high):
                raise InputValidationError(
                    f"Field `{spec.name}`={val} above upper bound {int(spec.high)}."
                )
            cleaned[spec.name] = val
        elif spec.kind == "real":
            if isinstance(val, bool) or not isinstance(val, (int, float)):
                raise InputValidationError(
                    f"Field `{spec.name}` must be numeric, got {type(val).__name__}."
                )
            fval = float(val)
            if math.isnan(fval) or math.isinf(fval):
                raise InputValidationError(f"Field `{spec.name}` cannot be NaN or Inf.")
            if spec.low is not None and fval < float(spec.low):
                raise InputValidationError(
                    f"Field `{spec.name}`={fval} below lower bound {spec.low}."
                )
            if spec.high is not None and fval > float(spec.high):
                raise InputValidationError(
                    f"Field `{spec.name}`={fval} above upper bound {spec.high}."
                )
            cleaned[spec.name] = fval
        elif spec.kind == "enum":
            if not isinstance(val, str) or val not in spec.values:
                raise InputValidationError(
                    f"Field `{spec.name}`={val!r} not in allowed values {spec.values}."
                )
            cleaned[spec.name] = val
    return cleaned
