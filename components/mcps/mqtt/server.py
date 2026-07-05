"""MQTT MCP Server — real implementation using paho-mqtt (from industrial-mcp)."""

import sys
sys.path.insert(0, str(__import__('pathlib').Path(__file__).resolve().parents[3] / "library"))

from library.adapters import MQTTAdapter
from library.server import MCPServer

server = MCPServer(name="forgepilot-mqtt", port=8083)


@server.tool("mqtt_connect")
async def mqtt_connect(host: str = "localhost", port: int = 1883, client_id: str = None, username: str = None, password: str = None):
    """Connect to an MQTT broker. Args: host, port, client_id, username, password."""
    adapter = MQTTAdapter(host=host, port=port, client_id=client_id, username=username, password=password)
    ok = await adapter.connect()
    if ok:
        server.register_device(adapter)
    return {"connected": ok, "host": host, "port": port}


@server.tool("mqtt_subscribe")
async def mqtt_subscribe(topic: str, qos: int = 0):
    """Subscribe to an MQTT topic. Args: topic (str), qos (int 0-2)."""
    for d in server._devices:
        if isinstance(d, MQTTAdapter):
            ok = await d.subscribe(topic, qos=qos)
            return {"topic": topic, "subscribed": ok}
    return {"error": "Not connected. Call mqtt_connect first."}


@server.tool("mqtt_publish")
async def mqtt_publish(topic: str, payload: str, qos: int = 0):
    """Publish a message to an MQTT topic. Args: topic (str), payload (str), qos (int)."""
    for d in server._devices:
        if isinstance(d, MQTTAdapter):
            ok = await d.publish(topic, payload, qos)
            return {"topic": topic, "published": ok}
    return {"error": "Not connected. Call mqtt_connect first."}


@server.tool("mqtt_get_value")
async def mqtt_get_value(topic: str):
    """Get latest value from a subscribed topic. Args: topic (str)."""
    for d in server._devices:
        if isinstance(d, MQTTAdapter):
            val = d.get_value(topic)
            return {"topic": topic, "value": val}
    return {"error": "Not connected."}


@server.tool("mqtt_list_values")
async def mqtt_list_values():
    """List all stored MQTT topic values."""
    for d in server._devices:
        if isinstance(d, MQTTAdapter):
            return {"values": d.get_all_values()}
    return {"error": "Not connected."}


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8083
    server.port = port
    print(f"MQTT MCP Server starting on port {server.port}", flush=True)
    server.run()
