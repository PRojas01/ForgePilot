# notification

Multi-channel alert routing action — sends alerts to console, webhook
(Slack/Teams format), and email. Used by the alarm-management and
production-tracking hooks, and callable directly from the CLI and web.

## Description
Routes plant alerts to the channels configured in
`components/settings/notifications.json` (`channels`, `webhookUrl`,
`webhookFormat`, `minSeverity`). Alerts below `minSeverity` are logged only.

## Tools
- `notify` — route a generic alert `{ title, message, severity, source, lineId }`
- `notifyAlarm` — alarm-shaped helper `{ alarmId, severity, message, source, lineId }`
- `notifyBatchComplete` — batch completion `{ batchId, product, yield_pct, lineId }`
- `notifySafetyAlert` — safety incident `{ type, description, area, severity }`
- `notifyOEEAlert` — OEE threshold breach `{ lineId, oee, target }`

## Usage
```bash
forgepilot actions run notification notify title="Test" message="Hello" severity=low source=cli
```
