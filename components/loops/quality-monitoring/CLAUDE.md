# Quality Monitoring Loop

Collects Statistical Process Control (SPC) data from production stations, detects out-of-control conditions using Shewhart rules, and raises alerts.

## Operation
1. Pulls dimension/temperature/pressure measurements per station
2. Computes control limits (X-bar & R chart)
3. Applies Nelson / Western Electric rules
4. Logs violations and triggers alert workflow

## Output
- SPC chart data (for dashboard rendering)
- Out-of-control alerts with shift / station context
