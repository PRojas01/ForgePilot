# Siemens S7 MCP Server

## Protocol
Siemens S7 — proprietary PLC communication protocol (ISO over TCP). Uses `node-snap7` (or `s7`) to connect to Siemens S7-300/400/1200/1500 controllers and read/write data blocks, markers, inputs, and outputs.

## Tools Provided
- `s7_read_di` — read data block (DB) bytes
- `s7_read_marker` — read marker (M) area
- `s7_read_input` — read process input (I) area
- `s7_read_output` — read process output (Q) area
- `s7_write_db` — write bytes to a data block

## Configuration
- `host`: PLC IP address
- `rack`: rack number (default 0)
- `slot`: slot number (default 2)
- `timeout`: connection timeout in ms
- `localTSAP` / `remoteTSAP`: optional TSAP override

## Example Usage
```json
{
  "tool": "s7_read_db",
  "params": { "dbNumber": 1, "start": 0, "size": 10 }
}
```
