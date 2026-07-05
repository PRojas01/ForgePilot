# Continuous Improvement Loop

Monitors plant OEE (Overall Equipment Effectiveness) in near real-time, identifies bottleneck workstations, and proposes Kaizen improvement suggestions.

## Operation
1. Collect availability, performance, and quality data per line
2. Calculate OEE and compare against target (default 85 %)
3. Flag any station below threshold as a bottleneck
4. Log Kaizen suggestions (e.g., reduce changeover time, add visual inspection)

## Output
- OEE dashboard data pushed to the orchestrator
- Bottleneck alerts and improvement proposals
