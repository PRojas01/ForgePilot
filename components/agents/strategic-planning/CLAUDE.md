# strategic-planning

Strategic planning agent — reports SWOT, competitor analysis, market positioning, OKRs, initiatives, and recommendations from built-in examples.

## Description
Provides corporate strategy analysis through `execute(context, args = {})`. The current implementation reads mock context when available, ignores args, and returns generated/static example data for SWOT, competitors, OKRs, initiatives, and recommendations.

## Tools
- `swot_analysis` — return strengths, weaknesses, opportunities, and threats `{ context, args? }`
- `competitor_analysis` — return competitor market share, strengths, and weaknesses `{ context, args? }`
- `market_positioning` — return market position, share, and differentiation `{ context, args? }`
- `strategic_roadmap` — return strategic initiatives, priorities, timelines, and investment `{ context, args? }`
- `okr_tracking` — return objectives, key results, and progress `{ context, args? }`
- `scenario_planning` — support strategy recommendations from market and product signals `{ context, args? }`

## Usage
```bash
forgepilot agents run strategic-planning
```
