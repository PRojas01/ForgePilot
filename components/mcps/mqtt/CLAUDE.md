# MQTT MCP Server

## Protocol
MQTT — publish-subscribe messaging protocol for IoT/industrial telemetry. Uses `mqtt` library to subscribe to topics, publish messages, and cache retained values.

## Tools Provided
- `mqtt_publish` — publish a message to a topic
- `mqtt_subscribe` — subscribe to a topic pattern and stream updates
- `mqtt_get_cached` — get the last known value for a subscribed topic
- `mqtt_list_topics` — list all actively subscribed topics

## Configuration
- `broker`: MQTT broker URL (default `mqtt://localhost:1883`)
- `clientId`: unique client identifier
- `topics`: array of topic patterns to subscribe on startup
- `qos`: quality of service (0, 1, 2)
- `username` / `password`: optional broker authentication

## Example Usage
```json
{
  "tool": "mqtt_publish",
  "params": { "topic": "factory/pump1/speed", "value": "1450" }
}
```
