# Environmental Management Skill

## Description
Comprehensive environmental management for manufacturing operations — carbon footprint calculation (Scope 1, 2, 3), ISO 14001 compliance, waste management reporting, water usage analysis, and environmental KPI dashboards. Supports GHG Protocol and CDP reporting frameworks.

## Prerequisites
- Energy consumption data from utilities or PLC/power meter readings
- Waste disposal records and hazardous waste manifests
- Water utility bills or flow meter data

## Commands
- `env carbon --scope 1 --consumption '{"natural_gas":1000}' --period-start 2026-01-01`
- `env carbon --scope 2 --electricity-kwh 500000 --calculation-method location-based`
- `env carbon --scope 3 --data '{"purchased_goods":10000,"waste":5}'`
- `env water --consumption-m3 500 --recycled-m3 100`
- `env waste --waste-streams '[{"type":"metal","amount_kg":200,"disposal":"recycling"}]'`
- `env kpis --production-volume 10000 --energy-kwh 500000`

## Protocols
- OPC UA for energy meter data
- Modbus TCP for utility meters
- REST API for ERP sustainability module
- CSV/JSON for GHG inventory data

## Examples
- `env carbon --scope 1 --consumption '{"diesel":5000,"natural_gas":3000}'`
- `env carbon --scope 2 --electricity-kwh 1200000 --emission-factor 0.35`
- `env water --consumption-m3 2000 --recycled-m3 400 --cost-per-m3 3.50`
- `env waste --waste-streams '[{"type":"cardboard","amount_kg":500,"disposal":"recycling"}]'`
- `env kpis --production-volume 50000 --baseline-year 2025 --scope 1+2`