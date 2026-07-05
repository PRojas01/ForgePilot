# SCADA Systems Skill

## Description
Provides configuration and management for WinCC, Ignition, and Citect SCADA platforms. Covers tag management, alarm/event handling, historical trending, screen development, and historian integration via OPC UA.

## Prerequisites
- Understanding of SCADA architecture and HMI design principles
- Access to Ignition Designer, WinCC Explorer, or Citect Studio
- OPC UA client knowledge for data source connectivity

## Commands
- `scada create-screen <name> <layout>` — Generate an HMI screen template
- `scada add-tags <file> <source>` — Import tags from CSV or OPC UA server
- `scada config-alarms <spec>` — Configure alarm groups and priorities
- `scada trend <tags> <duration>` — Create trend chart configuration

## Protocols
- OPC UA
- OPC DA
- Modbus TCP
- Siemens S7 (via OPC gateway)

## Examples
- `scada create-screen "MainOverview" "grid-4x3"` — New 4x3 grid HMI screen
- `scada add-tags ./tags/taglist.csv --source "opc.tcp://plc1:4840"` — Bulk import tags
- `scada config-alarms "alarms/priority-1.yaml"` — Set high-priority alarms
