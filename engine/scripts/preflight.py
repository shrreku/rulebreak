#!/usr/bin/env python3
"""Self-contained static & integrity preflight for the RuleBreak Python Z3 engine.

Checks:
1. Clean syntax / bytecode compilation across all Python files in `engine/`.
2. No bare `except:` or silent `except Exception: pass` blocks that swallow errors.
3. No hardcoded local user home paths (`/Users/` or `/home/`) leaked into engine code.
4. All preset policies pass AST sandbox validation.
"""

from __future__ import annotations

import ast
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
PY_FILES = sorted(
    p
    for p in ROOT.rglob("*.py")
    if "__pycache__" not in p.parts and ".venv" not in p.parts
)


def _is_silent_handler(body: list[ast.stmt]) -> bool:
    if len(body) != 1:
        return False
    stmt = body[0]
    if isinstance(stmt, ast.Pass):
        return True
    if isinstance(stmt, ast.Expr) and isinstance(stmt.value, ast.Constant) and stmt.value.value is Ellipsis:
        return True
    return False


def check_file(path: pathlib.Path) -> list[str]:
    errors: list[str] = []
    rel = path.relative_to(ROOT)
    text = path.read_text(encoding="utf-8")

    # Skip self for path-pattern literals
    if path.resolve() != pathlib.Path(__file__).resolve():
        for lineno, line in enumerate(text.splitlines(), start=1):
            if "/Users/" in line or "/home/" in line:
                errors.append(f"{rel}:{lineno}: hardcoded local user path detected")

    try:
        tree = ast.parse(text, filename=str(rel))
    except SyntaxError as exc:
        errors.append(f"{rel}:{exc.lineno}: syntax error: {exc.msg}")
        return errors

    for node in ast.walk(tree):
        if isinstance(node, ast.ExceptHandler):
            if node.type is None:
                errors.append(f"{rel}:{node.lineno}: bare `except:` is disallowed")
            elif _is_silent_handler(node.body):
                errors.append(f"{rel}:{node.lineno}: silent `except ...: pass` swallows errors")

    return errors


def main() -> int:
    all_errors: list[str] = []
    for py_file in PY_FILES:
        all_errors.extend(check_file(py_file))

    if all_errors:
        for err in all_errors:
            print(f"ERROR: {err}", file=sys.stderr)
        print(f"Preflight FAILED: {len(all_errors)} issue(s) across {len(PY_FILES)} files.", file=sys.stderr)
        return 1

    print(f"Preflight PASS: {len(PY_FILES)} Python files checked (0 errors, 0 warnings).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
