# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| 1.0.x   | ✅ Active |

## Reporting a Vulnerability

ForgePilot is a local development tool. If you discover a security vulnerability, please report it by opening a [GitHub Advisory](https://github.com/forgepilot/forgepilot/security/advisories) or emailing security@forgepilot.dev.

You should receive a response within 48 hours. If the issue is confirmed, a fix will be released within 30 days.

## Security Features

- 100% on-premise — no data sent to external servers
- No authentication required (local tool)
- No telemetry, no analytics, no tracking
- Path traversal prevention in web API
- Command policy engine (DevControl) blocks destructive operations
- Lazy imports in Python prevent crash-on-missing-deps
- Thread pool for blocking I/O (S7 adapter)

## Security-Sensitive Modules

- `library/adapters/` — protocol connections to plant equipment
- `web/api/registry.js` — filesystem access via API
- `cli/src/index.js` — command execution
- `.devcontrol/policy.json` — security policy definitions

## Coordinated Disclosure

Please allow 90 days for users to update before full disclosure of any vulnerability.
