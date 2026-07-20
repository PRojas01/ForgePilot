# product-management

Product management agent — reports roadmap, user stories, feature backlog, market signals, and planning recommendations from built-in examples.

## Description
Provides product planning analysis through `execute(context, args = {})`. The current implementation ignores args and returns generated/static example data for roadmap, stories, capacity, market signals, and recommendations.

## Tools
- `roadmap_planning` — return quarterly roadmap features and status `{ context, args? }`
- `user_story_generation` — return user stories, priorities, and story points `{ context, args? }`
- `feature_prioritization` — return feature counts, backlog, velocity, capacity, and utilization `{ context, args? }`
- `release_planning` — support release scope and capacity planning `{ context, args? }`
- `user_feedback` — support user-signal oriented planning recommendations `{ context, args? }`
- `market_analysis` — return market signals and response recommendations `{ context, args? }`

## Usage
```bash
forgepilot agents run product-management
```
