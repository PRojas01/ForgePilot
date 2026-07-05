# Quality Management Skill

## Description
Comprehensive quality management for manufacturing — Statistical Process Control (SPC), control charts with Western Electric rules, Cp/Cpk capability studies, root cause analysis, and inspection plan generation. Covers ISO 9001, IATF 16949, and cGMP quality systems.

## Prerequisites
- Understanding of statistical process control fundamentals
- Access to measurement data (CMM, gauging systems, automated inspection)
- Knowledge of specification limits and tolerance analysis

## Commands
- `quality spc <data> --chart-type i-mr` — Generate SPC control chart
- `quality cpk <values> --usl X --lsl Y` — Calculate Cp and Cpk capability indices
- `quality rca <failure-mode> --data <history>` — Root cause analysis (5-Why, Fishbone, Pareto)
- `quality inspect <product> --batch-size N` — Create sampling inspection plan

## Protocols
- Data import via CSV/JSON
- OPC UA for real-time SPC data from CMM/scales
- REST API for MES/ERP quality records integration

## Examples
- `quality spc ./data/temperature.csv --chart-type xbar-s --spec-limits 20,25`
- `quality cpk [21.2,20.8,21.5,20.9,21.3] --usl 22 --lsl 20`
- `quality rca "Weld porosity defect" --data ./failure-history.json`
- `quality inspect "Assembly-47" --batch-size 500 --severity critical --aql 0.65`