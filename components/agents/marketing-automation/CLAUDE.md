# marketing-automation

Marketing automation agent — reports campaigns, lead sources, content calendar, analytics, budget allocation, and recommendations from built-in examples.

## Description
Provides marketing automation analysis through `execute(context, args = {})`. The current implementation ignores args and returns generated/static example data for campaigns, leads, content, analytics, budget, and recommendations.

## Tools
- `campaign_planning` — return campaign statuses, leads, conversions, and ROI `{ context, args? }`
- `lead_generation` — return lead source volume, conversion, and cost metrics `{ context, args? }`
- `email_automation` — return email open and click rate metrics `{ context, args? }`
- `social_media` — support campaign and content channel analysis `{ context, args? }`
- `content_strategy` — return content calendar items and statuses `{ context, args? }`
- `analytics` — return traffic, bounce rate, session duration, and campaign metrics `{ context, args? }`

## Usage
```bash
forgepilot agents run marketing-automation
```
