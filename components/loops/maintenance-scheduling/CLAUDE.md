# Maintenance Scheduling Loop

Predicts equipment failures using runtime / vibration / temperature trends, generates preventive maintenance work orders, and tracks completion.

## Operation
1. Reads asset telemetry and historical failure data
2. Computes remaining useful life (RUL) per asset
3. If RUL falls below threshold, schedules PM work order
4. Monitors open work orders and escalates overdue ones

## Output
- PM work orders pushed to CMMS connector
- Overdue / critical alerts to maintenance supervisor
