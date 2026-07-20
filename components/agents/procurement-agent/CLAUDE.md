# procurement-agent

Procurement agent — reports vendors, purchase orders, contracts, and cost-optimization recommendations from built-in examples.

## Description
Provides procurement analysis through `execute(context, args = {})`. The current implementation reads mock plant context when available, ignores args, and returns generated/static example data for vendors, purchase orders, contracts, and recommendations.

## Tools
- `vendor_evaluation` — return vendor ratings, on-time performance, quality, and top performer `{ context, args? }`
- `purchase_orders` — return purchase-order counts, values, and status breakdown `{ context, args? }`
- `contract_management` — return active, expiring, and total contract value metrics `{ context, args? }`
- `cost_negotiation` — return cost-optimization recommendations for pending purchase orders `{ context, args? }`

## Usage
```bash
forgepilot agents run procurement-agent
```
