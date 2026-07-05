"""Tests for all protocol adapters."""
import importlib.util

import pytest
from unittest.mock import AsyncMock, MagicMock, patch, PropertyMock


def _requires(module: str):
    return pytest.mark.skipif(
        importlib.util.find_spec(module) is None,
        reason=f"{module} not installed",
    )


requires_pymodbus = _requires("pymodbus")
requires_asyncua = _requires("asyncua")
requires_paho = _requires("paho")
requires_snap7 = _requires("snap7")
requires_influxdb = _requires("influxdb_client")


# ── Base Adapter tests ─────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_base_adapter_connect_disconnect():
    from library.adapters.base import BaseAdapter

    class ConcreteAdapter(BaseAdapter):
        @property
        def protocol_name(self) -> str:
            return "test"
        async def connect(self) -> bool:
            self._connected = True
            return True
        async def disconnect(self) -> None:
            self._connected = False
        async def read(self, address):
            return None
        async def write(self, address, value):
            return False

    adapter = ConcreteAdapter("localhost", 9999, "test-device")
    assert adapter.host == "localhost"
    assert adapter.port == 9999
    assert adapter.device_name == "test-device"
    assert adapter.protocol_name == "test"
    assert not adapter._connected

    result = await adapter.connect()
    assert result is True
    assert adapter._connected

    await adapter.disconnect()
    assert not adapter._connected


def test_device_info():
    from library.adapters.base import DeviceInfo
    info = DeviceInfo(name="dev1", protocol="modbus", host="10.0.0.1", port=502)
    assert info.name == "dev1"
    assert info.protocol == "modbus"
    assert not info.connected
    assert info.metadata == {}


# ── Modbus adapter tests ───────────────────────────────────────────────────

@requires_pymodbus
@pytest.mark.asyncio
async def test_modbus_adapter_init():
    from library.adapters.modbus import ModbusAdapter
    adapter = ModbusAdapter("192.168.1.1", 502, "test-modbus", unit_id=2, mode="tcp")
    assert adapter.protocol_name == "modbus-tcp"
    assert adapter.unit_id == 2
    assert adapter.mode == "tcp"
    assert adapter._client is None


@requires_pymodbus
@pytest.mark.asyncio
async def test_modbus_adapter_connect_failure():
    from library.adapters.modbus import ModbusAdapter
    adapter = ModbusAdapter("192.168.1.1", 502, "test-modbus")
    assert adapter.protocol_name == "modbus-tcp"
    result = await adapter.connect()
    assert result is False


@requires_pymodbus
@pytest.mark.asyncio
async def test_modbus_read_write_not_connected():
    from library.adapters.modbus import ModbusAdapter
    adapter = ModbusAdapter("192.168.1.1", 502, "test-modbus")
    result = await adapter.read("holding_40001")
    assert result is None
    result = await adapter.write("holding_40001", 42)
    assert result is False


@requires_pymodbus
@pytest.mark.asyncio
async def test_modbus_disconnect_not_connected():
    from library.adapters.modbus import ModbusAdapter
    adapter = ModbusAdapter("192.168.1.1", 502, "test-modbus")
    await adapter.disconnect()
    assert not adapter._connected


# ── OPC UA adapter tests ───────────────────────────────────────────────────

@requires_asyncua
@pytest.mark.asyncio
async def test_opcua_adapter_init():
    from library.adapters.opcua import OPCUAAdapter
    adapter = OPCUAAdapter("opc.tcp://localhost:4840", device_name="test-opcua")
    assert adapter.protocol_name == "opcua"
    assert adapter.endpoint == "opc.tcp://localhost:4840"


@requires_asyncua
@pytest.mark.asyncio
async def test_opcua_adapter_connect_failure():
    from library.adapters.opcua import OPCUAAdapter
    adapter = OPCUAAdapter("opc.tcp://localhost:4840", device_name="test-opcua")
    result = await adapter.connect()
    assert result is False
    assert not adapter._connected


@requires_asyncua
@pytest.mark.asyncio
async def test_opcua_read_write_not_connected():
    from library.adapters.opcua import OPCUAAdapter
    adapter = OPCUAAdapter("opc.tcp://localhost:4840", device_name="test-opcua")
    result = await adapter.read("ns=2;s=test")
    assert result is None
    result = await adapter.write("ns=2;s=test", 42)
    assert result is False


@requires_asyncua
@pytest.mark.asyncio
async def test_opcua_browse_not_connected():
    from library.adapters.opcua import OPCUAAdapter
    adapter = OPCUAAdapter("opc.tcp://localhost:4840", device_name="test-opcua")
    result = await adapter.browse()
    assert result == []


@requires_asyncua
@pytest.mark.asyncio
async def test_opcua_get_node_info_not_connected():
    from library.adapters.opcua import OPCUAAdapter
    adapter = OPCUAAdapter("opc.tcp://localhost:4840", device_name="test-opcua")
    result = await adapter.get_node_info("ns=2;s=test")
    assert result is None


# ── MQTT adapter tests ─────────────────────────────────────────────────────

@requires_paho
@pytest.mark.asyncio
async def test_mqtt_adapter_init():
    from library.adapters.mqtt import MQTTAdapter
    adapter = MQTTAdapter("localhost", 1883, "test-mqtt")
    assert adapter.protocol_name == "mqtt"
    assert adapter.client_id.startswith("forgepilot-")


@requires_paho
@pytest.mark.asyncio
async def test_mqtt_get_value_before_subscription():
    from library.adapters.mqtt import MQTTAdapter
    adapter = MQTTAdapter("localhost", 1883, "test-mqtt")
    assert adapter.get_value("test/topic") is None
    assert adapter.get_all_values() == {}


@requires_paho
@pytest.mark.asyncio
async def test_mqtt_subscribe_fails_without_connection():
    from library.adapters.mqtt import MQTTAdapter
    adapter = MQTTAdapter("localhost", 1883, "test-mqtt")
    result = await adapter.subscribe("test/topic")
    assert result is False


@requires_paho
@pytest.mark.asyncio
async def test_mqtt_publish_fails_without_connection():
    from library.adapters.mqtt import MQTTAdapter
    adapter = MQTTAdapter("localhost", 1883, "test-mqtt")
    result = await adapter.publish("test/topic", "hello")
    assert result is False


@requires_paho
@pytest.mark.asyncio
async def test_mqtt_read_write_not_connected():
    from library.adapters.mqtt import MQTTAdapter
    adapter = MQTTAdapter("localhost", 1883, "test-mqtt")
    result = await adapter.read("test/topic")
    assert result is None
    result = await adapter.write("test/topic", 42)
    assert result is False


# ── S7 adapter tests ───────────────────────────────────────────────────────

@requires_snap7
@pytest.mark.asyncio
async def test_s7_adapter_init():
    from library.adapters.s7 import S7Adapter
    adapter = S7Adapter("192.168.0.1", 102, "test-s7", rack=0, slot=2)
    assert adapter.protocol_name == "s7"
    assert adapter.rack == 0
    assert adapter.slot == 2
    assert adapter.db_number == 1


@requires_snap7
@pytest.mark.asyncio
async def test_s7_adapter_str():
    from library.adapters.s7 import S7Adapter
    adapter = S7Adapter("192.168.0.1", 102, "test-s7", rack=0, slot=2)
    assert "s7://" in str(adapter)
    assert "192.168.0.1" in str(adapter)


@requires_snap7
@pytest.mark.asyncio
async def test_s7_read_write_not_connected():
    from library.adapters.s7 import S7Adapter
    adapter = S7Adapter("192.168.0.1", 102, "test-s7")
    result = await adapter.read("db.0")
    assert result is None
    result = await adapter.write("db.0", 42)
    assert result is False


@requires_snap7
@pytest.mark.asyncio
async def test_s7_read_db_not_connected():
    from library.adapters.s7 import S7Adapter
    adapter = S7Adapter("192.168.0.1", 102, "test-s7")
    result = await adapter.read_db(1, 0, 4)
    assert result is None


@requires_snap7
@pytest.mark.asyncio
async def test_s7_write_db_not_connected():
    from library.adapters.s7 import S7Adapter
    adapter = S7Adapter("192.168.0.1", 102, "test-s7")
    result = await adapter.write_db(1, 0, b'\x00\x00\x00\x00')
    assert result is False


# ── Database adapter tests ──────────────────────────────────────────────────

@requires_influxdb
@pytest.mark.asyncio
async def test_database_adapter_init():
    from library.adapters.database import IndustrialDatabaseAdapter
    adapter = IndustrialDatabaseAdapter(
        "localhost", 8086, "test-db", token="test-token", org="test-org"
    )
    assert adapter.protocol_name == "influxdb"
    assert adapter.org == "test-org"
    assert adapter.bucket == "industrial_data"


@requires_influxdb
@pytest.mark.asyncio
async def test_database_adapter_connect_failure():
    from library.adapters.database import IndustrialDatabaseAdapter
    adapter = IndustrialDatabaseAdapter(
        "localhost", 8086, "test-db", token="test-token", org="test-org"
    )
    result = await adapter.connect()
    assert result is False
    assert not adapter._connected


@requires_influxdb
@pytest.mark.asyncio
async def test_database_read_write_not_connected():
    from library.adapters.database import IndustrialDatabaseAdapter
    adapter = IndustrialDatabaseAdapter(
        "localhost", 8086, "test-db", token="test-token", org="test-org"
    )
    result = await adapter.read("from(bucket:\"test\")")
    assert result is None
    result = await adapter.write("sensor_data", 42)
    assert result is False


@requires_influxdb
@pytest.mark.asyncio
async def test_database_write_raw_not_connected():
    from library.adapters.database import IndustrialDatabaseAdapter
    adapter = IndustrialDatabaseAdapter("localhost", 8086, "test-db")
    result = await adapter.write_raw("sensor_data", "temp", 25.5)
    assert result is False


@requires_influxdb
@pytest.mark.asyncio
async def test_database_write_sensor_not_connected():
    from library.adapters.database import IndustrialDatabaseAdapter
    adapter = IndustrialDatabaseAdapter("localhost", 8086, "test-db")
    result = await adapter.write_sensor("temp-01", 25.5)
    assert result is False


# ── MCPServer tests ─────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_mcp_server_init():
    from library.server import MCPServer
    server = MCPServer("test-server")
    assert server.name == "test-server"
    assert len(server._tools) == 0
    assert len(server._tool_definitions) == 0


@pytest.mark.asyncio
async def test_mcp_server_tool_registration():
    from library.server import MCPServer
    server = MCPServer("test-server")

    @server.tool(name="test_tool")
    async def test_tool(ctx, arg1: str):
        return f"Hello {arg1}"

    assert len(server._tools) == 1
    assert "test_tool" in server._tools
    assert "test_tool" in server._tool_definitions
    assert server._tool_definitions["test_tool"].name == "test_tool"


@pytest.mark.asyncio
async def test_mcp_server_multiple_tools():
    from library.server import MCPServer
    server = MCPServer("test-server")

    @server.tool(name="tool_a")
    async def tool_a(ctx):
        return "A"

    @server.tool(name="tool_b")
    async def tool_b(ctx, x: int):
        return x * 2

    assert len(server._tools) == 2
    assert "tool_a" in server._tools
    assert "tool_b" in server._tools


def test_mcp_server_register_device():
    from library.server import MCPServer
    from library.adapters.base import BaseAdapter

    class FakeDevice(BaseAdapter):
        @property
        def protocol_name(self): return "fake"
        async def connect(self): return True
        async def disconnect(self): pass
        async def read(self, a): return None
        async def write(self, a, v): return False

    server = MCPServer("test-server")
    device = FakeDevice("localhost", 9999, "fake-dev")
    server.register_device(device)
    assert len(server._devices) == 1


def test_mcp_server_register_resource():
    from library.server import MCPServer
    server = MCPServer("test-server")
    server.register_resource("opcua://plc1/temperature", "Temp Sensor", "Temperature reading")
    assert "opcua://plc1/temperature" in server._resources
    assert server._resources["opcua://plc1/temperature"]["name"] == "Temp Sensor"


def test_mcp_server_health():
    from library.server import MCPServer
    server = MCPServer("test-server")
    assert server._app.title == "ForgePilot MCP - test-server"
    assert "/health" in [r.path for r in server._app.routes]
