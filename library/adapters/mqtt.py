import asyncio
import json
import logging
from typing import Any, Callable, Dict, List, Optional

import paho.mqtt.client as mqtt
from paho.mqtt.client import MQTTMessage

from library.adapters.base import BaseAdapter

logger = logging.getLogger("forgepilot.mqtt")


class MQTTAdapter(BaseAdapter):
    def __init__(
        self,
        host: str = "localhost",
        port: int = 1883,
        device_name: str = "mqtt-device",
        client_id: str = None,
        username: str = None,
        password: str = None,
        use_tls: bool = False,
    ):
        super().__init__(host, port, device_name)
        self.client_id = client_id or f"forgepilot-{device_name}"
        self.username = username
        self.password = password
        self.use_tls = use_tls
        self._client: Optional[mqtt.Client] = None
        self._values: Dict[str, Any] = {}
        self._callbacks: Dict[str, List[Callable]] = {}
        self._loop: Optional[asyncio.AbstractEventLoop] = None

    @property
    def protocol_name(self) -> str:
        return "mqtt"

    async def connect(self) -> bool:
        try:
            self._loop = asyncio.get_event_loop()
            self._client = mqtt.Client(client_id=self.client_id)
            self._client.on_connect = self._on_connect
            self._client.on_message = self._on_message
            self._client.on_disconnect = self._on_disconnect
            if self.username and self.password:
                self._client.username_pw_set(self.username, self.password)
            if self.use_tls:
                self._client.tls_set()
            self._client.connect_async(self.host, self.port)
            self._client.loop_start()
            await asyncio.sleep(1)
            if self._client.is_connected():
                self._connected = True
                return True
            return False
        except Exception as e:
            logger.error("MQTT connection error: %s", e)
            self._connected = False
            return False

    async def disconnect(self) -> None:
        if self._client:
            self._client.loop_stop()
            self._client.disconnect()
            self._connected = False

    def _on_connect(self, client, userdata, flags, rc):
        if rc == 0:
            self._connected = True

    def _on_disconnect(self, client, userdata, rc):
        self._connected = False

    def _on_message(self, client, userdata, message: MQTTMessage):
        topic = message.topic
        try:
            payload = json.loads(message.payload.decode())
        except Exception:
            payload = message.payload.decode()
        self._values[topic] = payload
        if topic in self._callbacks:
            for callback in self._callbacks[topic]:
                if self._loop:
                    t, p, c = topic, payload, callback
                    self._loop.call_soon_threadsafe(
                        lambda t=t, p=p, c=c: asyncio.ensure_future(c(t, p))
                    )

    async def read(self, address: str) -> Any:
        return self.get_value(address)

    async def write(self, address: str, value: Any) -> bool:
        return await self.publish(address, value)

    def get_value(self, topic: str) -> Optional[Any]:
        return self._values.get(topic)

    def get_all_values(self) -> Dict[str, Any]:
        return self._values.copy()

    async def subscribe(self, topic: str, callback: Callable = None, qos: int = 0) -> bool:
        if not self._client or not self._connected:
            return False
        try:
            result, mid = self._client.subscribe(topic, qos)
            if callback:
                if topic not in self._callbacks:
                    self._callbacks[topic] = []
                self._callbacks[topic].append(callback)
            return result == mqtt.MQTT_ERR_SUCCESS
        except Exception as e:
            logger.error("MQTT subscribe error: %s", e)
            return False

    async def publish(self, topic: str, payload: Any, qos: int = 0, retain: bool = False) -> bool:
        if not self._client or not self._connected:
            return False
        try:
            message = json.dumps(payload) if isinstance(payload, (dict, list)) else str(payload)
            result = self._client.publish(topic, message, qos, retain)
            return result.rc == mqtt.MQTT_ERR_SUCCESS
        except Exception as e:
            logger.error("MQTT publish error: %s", e)
            return False
