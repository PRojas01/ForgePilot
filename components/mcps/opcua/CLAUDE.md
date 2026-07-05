# OPC UA MCP Server

## Protocol
OPC UA (Unified Architecture) — client-server industrial automation protocol. Uses `node-opcua` to browse variables, read/write tags, and subscribe to data changes.

## Tools Provided
- `opcua_browse` — browse node hierarchy from a starting nodeId
- `opcua_read` — read values from one or more nodeIds
- `opcua_write` — write a value to a single nodeId
- `opcua_subscribe` — subscribe to data changes on a list of nodeIds
- `opcua_historical` — read historical data if historian is configured

## Configuration
- `endpoint`: OPC UA server URL (default `opc.tcp://localhost:4840`)
- `securityPolicy`: `None`, `Basic128Rsa15`, `Basic256`, `Basic256Sha256`
- `sessionTimeout`: ms before session auto-closes
- `userIdentity`: optional username/password or certificate

## Example Usage
```json
{
  "tool": "opcua_read",
  "params": { "nodeIds": ["ns=2;i=1001", "ns=2;i=1002"] }
}
```
