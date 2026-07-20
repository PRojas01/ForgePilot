"""Per-request human approval token verification for industrial Modbus writes.

Fail-closed, timing-safe comparison — same pattern as
DevControl-v2/src/human-approval.ts.
"""

import hmac
import os

HUMAN_APPROVAL_TOKEN_ENV = "FORGEPILOT_HUMAN_APPROVAL_TOKEN"


def verify_human_approval_token(provided_token):
    expected_token = os.environ.get(HUMAN_APPROVAL_TOKEN_ENV, "")

    if not expected_token.strip():
        return {
            "ok": False,
            "reason": f"{HUMAN_APPROVAL_TOKEN_ENV} is not configured; per-request "
            "human approval for industrial writes is disabled (fail-closed).",
        }

    if not provided_token:
        return {
            "ok": False,
            "reason": "Human approval token is required for industrial write operations.",
        }

    if not hmac.compare_digest(provided_token, expected_token):
        return {"ok": False, "reason": "Human approval token is invalid."}

    return {"ok": True}
