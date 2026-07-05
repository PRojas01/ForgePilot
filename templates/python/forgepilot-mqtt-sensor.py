#!/usr/bin/env python3
"""ForgePilot MQTT Sensor Data Ingestion with InfluxDB storage."""

import json
import logging
import signal
import sys
import threading
from datetime import datetime, timezone

import paho.mqtt.client as mqtt
from influxdb_client import InfluxDBClient, Point
from influxdb_client.client.write_api import SYNCHRONOUS

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
log = logging.getLogger("forgepilot.mqtt")

CONFIG = {
    "mqtt": {
        "broker": "192.168.1.20",
        "port": 1883,
        "topic": "factory/+/sensor/+",
        "qos": 1,
        "client_id": "forgepilot-mqtt",
    },
    "influxdb": {
        "url": "http://192.168.1.30:8086",
        "token": "forgepilot-token",
        "org": "forgepilot",
        "bucket": "sensor_data",
    },
}


class MQTTSensorIngester:
    """Subscribes to MQTT sensor topics and writes to InfluxDB."""

    def __init__(self, config: dict):
        self.config = config
        self._running = False

        self.influx = InfluxDBClient(
            url=config["influxdb"]["url"],
            token=config["influxdb"]["token"],
            org=config["influxdb"]["org"],
        )
        self.write_api = self.influx.write_api(write_type=SYNCHRONOUS)

        self.mqttc = mqtt.Client(client_id=config["mqtt"]["client_id"])
        self.mqttc.on_connect = self._on_connect
        self.mqttc.on_message = self._on_message
        self.mqttc.on_disconnect = self._on_disconnect

    def _on_connect(self, client, userdata, flags, rc):
        if rc == 0:
            log.info("Connected to MQTT broker %s", self.config["mqtt"]["broker"])
            client.subscribe(self.config["mqtt"]["topic"], qos=self.config["mqtt"]["qos"])
        else:
            log.error("MQTT connection failed, rc=%d", rc)

    def _on_disconnect(self, client, userdata, rc):
        log.warning("MQTT disconnected (rc=%d). Will auto-reconnect.", rc)

    def _on_message(self, client, userdata, msg):
        try:
            payload = json.loads(msg.payload.decode("utf-8"))
        except (json.JSONDecodeError, UnicodeDecodeError) as exc:
            log.warning("Invalid JSON on %s: %s", msg.topic, exc)
            return

        topic_parts = msg.topic.split("/")
        zone = topic_parts[1] if len(topic_parts) >= 4 else "unknown"
        sensor_id = topic_parts[3] if len(topic_parts) >= 4 else "unknown"

        point = Point("sensor_reading") \
            .tag("zone", zone) \
            .tag("sensor_id", sensor_id) \
            .tag("topic", msg.topic)

        timestamp = payload.pop("timestamp", datetime.now(timezone.utc).isoformat())
        for field, value in payload.items():
            if isinstance(value, (int, float)):
                point = point.field(field, value)
            elif isinstance(value, bool):
                point = point.field(field, int(value))

        point = point.time(timestamp)
        try:
            self.write_api.write(bucket=self.config["influxdb"]["bucket"], record=point)
            log.debug("Written: %s %s", msg.topic, payload)
        except Exception as exc:
            log.error("InfluxDB write error: %s", exc)

    def start(self):
        self.mqttc.connect_async(
            self.config["mqtt"]["broker"],
            self.config["mqtt"]["port"],
        )
        self.mqttc.loop_start()
        self._running = True
        log.info("MQTT sensor ingester started on topic %s", self.config["mqtt"]["topic"])

    def run(self):
        self.start()
        while self._running:
            threading.Event().wait(1)

    def shutdown(self):
        log.info("Shutting down ...")
        self._running = False
        self.mqttc.loop_stop()
        self.mqttc.disconnect()
        self.influx.close()
        log.info("Disconnected.")


def main():
    ingester = MQTTSensorIngester(CONFIG)
    signal.signal(signal.SIGINT, lambda s, f: ingester.shutdown())
    signal.signal(signal.SIGTERM, lambda s, f: ingester.shutdown())
    try:
        ingester.run()
    except Exception as exc:
        log.error("Fatal error: %s", exc)
        sys.exit(1)


if __name__ == "__main__":
    main()
