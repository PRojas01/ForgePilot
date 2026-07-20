# finance

Finance command set — generates cost, profit, budget, ROI, and expense reports from the declared command inputs.

## Description
Provides finance-oriented CLI commands declared in `commands.json`. This component defines command metadata and arguments only; command execution returns the command name and parsed args unless another runtime adds domain-specific handling.

## Tools
- `cost-report` — generate cost analysis report `{ period?, category? }`
- `profit-analysis` — analyze profit margins by product line `{ product?, date_range? }`
- `budget-review` — review budget vs actual spending `{ department?, quarter? }`
- `roi-calculation` — calculate ROI for investments or projects `{ investment, returns }`
- `expense-tracking` — track and categorize expenses `{ start_date?, end_date? }`

## Usage
```bash
forgepilot commands run finance cost-report period=monthly category=materials
```
