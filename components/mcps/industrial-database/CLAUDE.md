# Industrial Database MCP Server

## Protocol
SQL / Time-series database — executes queries against industrial historians (TimescaleDB, InfluxDB, or PostgreSQL). Supports both ad-hoc SQL and time-series aggregations.

## Tools Provided
- `db_query` — execute an arbitrary SQL/query string
- `db_write_points` — insert time-series data points
- `db_list_tables` — list available tables or measurements
- `db_schema` — describe a table/measurement schema
- `db_aggregate` — run a time-bucketed aggregate query

## Configuration
- `type`: database type (`timescaledb`, `influxdb`, `postgresql`)
- `host`: database host
- `port`: connection port
- `database`: database / bucket name
- `username` / `password`: authentication credentials
- `ssl`: SSL/TLS options

## Example Usage
```json
{
  "tool": "db_query",
  "params": { "query": "SELECT * FROM sensor_data WHERE time > NOW() - INTERVAL '1 hour'" }
}
```
