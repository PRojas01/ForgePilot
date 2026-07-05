# Safety Commands

Manages safety observations, permits, incidents, and compliance checks.

## Usage
```
forge safety <command> [args]
```

## Commands
- `near-miss <area> <desc>` — Log a near-miss observation
- `hazard-report <area> <hazardType> <severity>` — Report a hazard
- `permit-work <type> <area> <holder>` — Issue a work permit (hot/confined/height)
- `safety-walk <area>` — Conduct a safety walkthrough checklist
- `incident-log <incidentId> <status>` — Update incident record status
- `ppe-check <area>` — Perform PPE compliance check

## Examples
```
forge safety near-miss WHSE-03 "Forklift near miss with pedestrian"
forge safety hazard-report REACTOR-02 chemical-leak high
forge safety permit-work confined TANK-05 "J. Smith"
forge safety ppe-check LAB-01
```
