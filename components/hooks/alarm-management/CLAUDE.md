# Alarm Management Hook

Processes alarms from PLCs, SCADA, and edge devices with escalation.

## Triggers
- `alarm.raised` — New alarm event from field devices
- `alarm.acknowledged` — Operator acknowledged alarm
- `alarm.cleared` — Alarm condition resolved
- `alarm.escalate` — Alarm not acknowledged within threshold

## Actions
- Categorize alarms by severity (critical/high/medium/low)
- Route to on-call teams via email, SMS, or pager
- Suppress duplicate or nuisance alarms
- Log alarm duration and time-to-acknowledge metrics

## Configuration
- `severityThresholds`: Time limits per severity before escalation
- `escalationTargets`: Contact channels per severity level
- `suppressionRules`: Deduplication and filtering rules
