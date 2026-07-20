# accounting

Accounting skill — returns financial accounting, ledger, statement, and tax calculation data from the built-in mock result set.

## Description
Provides financial accounting, bookkeeping, ledger management, financial statement, and tax calculation tools. The current `skill.js` implementation ignores input args and returns static example data by default.

## Tools
- `journal_entries` — return journal entries and debit/credit totals `{}`
- `ledger_management` — return account balances and asset/liability/equity totals `{}`
- `financial_statements` — return income statement and balance sheet summaries `{}`
- `tax_calculation` — return taxable income, rate, estimated tax, and due date `{}`

## Usage
```bash
forgepilot skills run accounting journal_entries
```
