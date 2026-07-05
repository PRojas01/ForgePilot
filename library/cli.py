import asyncio
import sys
from typing import Optional

import click

from library import MCPServer, __version__
from library.logger import get_logger

logger = get_logger("forgepilot.cli")


@click.group()
@click.version_option(version=__version__, prog_name="forgepilot-mcp")
def cli():
    """ForgePilot MCP - AI-Powered Industrial Process Automation.


    Protocol adapters: Modbus TCP/RTU, OPC UA, MQTT, Siemens S7, InfluxDB.

    Documentation: https://github.com/forgepilot/forgepilot
    """


@cli.command()
@click.option("--host", "-h", default="0.0.0.0", help="Host to bind to")
@click.option("--port", "-p", default=8080, type=int, help="Port to listen on")
@click.option("--config", "-c", type=click.Path(exists=True), help="Path to config file")
@click.option("--demo", is_flag=True, help="Run in demo mode with simulated devices")
@click.option("--protocol", type=click.Choice(["modbus", "opcua", "mqtt", "s7"]),
              help="Protocol to serve")
def serve(host: str, port: int, config: Optional[str], demo: bool, protocol: Optional[str]):
    """Start the ForgePilot MCP server."""
    server = MCPServer(name="forgepilot", host=host, port=port)

    if demo:
        _register_demo_tools(server)
    elif protocol:
        _register_protocol_tools(server, protocol)

    click.echo(f" ForgePilot MCP starting at http://{host}:{port}")
    click.echo(f" API docs at http://{host}:{port}/docs")
    server.run()


@cli.command()
@click.argument("protocol", type=click.Choice(["modbus", "opcua", "mqtt", "s7"]))
@click.argument("address")
@click.option("--port", "-p", default=None, type=int, help="Port number")
@click.option("--timeout", "-t", default=5, type=int, help="Connection timeout in seconds")
def ping(protocol: str, address: str, port: Optional[int], timeout: int):
    """Test connection to an industrial device."""
    click.echo(f" Testing connection to {protocol.upper()} device at {address}")

    async def test():
        if protocol == "modbus":
            from library.adapters import ModbusAdapter
            adapter = ModbusAdapter(host=address, port=port or 502)
        elif protocol == "opcua":
            from library.adapters import OPCUAAdapter
            adapter = OPCUAAdapter(endpoint=address)
        elif protocol == "mqtt":
            from library.adapters import MQTTAdapter
            adapter = MQTTAdapter(host=address, port=port or 1883)
        elif protocol == "s7":
            from library.adapters import S7Adapter
            adapter = S7Adapter(host=address, port=port or 102)

        try:
            result = await asyncio.wait_for(adapter.connect(), timeout=timeout)
            if result:
                click.echo(" Connection successful!")
                await adapter.disconnect()
                return True
            click.echo(" Connection failed")
            return False
        except asyncio.TimeoutError:
            click.echo(f" Connection timed out after {timeout}s")
            return False
        except Exception as e:
            click.echo(f" Error: {e}")
            return False

    success = asyncio.run(test())
    sys.exit(0 if success else 1)


@cli.command("list-tools")
@click.option("--server", "-s", default="http://localhost:8080", help="MCP server URL")
def list_tools(server: str):
    """List all tools available on an MCP server."""
    import httpx
    try:
        response = httpx.get(f"{server}/mcp/tools", timeout=10)
        response.raise_for_status()
        tools = response.json()
        click.echo(f"Found {len(tools)} tools:")
        for tool in tools:
            click.echo(f"  {tool.get('name', 'unknown')}: {tool.get('description', '')}")
    except Exception as e:
        click.echo(f"Error: {e}")
        sys.exit(1)


def _register_demo_tools(server: MCPServer):
    import random

    @server.tool("get_pump_temperature")
    async def get_pump_temperature():
        return {"device": "pump_1", "temperature": round(45 + random.uniform(-5, 10), 1), "unit": "celsius", "status": "normal"}

    @server.tool("get_conveyor_speed")
    async def get_conveyor_speed():
        return {"device": "conveyor_main", "speed": round(1.5 + random.uniform(-0.2, 0.2), 2), "unit": "m/s", "status": "running"}

    @server.tool("diagnose_system")
    async def diagnose_system():
        return {"overall_status": "healthy", "devices_online": 12, "last_maintenance": "2026-01-15"}

    @server.tool("get_production_stats")
    async def get_production_stats():
        return {"parts_produced": 15420, "defect_rate": 0.023, "oee": 0.87}

    click.echo(" Demo mode: simulated devices active")


def _register_protocol_tools(server: MCPServer, protocol: str):
    @server.tool(f"{protocol}_read")
    async def protocol_read(address: str):
        return {"protocol": protocol, "address": address, "value": None, "note": f"Connect to a {protocol} device first"}

    @server.tool(f"{protocol}_write")
    async def protocol_write(address: str, value: str):
        return {"protocol": protocol, "address": address, "value": value, "written": False, "note": f"Connect to a {protocol} device first"}

    click.echo(f" {protocol.upper()} mode: tools registered (connect to device to use)")


def main():
    cli()


if __name__ == "__main__":
    main()
