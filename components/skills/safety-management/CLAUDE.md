# Safety Management Skill

## Description
Comprehensive safety management for industrial operations — OSHA and ISO 45001 compliance. Covers LOTO (lockout/tagout) procedures, permit-to-work systems, Job Safety Analysis (JSA/JHA), risk matrix, and safety audit checklists. Supports regulatory compliance for manufacturing, construction, and chemical facilities.

## Prerequisites
- Knowledge of OSHA 29 CFR 1910 and/or ISO 45001:2018
- Facility-specific lockout procedures and energy isolation points
- Safety data sheets (SDS) and hazard communication program

## Commands
- `safety loto --task "Motor repair" --energy-sources '["electrical","hydraulic"]'`
- `safety permit --work-type hot-work --location "Welding Bay 3" --duration-h 4`
- `safety jsa --task "Tank cleaning" --steps '[{"description":"Enter tank","hazards":["confined-space"],"controls":["gas-monitor"]}]'`
- `safety audit --standard osha-general --location "Building A" --areas '["production","chemical"]'`

## Protocols
- OPC UA for safety system alarm integration
- REST API for EHS system (Enablon, VelocityEHS, Sphera)
- CSV for audit data import/export

## Examples
- `safety loto --task "Conveyor belt replacement" --energy-sources '["electrical","mechanical"]' --expiry-hours 8`
- `safety permit --work-type confined-space --location "Tank Farm T-12" --duration-h 6`
- `safety jsa --task "High-pressure water cleaning" --steps '[{"description":"Set up equipment","hazards":["high-pressure","slip"]}]'`
- `safety audit --standard iso-45001 --auditor "John Smith" --areas '["production-floor","electrical-rooms"]'`