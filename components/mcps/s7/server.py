"""Siemens S7 MCP Server — real implementation using python-snap7."""

import os
import sys
sys.path.insert(0, str(__import__('pathlib').Path(__file__).resolve().parents[3] / "library"))

from library.adapters import S7Adapter
from library.server import MCPServer

_WRITE_ENABLED = os.environ.get("FORGEPILOT_WRITE_ENABLED", "0") == "1"
_HOST_ALLOWLIST = [h.strip() for h in os.environ.get("FORGEPILOT_HOST_ALLOWLIST", "").split(",") if h.strip()]
_SIMULATION = os.environ.get("FORGEPILOT_SIMULATION", "1") == "1"

server = MCPServer(name="forgepilot-s7", port=8084)


def _check_host(host):
    if not _HOST_ALLOWLIST:
        return {"error": "No FORGEPILOT_HOST_ALLOWLIST configured. Connection blocked."}
    for entry in _HOST_ALLOWLIST:
        if host == entry.split(":")[0]:
            return None
    return {"error": f"Host '{host}' not in FORGEPILOT_HOST_ALLOWLIST."}


def _check_write():
    if not _WRITE_ENABLED:
        return {"error": "Write operations disabled. Set FORGEPILOT_WRITE_ENABLED=1 to enable."}
    return None


@server.tool("s7_connect")
async def s7_connect(host: str = "192.168.0.1", rack: int = 0, slot: int = 2, db_number: int = 1):
    """Connect to a Siemens S7 PLC. Args: host, rack, slot, db_number."""
    err = _check_host(host)
    if err: return err
    if _SIMULATION:
        return {"connected": True, "host": host, "rack": rack, "slot": slot, "simulation": True}
    adapter = S7Adapter(host=host, rack=rack, slot=slot, db_number=db_number)
    ok = await adapter.connect()
    if ok:
        server.register_device(adapter)
    return {"connected": ok, "host": host, "rack": rack, "slot": slot}


@server.tool("s7_read_db")
async def s7_read_db(db_number: int = None, start: int = 0, size: int = 4):
    """Read bytes from a DB. Args: db_number (int), start (int), size (int, bytes)."""
    for d in server._devices:
        if isinstance(d, S7Adapter):
            data = await d.read_db(db_number, start, size)
            if data:
                return {"db": db_number or d.db_number, "start": start, "size": size, "data": list(data), "hex": data.hex()}
            return {"error": "Read failed"}
    return {"error": "Not connected. Call s7_connect first."}


@server.tool("s7_read_int")
async def s7_read_int(db_number: int, start: int):
    """Read a 16-bit integer from a DB. Args: db_number, start."""
    for d in server._devices:
        if isinstance(d, S7Adapter):
            val = await d.read_int(db_number, start)
            return {"db": db_number, "start": start, "value": val, "type": "int"}
    return {"error": "Not connected."}


@server.tool("s7_read_real")
async def s7_read_real(db_number: int, start: int):
    """Read a 32-bit real/float from a DB. Args: db_number, start."""
    for d in server._devices:
        if isinstance(d, S7Adapter):
            val = await d.read_real(db_number, start)
            return {"db": db_number, "start": start, "value": val, "type": "real"}
    return {"error": "Not connected."}


@server.tool("s7_read_bit")
async def s7_read_bit(area: str, byte_addr: int, bit: int):
    """Read a single bit. Args: area (db|input|output|merker), byte_addr, bit."""
    for d in server._devices:
        if isinstance(d, S7Adapter):
            area_code = S7Adapter.AREA_MAP.get(area)
            if area_code is None:
                return {"error": f"Unknown area: {area}"}
            val = await d.read_bit(area_code, byte_addr, bit)
            return {"area": area, "byte": byte_addr, "bit": bit, "value": val}
    return {"error": "Not connected."}


@server.tool("s7_write_db")
async def s7_write_db(db_number: int, start: int, hex_data: str):
    """Write bytes to a DB. Args: db_number, start, hex_data (hex string, e.g. '0001')."""
    err = _check_write()
    if err: return err
    if _SIMULATION:
        return {"db": db_number, "start": start, "written": True, "simulation": True}
    for d in server._devices:
        if isinstance(d, S7Adapter):
            data = bytes.fromhex(hex_data)
            ok = await d.write_db(db_number, start, data)
            return {"db": db_number, "start": start, "written": ok}
    return {"error": "Not connected."}


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8084
    server.port = port
    print(f"S7 MCP Server starting on port {server.port}", flush=True)
    server.run()
