# hr

HR command set — schedules shifts and reports on attendance, training, compliance, and headcount from declared command inputs.

## Description
Provides human-resources CLI commands declared in `commands.json`. This component defines command metadata and arguments only; command execution returns the command name and parsed args unless another runtime adds domain-specific handling.

## Tools
- `schedule-shift` — schedule worker shifts `{ date, shift_type }`
- `attendance-report` — generate attendance report `{ period?, department? }`
- `training-status` — check training completion status `{ employee?, module? }`
- `compliance-check` — check HR compliance status `{ regulation? }`
- `headcount` — report headcount by department `{ date? }`

## Usage
```bash
forgepilot commands run hr schedule-shift date=2026-07-20 shift_type=morning
```
