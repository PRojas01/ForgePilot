"""Modbus MCP Server — real implementation using pymodbus (from industrial-mcp)."""

import sys
sys.path.insert(0, str(__import__('pathlib').Path(__file__).resolve().parents[3] / "library"))

from library.adapters import ModbusAdapter
from library.server import MCPServer

server = MCPServer(name="forgepilot-modbus", port=8082)


@server.tool("modbus_connect")
async def modbus_connect(host: str = "localhost", port: int = 502, unit_id: int = 1, mode: str = "tcp"):
    """Connect to a Modbus device. Args: host, port, unit_id, mode (tcp|rtu)."""
    adapter = ModbusAdapter(host=host, port=port, unit_id=unit_id, mode=mode)
    ok = await adapter.connect()
    if ok:
        server.register_device(adapter)
    return {"connected": ok, "host": host, "port": port, "mode": mode}


@server.tool("modbus_read")
async def modbus_read(address: int, count: int = 1):
    """Read holding registers. Args: address (int, 0-based), count (int, default 1)."""
    for d in server._devices:
        if isinstance(d, ModbusAdapter):
            if count == 1:
                val = await d.read_register(address)
                return {"address": address, "value": val}
            vals = await d.read_registers(address, count)
            return {"address": address, "count": count, "values": vals}
    return {"error": "Not connected. Call modbus_connect first."}


@server.tool("modbus_write")
async def modbus_write(address: int, value: int):
    """Write a holding register. Args: address (int), value (int, 0-65535)."""
    for d in server._devices:
        if isinstance(d, ModbusAdapter):
            ok = await d.write_register(address, value)
            return {"address": address, "value": value, "written": ok}
    return {"error": "Not connected. Call modbus_connect first."}


@server.tool("modbus_read_coils")
async def modbus_read_coils(address: int, count: int = 1):
    """Read coil status. Args: address (int), count (int)."""
    for d in server._devices:
        if isinstance(d, ModbusAdapter):
            bits = await d.read_coils(address, count)
            return {"address": address, "values": bits}
    return {"error": "Not connected."}


@server.tool("modbus_read_input")
async def modbus_read_input(address: int, count: int = 1):
    """Read input registers. Args: address (int), count (int)."""
    for d in server._devices:
        if isinstance(d, ModbusAdapter):
            vals = await d.read_input_registers(address, count)
            return {"address": address, "values": vals}
    return {"error": "Not connected."}


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8082
    server.port = port
    print(f"Modbus MCP Server starting on port {server.port}", flush=True)
    server.run()
