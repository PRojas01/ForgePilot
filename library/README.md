# ForgePilot Library

Real protocol adapter implementations extracted from open-source industrial MCP projects.

## Source Repositories

- **industrial-mcp** (xiao98/EdgeAI-MCP) — Base adapter pattern, Modbus, OPC UA, MQTT
- **python-snap7** — Siemens S7 adapter
- **influxdb-client** — Industrial time-series database adapter

## Usage

```bash
pip install -r requirements.txt
python -m library.cli serve --demo
python -m library.cli serve --protocol modbus
python -m library.cli ping opcua opc.tcp://192.168.1.100:4840
```

## Protocol Adapters

| Adapter | Protocol | Library | Source |
|---------|----------|---------|--------|
| ModbusAdapter | Modbus TCP/RTU | pymodbus | industrial-mcp |
| OPCUAAdapter | OPC UA | asyncua | industrial-mcp |
| MQTTAdapter | MQTT | paho-mqtt | industrial-mcp |
| S7Adapter | Siemens S7 | python-snap7 | adapted from industrial-mcp pattern |
| IndustrialDatabaseAdapter | InfluxDB | influxdb-client | adapted from industrial-mcp pattern |
