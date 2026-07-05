# Reporting Hook

Generates, schedules, and distributes production and operations reports.

## Triggers
- `report.scheduled` — Cron-scheduled report generation
- `report.on-demand` — Manual report request via command
- `report.distribute` — Distribute generated report to recipients

## Actions
- Compile data from MES, SCADA, and quality systems
- Render reports in PDF, XLSX, or HTML format
- Email or push to shared drives / BI dashboards
- Archive reports with retention policies

## Configuration
- `schedule`: Cron expressions for periodic reports
- `formats`: Supported output formats
- `retentionDays`: Archive retention period
- `recipients`: Default distribution lists per report type
