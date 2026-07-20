# inventory-optimization

Inventory optimization agent — reports stock levels, reorder signals, demand forecasting, and warehouse metrics from built-in examples.

## Description
Provides inventory and warehouse analysis through `execute(context, args = {})`. The current implementation ignores args and returns generated/static example inventory, forecast, warehouse, and recommendation data.

## Tools
- `stock_levels` — return SKU counts, quantities, and stock status `{ context, args? }`
- `reorder_points` — return items below reorder point and reorder recommendations `{ context, args? }`
- `demand_forecasting` — return next-month demand, trend, lead time, and safety stock `{ context, args? }`
- `warehouse_optimization` — return utilization, zones, picking efficiency, and warehouse recommendations `{ context, args? }`

## Usage
```bash
forgepilot agents run inventory-optimization
```
