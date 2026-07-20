# project-management

Project management skill — returns planning, resource, milestone, and project risk data from the built-in mock result set.

## Description
Provides project planning, Gantt chart, resource allocation, milestone tracking, and risk assessment tools. The current `skill.js` implementation ignores input args and returns static example data by default.

## Tools
- `gantt_charts` — return project schedule, progress, and task status data `{}`
- `resource_allocation` — return resource availability, allocation, utilization, and conflicts `{}`
- `milestone_tracking` — return milestone due dates, status, completion, and deadline counts `{}`
- `risk_assessment` — return project risks, probability, impact, mitigation, and overall risk level `{}`

## Usage
```bash
forgepilot skills run project-management gantt_charts
```
