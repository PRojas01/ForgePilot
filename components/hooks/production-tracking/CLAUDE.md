# Production Tracking Hook

Triggers on line/batch events to update production tracking systems.

## Triggers
- `line.start` — Production line started
- `line.stop` — Production line stopped
- `batch.complete` — Batch run completed
- `changeover.start` — Changeover initiated
- `changeover.end` — Changeover completed

## Actions
- Update OEE counters in real-time
- Push batch records to MES
- Log changeover duration and material usage
- Notify downstream systems (ERP, inventory)

## Configuration
- `interval`: Polling or debounce interval in ms
- `targets`: List of destination system endpoints
- `fields`: Mapped data fields for each trigger
