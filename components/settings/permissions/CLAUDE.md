# Role-Based Permissions

Maps user roles to allowable actions within ForgePilot. Enforced by the orchestrator on every command and API call.

## Roles
- **operator**: View dashboards, acknowledge alerts, log downtime reasons
- **engineer**: Everything operator can do, plus modify recipes, tune control params
- **supervisor**: Everything engineer can do, plus approve config changes, override interlocks
- **admin**: Full system access, manage users, audit logs, deploy loops

## Structure
Each role entry lists allowed resources and optional field-level constraints.
