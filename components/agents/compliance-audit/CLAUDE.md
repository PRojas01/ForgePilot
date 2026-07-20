# compliance-audit

Compliance audit agent — reports regulatory status, audit documentation, environmental metrics, and compliance recommendations from built-in examples.

## Description
Provides compliance and audit analysis through `execute(context, args = {})`. The current implementation reads mock context fields when available, ignores args, and returns generated/static example data for audits, certifications, documentation, and environmental status.

## Tools
- `iso_audit` — return ISO audit and certification status `{ context, args? }`
- `osha_compliance` — return OSHA compliance and violation status `{ context, args? }`
- `environmental_compliance` — return carbon, waste, water, and energy metrics `{ context, args? }`
- `documentation` — return document counts, pending review, and expiring document data `{ context, args? }`

## Usage
```bash
forgepilot agents run compliance-audit
```
