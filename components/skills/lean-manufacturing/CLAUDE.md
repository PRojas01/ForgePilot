# Lean Manufacturing Skill

## Description
Provides tools for value stream mapping (VSM), 5S implementation, Kanban system setup, Kaizen event management, and OEE (Overall Equipment Effectiveness) calculation. Supports continuous improvement workflows for manufacturing operations.

## Prerequisites
- Understanding of lean principles (waste elimination, pull systems)
- Familiarity with process mapping notation and OEE metrics
- Access to plant floor data (cycle times, downtime, quality counts)

## Commands
- `lean vsm <process>` — Generate value stream map for a process
- `lean oee <line>` — Calculate OEE (Availability × Performance × Quality)
- `lean kanban <params>` — Design a Kanban system with card counts
- `lean kaizen <title> <team>` — Create Kaizen event tracking template

## Protocols
- Data import via CSV/Excel
- REST API for MES/ERP integration
- OPC UA for real-time OEE data

## Examples
- `lean vsm "assembly-line-4" --current-state` — Draw current-state VSM
- `lean oee "line-7" --from "2026-06-01" --to "2026-06-30"` — Monthly OEE report
- `lean kanban --parts "widget-a:200,widget-b:150" --lead-time 4h` — Size Kanban bins
- `lean kaizen "Reduce changeover by 30%" "Team Alpha"` — Start Kaizen event
