# sales

Sales command set — reports pipeline status, customer trends, revenue forecasts, lead status, and win rates.

## Description
Provides sales CLI commands declared in `commands.json`. This component defines command metadata and arguments only; command execution returns the command name and parsed args unless another runtime adds domain-specific handling.

## Tools
- `pipeline-report` — generate sales pipeline report `{ stage?, period? }`
- `customer-analysis` — analyze customer data and trends `{ customer?, metric? }`
- `revenue-forecast` — forecast revenue based on pipeline `{ period, confidence? }`
- `lead-status` — check lead status and progression `{ lead?, source? }`
- `win-rate` — analyze win/loss rates `{ period?, segment? }`

## Usage
```bash
forgepilot commands run sales revenue-forecast period=quarterly confidence=high
```
