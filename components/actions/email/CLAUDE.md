# email

Email delivery action — sends notifications via SMTP (nodemailer) or provider
API (SendGrid/Mailgun), with a dev-logging mode when no transport is
configured.

## Description
Reads its transport from `components/settings/email.json` (`transport`,
`host`, `port`, `user`, `pass`, `from`, `to[]`). With `transport: "none"` (or
no config) envelopes are logged to console instead of sent — safe default for
development.

## Tools
- `sendEmail` — send an email `{ to, subject, body, html, cc, bcc, attachments }`
- `alertOperators` — severity-routed operator alert `{ subject, body, severity, source, plantId }`
- `batchCompleteAlert` — batch completion notice `{ batchId, product, yield_pct }`
- `safetyIncidentAlert` — safety incident escalation `{ type, description, area }`

## Usage
```bash
forgepilot actions run email sendEmail to=ops@plant.local subject="Test" body="Hello"
```
