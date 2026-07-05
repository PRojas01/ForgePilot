# Robotics Skill

## Description
Provides robot programming and simulation for Fanuc (Karel/TP), ABB (RAPID), and KUKA (KRL) platforms. Covers trajectory planning, pick-and-place, welding path generation, and collaborative robot safety zone configuration.

## Prerequisites
- Knowledge of robot kinematics and coordinate frames
- Access to Fanuc ROBOGUIDE, ABB RobotStudio, or KUKA.Sim
- Safety standards understanding (ISO 10218, ISO/TS 15066)

## Commands
- `robot program <type> <spec>` — Generate robot program (pick-place, weld, palletize)
- `robot simulate <file> --cell <cell.json>` — Run simulation in virtual cell
- `robot safety <file> <zones>` — Add safety zones or collaborative constraints
- `robot convert <file> --to <format>` — Convert between TP, RAPID, KRL

## Protocols
- Ethernet/IP (Fanuc)
- RobotSensorInterface (ABB)
- KUKA Sunrise.AC / EtherCAT (KUKA)
- OPC UA for robot status monitoring

## Examples
- `robot program pick-place --from "A:={x:100,y:200,z:50}" --to "B:={x:400,y:200,z:50}"` — Generate pick-and-place routine
- `robot simulate ./programs/weld.krl --cell cells/auto-cell.json` — Simulate welding path
- `robot safety ./programs/pick.VC --zones "restricted.yaml"` — Apply collaborative safety limits
