# procurement

Procurement command set — creates purchase orders and reviews vendors, contracts, purchase history, and item costs.

## Description
Provides procurement CLI commands declared in `commands.json`. This component defines command metadata and arguments only; command execution returns the command name and parsed args unless another runtime adds domain-specific handling.

## Tools
- `create-po` — create purchase order `{ vendor, items }`
- `vendor-evaluation` — evaluate vendor performance `{ vendor, period? }`
- `contract-review` — review vendor contracts `{ vendor?, expiring? }`
- `purchase-history` — view purchase history `{ vendor?, date_range? }`
- `cost-comparison` — compare costs across vendors `{ item }`

## Usage
```bash
forgepilot commands run procurement create-po vendor=ACME items='[{"sku":"RM-100","qty":25}]'
```
