"""PLC Toolkit MCP Adapter — Structured Text compilation via RuSTy CLI.

Adapted from github.com/Adjoint-uk/plc-toolkit (Rust workspace).
Provides IEC 61131-3 ST validation and compilation through CLI bridge.
"""

import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

from fastmcp import FastMCP

mcp = FastMCP("forgepilot-plc-toolkit")

PORT = int(os.environ.get("PORT", "8091"))


def _find_rustyc() -> str:
    for candidate in ["rustyc", "rusty", os.environ.get("RUSTYC_PATH", "")]:
        if candidate:
            try:
                subprocess.run([candidate, "--version"], capture_output=True, timeout=5)
                return candidate
            except (FileNotFoundError, subprocess.TimeoutExpired):
                continue
    return None


RUSTYC = _find_rustyc()
EXAMPLES_DIR = Path(__file__).parent / "examples"
EXAMPLES_DIR.mkdir(exist_ok=True)


@mcp.tool
async def plc_validate(code: str) -> dict:
    """Validate Structured Text (IEC 61131-3) syntax. Args: code (str) — ST source code."""
    if not RUSTYC:
        return {"error": "RuSTy compiler not found. Install from github.com/PLC-lang/rusty"}
    with tempfile.NamedTemporaryFile(suffix=".st", mode="w", delete=False) as f:
        f.write(code)
        f.flush()
        try:
            result = subprocess.run(
                [RUSTYC, "check", f.name], capture_output=True, text=True, timeout=30
            )
            return {
                "valid": result.returncode == 0,
                "stdout": result.stdout[:2000],
                "stderr": result.stderr[:2000],
                "diagnostics": _parse_diagnostics(result.stderr),
            }
        except subprocess.TimeoutExpired:
            return {"error": "Validation timed out"}
        finally:
            os.unlink(f.name)


@mcp.tool
async def plc_compile(code: str, target: str = "x86_64") -> dict:
    """Compile Structured Text to native code. Args: code (str), target (str, default x86_64)."""
    if not RUSTYC:
        return {"error": "RuSTy compiler not found"}
    with tempfile.NamedTemporaryFile(suffix=".st", mode="w", delete=False) as f:
        f.write(code)
        f.flush()
        out_file = f.name.replace(".st", ".o")
        try:
            result = subprocess.run(
                [RUSTYC, "compile", "--target", target, "-o", out_file, f.name],
                capture_output=True, text=True, timeout=60,
            )
            success = result.returncode == 0
            output = {}
            if success and os.path.exists(out_file):
                output["output_file"] = out_file
                output["size_bytes"] = os.path.getsize(out_file)
            return {
                "success": success,
                "stdout": result.stdout[:2000],
                "stderr": result.stderr[:2000],
                "target": target,
                **output,
            }
        except subprocess.TimeoutExpired:
            return {"error": "Compilation timed out"}
        finally:
            os.unlink(f.name)


@mcp.tool
async def plc_explain_error(error_code: str) -> dict:
    """Look up IEC 61131-3 compiler diagnostic explanation. Args: error_code."""
    explanations = {
        "E001": "Syntax error: unexpected token in ST expression",
        "E002": "Type mismatch: operand types are incompatible",
        "E003": "Undefined variable: identifier not declared in scope",
        "E004": "Assignment target is not a valid variable (e.g. function call on left side)",
        "E005": "Duplicate declaration: identifier already defined in this scope",
        "W001": "Unused variable: declared but never referenced",
        "W002": "Implicit conversion: type conversion may lose precision",
    }
    return {
        "error_code": error_code,
        "explanation": explanations.get(error_code.upper(), f"Unknown error code: {error_code}"),
    }


@mcp.tool
async def plc_list_examples() -> dict:
    """List built-in Structured Text example programs."""
    examples = {}
    for f in EXAMPLES_DIR.glob("*.st"):
        examples[f.stem] = f.read_text()[:500]
    if not examples:
        examples = {
            "counter": (
                "PROGRAM counter\nVAR\n  count : INT := 0;\nEND_VAR\n"
                "  count := count + 1;\nEND_PROGRAM\n"
            ),
            "blink": (
                "PROGRAM blink\nVAR\n  timer : TON;\n  output : BOOL;\nEND_VAR\n"
                "  timer(IN := NOT output, PT := T#500ms);\n"
                "  output := timer.Q;\nEND_PROGRAM\n"
            ),
            "motor_control": (
                "PROGRAM motor_control\nVAR\n  start, stop, overload : BOOL;\n"
                "  motor, running : BOOL;\nEND_VAR\n"
                "  motor := (start OR motor) AND NOT stop AND NOT overload;\n"
                "  running := motor;\nEND_PROGRAM\n"
            ),
        }
    return {"examples": list(examples.keys()), "count": len(examples)}


def _parse_diagnostics(stderr: str) -> list:
    diags = []
    for line in stderr.split("\n"):
        m = re.match(r"(E\d{3}|W\d{3}|I\d{3}):\s*(.+)", line)
        if m:
            diags.append({"code": m.group(1), "message": m.group(2).strip()})
    return diags


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else PORT
    print(f"PLC Toolkit MCP Adapter starting on port {port}", flush=True)
    mcp.run(host="0.0.0.0", port=port)
