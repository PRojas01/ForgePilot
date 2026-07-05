# PLC Programming Skill

## Description
Provides ladder logic, Structured Text, and Function Block Diagram programming for Siemens (TIA Portal), Allen-Bradley (RSLogix/Studio 5000), and Schneider (EcoStruxure) platforms. Handles PLC code generation, debugging, and simulation.

## Prerequisites
- Familiarity with IEC 61131-3 programming languages
- Access to TIA Portal, RSLogix 5000, or EcoStruxure (simulation mode acceptable)
- Basic understanding of industrial automation and control loops

## Commands
- `plc generate <type> <spec>` — Generate PLC code (ladder, st, fbd)
- `plc validate <file>` — Validate syntax and tag consistency
- `plc simulate <file>` — Run simulation against a test harness
- `plc deploy <target> <file>` — Deploy code to target PLC (dev only)

## Protocols
- S7 (Siemens Step 7)
- Modbus RTU / Modbus TCP
- Profinet
- EtherNet/IP

## Examples
- `plc generate ladder "motor start/stop circuit"` — Generate a motor control rung
- `plc validate ./src/main.st` — Validate Structured Text source
- `plc simulate ./src/conveyor.ladder --cycles 100` — Simulate 100 scan cycles
