import logging
import os
from datetime import datetime
from typing import Any, Dict, List, Optional

from influxdb_client import InfluxDBClient
from influxdb_client.client.write_api import SYNCHRONOUS

from library.adapters.base import BaseAdapter

logger = logging.getLogger("forgepilot.database")


class IndustrialDatabaseAdapter(BaseAdapter):
    def __init__(
        self,
        host: str = "localhost",
        port: int = 8086,
        device_name: str = "industrial-db",
        token: str = None,
        org: str = "forgepilot",
        bucket: str = "industrial_data",
        database_type: str = "influxdb",
    ):
        super().__init__(host, port, device_name)
        self.token = token or os.environ.get("INFLUXDB_TOKEN") or ""
        self.org = org
        self.bucket = bucket
        self.database_type = database_type
        self._client: Optional[InfluxDBClient] = None
        self._write_api = None
        self._query_api = None

    @property
    def protocol_name(self) -> str:
        return f"{self.database_type}"

    async def connect(self) -> bool:
        try:
            url = f"http://{self.host}:{self.port}"
            self._client = InfluxDBClient(url=url, token=self.token, org=self.org)
            if not self._client.ping():
                logger.error("Industrial DB unreachable at %s", url)
                self._client.close()
                self._client = None
                self._connected = False
                return False
            self._write_api = self._client.write_api(write_options=SYNCHRONOUS)
            self._query_api = self._client.query_api()
            self._connected = True
            logger.info("Industrial DB connected to %s", url)
            return True
        except Exception as e:
            logger.error("DB connection error: %s", e)
            self._connected = False
            return False

    async def disconnect(self) -> None:
        if self._client:
            self._client.close()
            self._connected = False

    async def read(self, address: str) -> Any:
        return await self.query(address)

    async def write(self, address: str, value: Any) -> bool:
        return await self.write_point(address, value)

    async def write_point(
        self, measurement: str, fields: Dict[str, Any], tags: Dict[str, str] = None
    ) -> bool:
        if not self._connected or not self._write_api:
            return False
        try:
            from influxdb_client import Point
            point = Point(measurement)
            if tags:
                for k, v in tags.items():
                    point = point.tag(k, v)
            for k, v in fields.items():
                point = point.field(k, v)
            self._write_api.write(bucket=self.bucket, record=point)
            return True
        except Exception as e:
            logger.error("DB write error: %s", e)
            return False

    async def write_raw(
        self, measurement: str, field_name: str, value: Any, tag_key: str = "device", tag_value: str = "unknown"
    ) -> bool:
        return await self.write_point(measurement, {field_name: value}, {tag_key: tag_value})

    async def write_sensor(
        self, sensor_id: str, value: float, unit: str = None
    ) -> bool:
        fields = {"value": value}
        if unit:
            fields["unit"] = unit
        return await self.write_point("sensor_data", fields, {"sensor_id": sensor_id})

    async def write_tag(
        self, tag_path: str, value: Any, quality: str = "good"
    ) -> bool:
        return await self.write_point(
            "opcua_tags", {"value": value, "quality": quality}, {"tag": tag_path}
        )

    async def write_event(
        self, event_type: str, message: str, severity: str = "info"
    ) -> bool:
        return await self.write_point(
            "events", {"message": message, "severity": severity}, {"event_type": event_type}
        )

    async def query(self, query: str) -> Optional[List[dict]]:
        if not self._connected or not self._query_api:
            return None
        try:
            tables = self._query_api.query(query, org=self.org)
            results = []
            for table in tables:
                for record in table.records:
                    results.append({
                        "time": record.get_time(),
                        "measurement": record.get_measurement(),
                        "field": record.get_field(),
                        "value": record.get_value(),
                        "tags": {k: v for k, v in record.values.items()
                                 if k not in ("_time", "_measurement", "_field", "_value", "result", "table")},
                    })
            return results
        except Exception as e:
            logger.error("DB query error: %s", e)
            return None

    async def get_recent(
        self, measurement: str, field: str = "value", limit: int = 100
    ) -> Optional[List[dict]]:
        q = f'from(bucket:"{self.bucket}") |> range(start:-24h) |> filter(fn:(r) => r._measurement == "{measurement}") |> filter(fn:(r) => r._field == "{field}") |> limit(n:{limit})'
        return await self.query(q)
