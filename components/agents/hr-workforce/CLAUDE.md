# hr-workforce

HR workforce agent — reports shift coverage, attendance, training, safety compliance, and workforce recommendations from built-in examples.

## Description
Provides workforce analysis through `execute(context, args = {})`. The current implementation reads mock plant context when available, ignores args, and returns generated/static example data for shifts, training, and compliance.

## Tools
- `schedule_shifts` — return shift definitions and staffing counts `{ context, args? }`
- `track_attendance` — return attendance and overtime metrics `{ context, args? }`
- `training_management` — return training completion and pending module data `{ context, args? }`
- `compliance_tracking` — return safety incident, near-miss, OSHA, and certification status `{ context, args? }`

## Usage
```bash
forgepilot agents run hr-workforce
```
