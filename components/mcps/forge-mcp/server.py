"""Forge MCP Adapter — HTTP proxy to FoundryNet Forge v1 API.

Adapted from github.com/FoundryNet/forge-mcp (mcp_server.py).
Uses FastMCP pattern with httpx for HTTP transport to Forge API.
"""

import os
import sys

import httpx
from fastmcp import FastMCP

mcp = FastMCP("forgepilot-forge")

FORGE_BASE_URL = os.environ.get("FORGE_BASE_URL", "https://forge.foundrynet.io").rstrip("/")
FOUNDRYNET_API_KEY = os.environ.get("FOUNDRYNET_API_KEY", "")
PORT = int(os.environ.get("PORT", "8090"))


def _headers() -> dict:
    return {
        "Authorization": f"Bearer {FOUNDRYNET_API_KEY}",
        "Content-Type": "application/json",
        "User-Agent": "ForgePilot-Forge/1.0",
    }


async def _call_forge(method: str, path: str, body: dict = None, params: dict = None) -> dict:
    url = f"{FORGE_BASE_URL}{path}"
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            r = await client.request(method, url, headers=_headers(), json=body, params=params)
        if r.status_code >= 400:
            return {"error": f"forge_{r.status_code}", "detail": r.text[:500]}
        return r.json()
    except Exception as e:
        return {"error": "network", "detail": str(e)}


@mcp.tool
async def identify_machine(oem: str, model: str, serial: str, site: str = None, metadata: dict = None) -> dict:
    """Provision or retrieve a persistent on-chain identity (mint_id) for any industrial machine."""
    body = {"oem": oem, "model": model, "serial": serial}
    if site: body["site"] = site
    if metadata: body["metadata"] = metadata
    return await _call_forge("POST", "/v1/identify", body=body)


@mcp.tool
async def normalize_telemetry(data: dict, machine_id: str = None, oem: str = None, model: str = None, serial: str = None, site: str = None) -> dict:
    """Translate raw machine telemetry into canonical FCS data."""
    body = {"data": data}
    if machine_id: body["machine_id"] = machine_id
    if oem: body["oem"] = oem
    if model: body["model"] = model
    if serial: body["serial"] = serial
    if site: body["site"] = site
    return await _call_forge("POST", "/v1/normalize", body=body)


@mcp.tool
async def query_machine_history(mint_id: str, from_dt: str = None, to_dt: str = None, fields: str = None, limit: int = 100, summary: bool = False) -> dict:
    """Retrieve operational history for an identified machine."""
    params = {"limit": limit, "summary": str(summary).lower()}
    if from_dt: params["from"] = from_dt
    if to_dt: params["to"] = to_dt
    if fields: params["fields"] = fields
    return await _call_forge("GET", f"/v1/history/{mint_id}", params=params)


@mcp.tool
async def create_automation(mint_id: str, instruction: str) -> dict:
    """Set up automated monitoring using natural language."""
    return await _call_forge("POST", "/v1/triggers/natural", body={"machine_id": mint_id, "instruction": instruction})


@mcp.tool
async def activate_automation(machine_id: str, name: str, condition: dict, actions: list, enabled: bool = True) -> dict:
    """Activate a parsed automation trigger."""
    return await _call_forge("POST", "/v1/triggers", body={"machine_id": machine_id, "name": name, "condition": condition, "actions": actions, "enabled": enabled})


@mcp.tool
async def list_automations(machine_id: str) -> dict:
    """List active automations for one machine."""
    return await _call_forge("GET", "/v1/triggers", params={"machine_id": machine_id})


@mcp.tool
async def disable_automation(trigger_id: str) -> dict:
    """Pause an automation without deleting it."""
    return await _call_forge("PATCH", f"/v1/triggers/{trigger_id}", body={"enabled": False})


@mcp.tool
async def delete_automation(trigger_id: str) -> dict:
    """Soft-delete a trigger (30-day recovery window)."""
    return await _call_forge("DELETE", f"/v1/triggers/{trigger_id}")


@mcp.tool
async def restore_automation(trigger_id: str) -> dict:
    """Restore a soft-deleted trigger."""
    return await _call_forge("PATCH", f"/v1/triggers/{trigger_id}/restore")


@mcp.tool
async def query_webhook_history(trigger_id: str, limit: int = 10) -> dict:
    """Show webhook delivery history for a trigger."""
    return await _call_forge("GET", f"/v1/triggers/{trigger_id}/executions", params={"limit": limit})


@mcp.tool
async def verify_on_chain(mint_id: str = None, payload: dict = None, batch: bool = False) -> dict:
    """Anchor data on Solana mainnet via MINT relay."""
    if batch:
        if not mint_id:
            return {"error": "bad_request", "detail": "batch=true requires mint_id"}
        return await _call_forge("POST", "/v1/settle", body={"mint_id": mint_id}, params={"batch": "true"})
    if payload is None:
        return {"error": "bad_request", "detail": "batch=false requires payload"}
    return await _call_forge("POST", "/v1/settle", body=payload)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else PORT
    print(f"Forge MCP Adapter starting on port {port}", flush=True)
    mcp.run(host="0.0.0.0", port=port)
