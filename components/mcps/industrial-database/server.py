"""Industrial Database MCP Server — real implementation using influxdb-client."""

import sys
sys.path.insert(0, str(__import__('pathlib').Path(__file__).resolve().parents[3] / "library"))

from library.adapters import IndustrialDatabaseAdapter
from library.server import MCPServer

server = MCPServer(name="forgepilot-industrial-db", port=8085)


@server.tool("db_connect")
async def db_connect(host: str = "localhost", port: int = 8086, token: str = None, org: str = "forgepilot", bucket: str = "industrial_data"):
    """Connect to an InfluxDB instance. Args: host, port, token, org, bucket."""
    adapter = IndustrialDatabaseAdapter(host=host, port=port, token=token, org=org, bucket=bucket)
    ok = await adapter.connect()
    if ok:
        server.register_device(adapter)
    return {"connected": ok, "host": host, "port": port, "org": org, "bucket": bucket}


@server.tool("db_write_sensor")
async def db_write_sensor(sensor_id: str, value: float, unit: str = None):
    """Write a sensor reading. Args: sensor_id, value, unit (optional)."""
    for d in server._devices:
        if isinstance(d, IndustrialDatabaseAdapter):
            ok = await d.write_sensor(sensor_id, value, unit)
            return {"sensor_id": sensor_id, "value": value, "written": ok}
    return {"error": "Not connected. Call db_connect first."}


@server.tool("db_write_event")
async def db_write_event(event_type: str, message: str, severity: str = "info"):
    """Write an industrial event. Args: event_type, message, severity."""
    for d in server._devices:
        if isinstance(d, IndustrialDatabaseAdapter):
            ok = await d.write_event(event_type, message, severity)
            return {"event_type": event_type, "written": ok}
    return {"error": "Not connected."}


@server.tool("db_query")
async def db_query(query: str):
    """Run a Flux query. Args: query (Flux query string)."""
    for d in server._devices:
        if isinstance(d, IndustrialDatabaseAdapter):
            results = await d.query(query)
            return {"results": results}
    return {"error": "Not connected."}


@server.tool("db_get_recent")
async def db_get_recent(measurement: str = "sensor_data", field: str = "value", limit: int = 100):
    """Get recent data points. Args: measurement, field, limit."""
    for d in server._devices:
        if isinstance(d, IndustrialDatabaseAdapter):
            data = await d.get_recent(measurement, field, limit)
            return {"measurement": measurement, "field": field, "points": data}
    return {"error": "Not connected."}


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8085
    server.port = port
    print(f"Industrial Database MCP Server starting on port {server.port}", flush=True)
    server.run()
