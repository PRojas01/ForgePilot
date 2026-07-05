# mes

MES integration action — pushes production data to a Manufacturing Execution
System over REST (Siemens Opcenter/MOM, Rockwell FTPC, and compatible APIs).

## Description
Reads its endpoint from `components/settings/mes.json` (`baseUrl`, `apiKey`,
`plantId`, `timeout_ms`). All calls are REST requests against the configured
MES; without a reachable MES they return the transport error.

## Tools
- `pushBatchComplete` — report batch completion
- `pushProductionEvent` — report a generic production event
- `pushAlarm` — forward an alarm to the MES
- `pushWorkOrder` — create/update a work order
- `pushOEE` — report OEE metrics
- `pushSafetyObservation` — report a safety observation
- `getWorkOrderStatus` — query a work order by id
- `getBatchesByLine` — list batches for a production line

## Usage
```bash
forgepilot actions run mes getWorkOrderStatus woId=WO-1001
```
