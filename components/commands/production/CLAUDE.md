# Production Commands

Controls and monitors manufacturing production lines, batches, and OEE.

## Usage
```
forge production <command> [args]
```

## Commands
- `start-line <lineId>` — Start a production line
- `stop-line <lineId> [reason]` — Stop a production line
- `changeover <lineId> <fromProduct> <toProduct>` — Perform product changeover
- `batch-start <batchId> <product> <qty>` — Initiate a new batch run
- `batch-report <batchId>` — Get batch execution summary
- `oee-current <lineId>` — Show real-time OEE (availability, performance, quality)
- `throughput <lineId> [window]` — Throughput rate per hour over a time window
- `cycle-time <lineId>` — Current average cycle time

## Examples
```
forge production start-line LINE-01
forge production changeover LINE-01 P001 P002
forge production oee-current LINE-01
forge production batch-start BATCH-042 API-100 5000
```
