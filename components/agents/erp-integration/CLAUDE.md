# erp-integration

ERP integration agent — synchronizes inventory, orders, production, and work-order summaries using mock ERP data and plant context.

## Description
Provides ERP synchronization analysis through `execute(context, args = {})`. The current implementation uses the mock plant context plus static ERP sample data; args are ignored by default.

## Tools
- `sync_inventory` — return inventory synchronization status `{ context, args? }`
- `sync_orders` — return order synchronization status and active order metrics `{ context, args? }`
- `sync_production` — return production synchronization status and OEE-related recommendations `{ context, args? }`
- `generate_work_orders` — return line-level work-order summaries `{ context, args? }`

## Usage
```bash
forgepilot agents run erp-integration
```
