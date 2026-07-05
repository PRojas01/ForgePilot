#!/usr/bin/env python3
"""ForgePilot OPC UA Industrial Data Collector."""

import csv
import logging
import signal
import sys
import threading
from datetime import datetime
from pathlib import Path

from opcua import Client, ua

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
log = logging.getLogger("forgepilot.opcua")

CONFIG = {
    "endpoint": "opc.tcp://192.168.1.10:4840",
    "timeout": 10,
    "publish_interval": 500,
    "csv_path": "data/opcua_log.csv",
    "variables": [
        {"name": "Temperature", "node_id": "ns=2;s=PLC.Temperature"},
        {"name": "Pressure", "node_id": "ns=2;s=PLC.Pressure"},
        {"name": "FlowRate", "node_id": "ns=2;s=PLC.FlowRate"},
        {"name": "MotorSpeed", "node_id": "ns=2;s=PLC.MotorSpeed"},
        {"name": "Status", "node_id": "ns=2;s=PLC.Status"},
    ],
}


class OPCUACollector:
    """Connects to an OPC UA server and subscribes to variable changes."""

    def __init__(self, config: dict):
        self.config = config
        self.client = Client(config["endpoint"], timeout=config["timeout"])
        self.client.set_user("forgepilot")
        self.client.set_password("changeme")
        self._running = False
        self._subscription = None
        self._csv_lock = threading.Lock()

    def connect(self):
        log.info("Connecting to %s ...", self.config["endpoint"])
        self.client.connect()
        self.client.load_type_definitions()
        log.info("Connected. Server: %s", self.client.get_server_info().SoftwareVersion)

    def _setup_csv(self):
        path = Path(self.config["csv_path"])
        path.parent.mkdir(parents=True, exist_ok=True)
        if not path.exists():
            with open(path, "w", newline="") as f:
                writer = csv.writer(f)
                writer.writerow(["Timestamp"] + [v["name"] for v in self.config["variables"]])

    def _datachange_notification(self, node, val, data):
        tstamp = datetime.now().isoformat()
        log.debug("DataChange: %s = %s", node, val)
        row = {v["name"]: None for v in self.config["variables"]}
        for sub in self._handlers:
            if sub["node"] == node:
                row[sub["name"]] = val
        row["Timestamp"] = tstamp
        with self._csv_lock:
            with open(self.config["csv_path"], "a", newline="") as f:
                writer = csv.DictWriter(f, fieldnames=list(row.keys()))
                writer.writerow(row)

    def subscribe(self):
        self._setup_csv()
        objects = self.client.get_objects_node()
        self._handlers = []
        for var_cfg in self.config["variables"]:
            node = self.client.get_node(var_cfg["node_id"])
            handler = SubHandler(var_cfg["name"], self._datachange_notification)
            self._handlers.append({"node": node, "name": var_cfg["name"]})
        sub = self.client.create_subscription(
            self.config["publish_interval"], SubHandler("collector", self._datachange_notification)
        )
        for h in self._handlers:
            sub.subscribe_data_change(h["node"])
        self._subscription = sub
        log.info("Subscribed to %d variables.", len(self._handlers))

    def run(self):
        self._running = True
        log.info("Collector running. Press Ctrl+C to stop.")
        while self._running:
            threading.Event().wait(1)

    def shutdown(self):
        log.info("Shutting down ...")
        self._running = False
        if self._subscription:
            self._subscription.delete()
        self.client.disconnect()
        log.info("Disconnected.")


class SubHandler:
    def __init__(self, name, callback):
        self.name = name
        self.callback = callback

    def datachange_notification(self, node, val, data):
        self.callback(node, val, data)


def main():
    collector = OPCUACollector(CONFIG)
    signal.signal(signal.SIGINT, lambda s, f: collector.shutdown())
    signal.signal(signal.SIGTERM, lambda s, f: collector.shutdown())
    try:
        collector.connect()
        collector.subscribe()
        collector.run()
    except Exception as exc:
        log.error("Fatal error: %s", exc)
        sys.exit(1)


if __name__ == "__main__":
    main()
