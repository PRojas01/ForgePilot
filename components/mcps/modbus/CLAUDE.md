# Modbus MCP Server

## Protocol
Modbus TCP — request-response industrial protocol. Uses `modbus-serial` to read/write coils, discrete inputs, holding registers, and input registers.

## Tools Provided
- `modbus_read_coils` — read 0xxxx coils (digital outputs)
- `modbus_read_discrete_inputs` — read 1xxxx discrete inputs
- `modbus_read_holding_registers` — read 4xxxx holding registers (16-bit)
- `modbus_read_input_registers` — read 3xxxx input registers
- `modbus_write_coil` — write a single coil
- `modbus_write_register` — write a single holding register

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
