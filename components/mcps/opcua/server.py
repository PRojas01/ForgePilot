"""OPC UA MCP Server — real implementation using asyncua (from industrial-mcp)."""

import sys
import json
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "library"))

from library.adapters import OPCUAAdapter
from library.server import MCPServer

server = MCPServer(name="forgepilot-opcua", port=8081)


@server.tool("opcua_connect")
async def opcua_connect(endpoint: str = "opc.tcp://localhost:4840", username: str = None, password: str = None):
    """Connect to an OPC UA server. Returns connection status."""
    adapter = OPCUAAdapter(endpoint=endpoint, username=username, password=password)
    ok = await adapter.connect()
    if ok:
        server.register_device(adapter)
    return {"connected": ok, "endpoint": endpoint}


@server.tool("opcua_read")
async def opcua_read(node_id: str):
    """Read a value from an OPC UA node. Args: node_id (str) — e.g. ns=2;i=1001."""
    for d in server._devices:
        if isinstance(d, OPCUAAdapter):
            val = await d.read(node_id)
            return {"node_id": node_id, "value": str(val) if val is not None else None}
    return {"error": "Not connected. Call opcua_connect first."}


@server.tool("opcua_write")
async def opcua_write(node_id: str, value):
    """Write a value to an OPC UA node. Args: node_id (str), value (any)."""
    for d in server._devices:
        if isinstance(d, OPCUAAdapter):
            ok = await d.write(node_id, value)
            return {"node_id": node_id, "value": value, "written": ok}
    return {"error": "Not connected. Call opcua_connect first."}


@server.tool("opcua_browse")
async def opcua_browse(node_id: str = None):
    """Browse OPC UA node hierarchy. Args: node_id (str, optional) — root if omitted."""
    for d in server._devices:
        if isinstance(d, OPCUAAdapter):
            nodes = await d.browse(node_id)
            return {"nodes": nodes}
    return {"error": "Not connected. Call opcua_connect first."}


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8081
    server.port = port
    print(f"OPC UA MCP Server starting on port {server.port}", flush=True)
    server.run()
