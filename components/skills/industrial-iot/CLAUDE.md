# Industrial IoT Skill

## Description
Provides MQTT broker setup, OPC UA PubSub configuration, edge gateway deployment, and sensor data pipeline engineering. Supports time-series storage with TimescaleDB and InfluxDB for IIoT analytics.

## Prerequisites
- Familiarity with MQTT, OPC UA, and REST APIs
- Docker or Kubernetes for edge/cloud deployments
- Basic Linux system administration (firewall, TLS certificates)

## Commands
- `iiot broker <action>` — Start/stop/configure MQTT broker (Mosquitto, EMQX)
- `iiot pipeline <name> <spec>` — Create data pipeline from sensor to database
- `iiot gateway <action> <config>` — Deploy or update edge gateway configuration
- `iiot insights <query>` — Run time-series analytics query

## Protocols
- MQTT v3.1.1 / v5.0
- OPC UA PubSub (UADP, MQTT transport)
- HTTPS / WebSocket
- AMQP

## Examples
- `iiot broker start --port 1883 --tls` — Start secure MQTT broker
- `iiot pipeline "temp-sensors" --from mqtt --to influxdb` — Build temperature pipeline
- `iiot insights "SELECT mean(temp) FROM sensor WHERE time > now() - 1h"` — Query hourly average
