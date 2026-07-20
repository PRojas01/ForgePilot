# business-intelligence

Business intelligence skill — returns dashboard, report, visualization, and KPI tracking data from the built-in mock result set.

## Description
Provides data analysis, dashboard creation, business reporting, visualization, and KPI tracking tools. The current `skill.js` implementation ignores input args and returns static example data by default.

## Tools
- `create_dashboard` — return a manufacturing overview dashboard definition `{}`
- `generate_reports` — return configured operational, financial, strategic, and regulatory reports `{}`
- `data_visualization` — return chart and gauge visualization definitions `{}`
- `kpi_tracking` — return KPI targets, actuals, status, and overall score `{}`

## Usage
```bash
forgepilot skills run business-intelligence kpi_tracking
```
