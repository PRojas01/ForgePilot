# legal-compliance

Legal compliance agent — reports contracts, regulatory compliance, legal risks, policies, and recommendations from built-in examples.

## Description
Provides legal and compliance analysis through `execute(context, args = {})`. The current implementation ignores args and returns generated/static example data for contracts, GDPR, ISO 27001, SOC 2, risks, policies, and recommendations.

## Tools
- `contract_analysis` — return contract counts, values, expiry status, and contract list `{ context, args? }`
- `gdpr_compliance` — return GDPR compliance status and audit findings `{ context, args? }`
- `risk_assessment` — return legal risk records and mitigations `{ context, args? }`
- `policy_management` — return policy status and last-updated dates `{ context, args? }`
- `litigation_support` — support legal-risk and contract review workflows `{ context, args? }`

## Usage
```bash
forgepilot agents run legal-compliance
```
