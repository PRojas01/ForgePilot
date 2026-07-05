# Industrial Database MCP Server

## Protocol
SQL / Time-series database — executes queries against industrial historians (TimescaleDB, InfluxDB, or PostgreSQL). Supports both ad-hoc SQL and time-series aggregations.

## Tools Provided
- `db_connect` — connect to industrial historian/DB
- `db_write_sensor` — write sensor/time-series data point
- `db_write_event` — write event/alarm record
- `db_query` — execute SQL or query string
- `db_get_recent` — get recent records from a measurement/table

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
