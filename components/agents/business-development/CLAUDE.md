# business-development

Business development agent — evaluates partnerships, expansion markets, due diligence, deal tracking, and opportunity pipeline data from built-in examples.

## Description
Provides business development analysis through `execute(context, args = {})`. The current implementation ignores args and returns generated/static example data for partnerships, opportunities, market expansion, and recommendations.

## Tools
- `partnership_evaluation` — evaluate partnership pipeline and synergy signals `{ context, args? }`
- `market_expansion` — return regional expansion priorities and entry strategies `{ context, args? }`
- `due_diligence` — support diligence-oriented partnership and opportunity review `{ context, args? }`
- `deal_tracking` — return deal stages, values, probabilities, and close dates `{ context, args? }`
- `opportunity_pipeline` — return total and weighted opportunity pipeline values `{ context, args? }`

## Usage
```bash
forgepilot agents run business-development
```
