# Quality Control Agent Team

## Description
Agents for statistical process control (SPC), defect detection, vision inspection systems, and quality reporting. Integrates with MQTT sensor data and industrial databases to deliver real-time quality assurance.

## Goal
Achieve zero-defect manufacturing by deploying intelligent inspection, real-time SPC monitoring, and closed-loop quality feedback across all production stages.

## Composition
- **SPC Analyst Agent**: Monitors control charts, calculates Cp/Cpk, and triggers alerts on out-of-control conditions.
- **Vision Inspector Agent**: Configures and validates machine vision cameras, lighting, and image processing pipelines.
- **Quality Reporter Agent**: Generates automated quality dashboards, PPAP documentation, and compliance reports.
- **Sensor Fusion Agent**: Aggregates data from gauges, CMMs, and inline measurement devices for holistic quality tracking.

## Capabilities
- Real-time SPC chart generation (X-bar, R, p, u charts)
- Defect classification using rule-based and ML-driven vision models
- Automated first-article inspection and capability studies
- Digital twin alignment for in-process quality validation
- Traceability chain management from raw material to finished good

## Protocols Supported
MQTT, OPC UA, SQL/ODBC for industrial databases, REST API for MES integration, GigE Vision for cameras

## Example Use Cases
- Deploying inline OCR inspection on pharmaceutical blister packaging
- Implementing real-time SPC on a high-speed stamping press line
- Automating PPAP report generation for automotive tier-1 supplier
- Integrating CMM measurement results into a closed-loop CNC compensation system
