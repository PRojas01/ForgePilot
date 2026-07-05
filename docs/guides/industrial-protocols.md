# Industrial Protocols Guide

ForgePilot supports five industrial communication protocols out of the box.
Below you will find configuration examples, connection parameters, and
best practices for each.

---

## OPC UA

The OPC UA (Unified Architecture) template provides secure, platform-independent
communication with modern PLCs and SCADA systems.

### Configuration Example

```python
CONFIG = {
    "endpoint": "opc.tcp://192.168.1.10:4840",
    "timeout": 10,
    "publish_interval": 500,        # Subscription interval in ms
    "security_mode": "SignAndEncrypt",
    "security_policy": "Basic256Sha256",
    "username": "forgepilot",
    "password": "changeme",
    "variables": [
        {"name": "Temperature", "node_id": "ns=2;s=PLC.Temperature"},
        {"name": "Pressure",   "node_id": "ns=2;s=PLC.Pressure"},
    ],
}
```

### Connection Notes
- Endpoints use the `opc.tcp://` scheme; HTTPS is not supported.
- Anonymous connections are permitted when `username` is empty.
- Security modes: `None`, `Sign`, `SignAndEncrypt`.
- NodeIds follow the format `ns={namespace};{idtype}={identifier}`.

---

## Modbus TCP

The Modbus TCP template communicates with industrial controllers over port 502.
It uses the jlibmodbus library internally.

### Configuration Example

```java
ModbusConfig cfg = new ModbusConfig(
    "192.168.1.50",    // host
    502,                // port
    3000,               // timeout ms
    3,                  // retries
    true,               // keepAlive
    new ProcessTag[] {
        new ProcessTag("ConveyorSpeed", 1, 0, 1, DataType.INT16),
        new ProcessTag("OvenTemp",      1, 1, 2, DataType.FLOAT),
        new ProcessTag("Pressure",      1, 3, 2, DataType.FLOAT),
        new ProcessTag("EmergencyStop", 1, 5, 1, DataType.BOOL),
    }
);
```

### Register Mapping

| Data Type | Registers | Encoding                         |
|-----------|-----------|----------------------------------|
| INT16     | 1         | Signed 16-bit (two's complement) |
| UINT16    | 1         | Unsigned 16-bit                  |
| INT32     | 2         | Big-endian, two's complement     |
| FLOAT     | 2         | IEEE 754 big-endian              |
| BOOL      | 1         | 0 = false, non-zero = true       |

### Best Practices
- Keep read blocks under 125 registers per request.
- Set a realistic timeout (2-5 seconds) for noisy industrial networks.
- Enable keepAlive to detect dropped TCP connections quickly.

---

## MQTT Sensor Ingestion

The MQTT template ingests JSON sensor payloads and stores them in InfluxDB.

### Configuration Example

```python
CONFIG = {
    "mqtt": {
        "broker": "192.168.1.20",
        "port": 1883,
        "topic": "factory/+/sensor/+",
        "qos": 1,
        "client_id": "forgepilot-mqtt",
    },
    "influxdb": {
        "url": "http://192.168.1.30:8086",
        "token": "forgepilot-token",
        "org": "forgepilot",
        "bucket": "sensor_data",
    },
}
```

### Expected Payload Format

```json
{
  "temperature": 23.5,
  "humidity": 61.2,
  "vibration": 0.04,
  "timestamp": "2026-07-05T10:30:00Z"
}
```

### Topic Convention
- Factory/zone/sensor/sensor-id
- Wildcards: `+` for single level, `#` for multi-level.
- MQTT QoS levels: 0 (fire-and-forget), 1 (at-least-once), 2 (exactly-once).

---

## S7 (Siemens PLC)

The Rust S7 template provides high-performance monitoring of Siemens S7
controllers using the snaps7/s7 library.

### Configuration Example

```rust
let tags = vec![
    PlcTag { name: "MachineState".into(), area: Area::DB, db_number: 1,
              start: 0, len: WordLen::Byte, unit: "".into() },
    PlcTag { name: "CycleCount".into(),  area: Area::DB, db_number: 1,
              start: 2, len: WordLen::Word, unit: "cycles".into() },
    PlcTag { name: "CycleTime".into(),   area: Area::DB, db_number: 1,
              start: 4, len: WordLen::DWord, unit: "ms".into() },
];

let monitor = PlcMonitor::new("192.168.1.100", 0, 2, tags, 500).unwrap();
```

### S7 Area Types

| Area              | Rust Constant         | Description          |
|-------------------|-----------------------|----------------------|
| Data Block        | `Area::DB`            | DB memory area       |
| Input             | `Area::Input`         | Process image inputs |
| Output            | `Area::Output`        | Process image outputs|
| Merker / Flags    | `Area::Flags`         | Bit memory           |
| Timer             | `Area::Timer`         | Timer cells          |
| Counter           | `Area::Counter`       | Counter cells        |

### Best Practices
- Use `WordLen::Byte` for booleans and byte values.
- Use `WordLen::Word` (2 bytes) for INT / UINT.
- Use `WordLen::DWord` (4 bytes) for DINT / REAL.
- Keep the rack and slot values aligned with your PLC hardware configuration.

---

## Edge Gateway Bridge

The JavaScript edge gateway bridges OPC UA to MQTT and provides an in-memory
cache for resilience.

### Configuration Example

```javascript
const CONFIG = {
  opcua: {
    endpoint: "opc.tcp://192.168.1.10:4840",
    variables: [
      { name: "Temperature", nodeId: "ns=2;s=PLC.Temperature" },
    ],
  },
  mqtt: {
    broker: "mqtt://192.168.1.20:1883",
    topicPrefix: "forgepilot/edge/",
  },
  cache: {
    maxEntries: 100,
    ttlMs: 60000,
  },
  pollIntervalMs: 1000,
  maxReconnectDelay: 30000,
};
```

### Reconnection Behaviour
- Exponential backoff starting at 1 second, doubling up to `maxReconnectDelay`.
- OPC UA and MQTT reconnections are independent.
- Cached values are served when OPC UA reads fail.

### Performance Guidance
- Poll intervals below 100 ms are not recommended for OPC UA.
- MQTT QoS 1 with retained messages ensures last-known values survive restarts.
- For high-frequency data (>100 Hz), use the Rust S7 template instead.
