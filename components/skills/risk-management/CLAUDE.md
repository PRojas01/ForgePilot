# risk-management

Risk management skill — returns risk identification, impact, mitigation, and insurance data from the built-in mock result set.

## Description
Provides business risk identification, impact analysis, mitigation planning, and insurance tracking tools. The current `skill.js` implementation ignores input args and returns static example data by default.

## Tools
- `risk_identification` — return categorized risks, likelihood, impact, and total risk count `{}`
- `impact_analysis` — return financial impact, downtime exposure, highest impact, and total exposure `{}`
- `mitigation_plans` — return mitigation actions, owners, status, and effectiveness `{}`
- `insurance_tracking` — return insurance policies, coverage, premiums, and expiry status `{}`

## Usage
```bash
forgepilot skills run risk-management risk_identification
```
