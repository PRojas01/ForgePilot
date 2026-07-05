# Getting Started with ForgePilot

This guide walks you through your first ForgePilot deployment — from installing
the runtime to collecting data from a real or simulated industrial device.

## Prerequisites

- Linux machine (x86_64 or ARM64) with Python 3.10+, Node.js 18+, or Rust 1.70+
- Network access to your PLC, OPC UA server, or MQTT broker
- (Optional) Docker or Podman for containerised deployment

## Step 1 — Install the ForgePilot CLI

```bash
# Download the latest release
curl -fsSL https://forgepilot.io/install.sh | bash

# Verify installation
forgepilot --version
```

## Step 2 — Initialise a Project

Create a new ForgePilot project directory:

```bash
forgepilot init my-factory
cd my-factory
```

This creates the standard project layout:

```
my-factory/
├── forgepilot.json          # Main configuration
├── templates/               # Language-specific templates
├── hooks/                   # Custom hook scripts
├── data/                    # Local data store
└── logs/                    # Runtime logs
```

## Step 3 — Choose a Protocol Template

ForgePilot provides ready-to-run templates for each supported protocol:

- **OPC UA** — `templates/python/forgepilot-opcua.py`
- **MQTT Sensors** — `templates/python/forgepilot-mqtt-sensor.py`
- **Modbus TCP** — `templates/java/forgepilot-modbus.java`
- **S7 PLC** — `templates/rust/forgepilot-plc-monitor.rs`
- **Edge Gateway Bridge** — `templates/javascript/forgepilot-edge-gateway.js`

Copy the template that matches your device:

```bash
cp templates/python/forgepilot-opcua.py connectors/my-opcua-collector.py
```

## Step 4 — Configure the Connector

Open `connectors/my-opcua-collector.py` and set the following:

```python
CONFIG = {
    "endpoint": "opc.tcp://192.168.1.10:4840",
    "variables": [
        {"name": "Temperature", "node_id": "ns=2;s=PLC.Temperature"},
        {"name": "Pressure",   "node_id": "ns=2;s=PLC.Pressure"},
    ],
}
```

Update the `endpoint` URL to match your OPC UA server address and add the
variable NodeIds you want to collect.

## Step 5 — Run the Connector

```bash
cd my-factory
python connectors/my-opcua-collector.py
```

The collector will connect to the OPC UA server, subscribe to variable changes,
and append readings to a CSV file at `data/opcua_log.csv`.

## Step 6 — Verify Data is Flowing

Watch the CSV output update in real-time:

```bash
tail -f data/opcua_log.csv
```

Each row contains a timestamp followed by the latest value for each subscribed
variable.

## Step 7 — Add a Hook (Optional)

Create a hook to transform data before it is stored:

```bash
# hooks/to_celsius.py
def pre_write(ctx):
    if "Temperature" in ctx.data:
        ctx.data["Temperature_F"] = ctx.data["Temperature"] * 9/5 + 32
```

Register the hook in `forgepilot.json`:

```json
{
  "hooks": {
    "pre_write": ["hooks.to_celsius"]
  }
}
```

## Step 8 — Start the Edge Gateway

Deploy the full edge gateway to bridge data to MQTT:

```bash
node templates/javascript/forgepilot-edge-gateway.js
```

## Next Steps

- Read the [Industrial Protocols guide](industrial-protocols.md) for detailed
  configuration of each protocol.
- Explore the [Architecture document](../ARCHITECTURE.md) to understand the
  component model and hook lifecycle.
- See the MCP integration docs to connect AI agents to your factory data.
