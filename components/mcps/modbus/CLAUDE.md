# Modbus MCP Server

## Protocol
Modbus TCP — request-response industrial protocol. Uses `modbus-serial` to read/write coils, discrete inputs, holding registers, and input registers.

## Tools Provided
- `modbus_connect` — establish connection to Modbus TCP device
- `modbus_read` — read holding registers (generic read by address + length)
- `modbus_write` — write holding registers
- `modbus_read_coils` — read 0xxxx coils (digital outputs)
- `modbus_read_input` — read 1xxxx discrete inputs

## Configuration
- `host`: Modbus TCP device IP (default `localhost`)
- `port`: 502 (default Modbus TCP port)
- `unitId`: slave/unit identifier (1-247)
- `timeout`: ms before connection timeout

## Example Usage
```json
{
  "tool": "modbus_read_holding_registers",
  "params": { "address": 0, "length": 10 }
}
```
