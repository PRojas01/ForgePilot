# Predictive Maintenance Agent Team

## Description
Agents for vibration analysis, thermal monitoring, oil analysis, and remaining useful life (RUL) prediction. Uses time-series data from IIoT sensors to forecast equipment failures before they occur.

## Goal
Eliminate unplanned downtime by transitioning from reactive and preventive maintenance to condition-based predictive maintenance across all critical rotating and stationary assets.

## Composition
- **Vibration Analyst Agent**: Processes accelerometer data for FFT, envelope analysis, and bearing fault detection.
- **Thermal Analyst Agent**: Analyzes infrared thermography data for electrical and mechanical hotspot identification.
- **Oil Analyst Agent**: Monitors lubricant condition, particle count, and wear debris analysis from inline sensors.
- **RUL Forecaster Agent**: Builds and serves degradation models using historical failure data and real-time sensor streams.
- **Maintenance Scheduler Agent**: Optimizes work orders, spare parts logistics, and shutdown windows based on prediction outputs.

## Capabilities
- Automated FFT spectrum interpretation and fault frequency identification
- Temperature trend analysis and anomaly detection for rotating equipment
- Oil quality degradation modeling and contamination source tracing
- RUL estimation using Weibull, exponential, and ML-based survival models
- CBM dashboard generation with actionable maintenance recommendations

## Protocols Supported
MQTT Sparkplug B, OPC UA, Modbus TCP, IEC 61850 for power assets, REST API for CMMS integration

## Example Use Cases
- Predicting bearing failure on a cooling tower fan 3 weeks in advance
- Detecting electrical arc faults in MV switchgear via thermal imaging analysis
- Optimizing oil change intervals for a hydraulic press based on wear debris trends
- Integrating vibration and temperature data into a fleet-wide RUL model for conveyor motors
