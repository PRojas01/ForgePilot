# Protocol Connection Settings

Default connection parameters for industrial communication protocols used by ForgePilot loops.

## Protocols
- **OPC UA**: Discovery URL, security policy, auth mode
- **Modbus TCP**: Host, port, unit ID, retry strategy
- **MQTT**: Broker URL, TLS, topics (telemetry, command, alert)
- **S7**: PLC IP, rack/slot, DB numbers
- **Industrial DB**: Database connection for historian / tag archive

## Usage
Referenced by data-collection loops. Each loop may override these defaults per connection.
