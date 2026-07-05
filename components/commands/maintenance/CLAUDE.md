# Maintenance Commands

Manages work orders, inspections, and equipment reliability.

## Usage
```
forge maintenance <command> [args]
```

## Commands
- `schedule-inspection <assetId> <date>` — Schedule a preventive inspection
- `log-work-order <assetId> <desc> [priority]` — Create a new work order
- `check-status <assetId>` — Return current maintenance status of an asset
- `part-replace <assetId> <partNo>` — Log part replacement on an asset
- `calibration <instrumentId> <dueDate>` — Schedule or log calibration
- `downtime-report <assetId> [from] [to]` — Downtime summary for an asset

## Examples
```
forge maintenance schedule-inspection PUMP-045 2026-07-15
forge maintenance log-work-order CONV-012 "Belt misalignment" high
forge maintenance downtime-report LINE-02
```
