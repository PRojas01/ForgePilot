# customer-service

Customer service agent — summarizes support tickets, escalations, satisfaction, SLA compliance, and knowledge-base metrics from built-in examples.

## Description
Provides customer support analysis through `execute(context, args = {})`. The current implementation ignores args and returns generated/static example data for tickets, priorities, SLA compliance, knowledge base, and recommendations.

## Tools
- `ticket_routing` — return ticket counts and routing status `{ context, args? }`
- `escalation_management` — return escalated and critical ticket signals `{ context, args? }`
- `satisfaction_tracking` — return CSAT, response time, resolution time, and first-contact metrics `{ context, args? }`
- `knowledge_base` — return article count, categories, views, and helpful rating `{ context, args? }`
- `response_templates` — support response-template oriented recommendations `{ context, args? }`

## Usage
```bash
forgepilot agents run customer-service
```
