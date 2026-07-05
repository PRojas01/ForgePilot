# Siemens S7 MCP Server

## Protocol
Siemens S7 — proprietary PLC communication protocol (ISO over TCP). Uses `node-snap7` (or `s7`) to connect to Siemens S7-300/400/1200/1500 controllers and read/write data blocks, markers, inputs, and outputs.

## Tools Provided
- `s7_connect` — establish connection to Siemens S7 PLC
- `s7_read_db` — read bytes from a data block (DB)
- `s7_read_int` — read 16-bit integer from DB
- `s7_read_real` — read 32-bit float from DB
- `s7_read_bit` — read a single bit from DB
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
