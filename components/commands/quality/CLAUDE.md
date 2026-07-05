# Quality Commands

Manages inspections, SPC, CAPAs, defects, and compliance audits.

## Usage
```
forge quality <command> [args]
```

## Commands
- `sample-measure <batchId> <param>` — Record a sample measurement
- `spc-chart <param> [from] [to]` — Generate SPC control chart data
- `defect-log <batchId> <defectCode> <qty>` — Log defects against a batch
- `capa-create <title> <severity>` — Create a CAPA record
- `audit-check <area> <standard>` — Perform an audit checklist
- `non-conformance <ncId> <action>` — Manage NC records (open/close/review)

## Examples
```
forge quality sample-measure BATCH-042 viscosity
forge quality spc-chart fill-weight 2026-06-01 2026-07-01
forge quality capa-create "pH drift in reactor 3" critical
```
