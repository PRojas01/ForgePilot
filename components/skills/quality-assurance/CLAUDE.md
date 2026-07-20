# quality-assurance

Quality assurance skill — returns inspection, nonconformance, corrective action, and Six Sigma data from the built-in mock result set.

## Description
Provides quality control, inspection management, nonconformance tracking, corrective actions, and Six Sigma metric tools. The current `skill.js` implementation ignores input args and returns static example data by default.

## Tools
- `inspection_checklists` — return inspection checklist completion and compliance data `{}`
- `nonconformance_tracking` — return nonconformance records, open count, and average resolution time `{}`
- `corrective_actions` — return corrective and preventive action records `{}`
- `six_sigma` — return sigma metrics and improvement opportunities `{}`

## Usage
```bash
forgepilot skills run quality-assurance inspection_checklists
```
