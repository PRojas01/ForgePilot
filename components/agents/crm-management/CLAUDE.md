# crm-management

CRM management agent — summarizes customers, leads, pipeline value, sales metrics, and customer-success recommendations from built-in examples.

## Description
Provides customer relationship and sales pipeline analysis through `execute(context, args = {})`. The current implementation ignores args and returns generated/static mock CRM data rather than querying a live CRM.

## Tools
- `track_customers` — return customer totals, active count, and average satisfaction `{ context, args? }`
- `manage_leads` — return lead counts, sources, values, and probabilities `{ context, args? }`
- `analyze_sales_pipeline` — return pipeline value and weighted value metrics `{ context, args? }`
- `customer_satisfaction` — return satisfaction-driven recommendations `{ context, args? }`

## Usage
```bash
forgepilot agents run crm-management
```
