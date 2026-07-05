import logging
from typing import Any, List, Optional

from asyncua import Client

from library.adapters.base import BaseAdapter

logger = logging.getLogger("forgepilot.opcua")


class OPCUAAdapter(BaseAdapter):
    def __init__(
        self,
        host: str = "localhost",
        port: int = 4840,
        device_name: str = "opcua-device",
        endpoint: str = None,
        security_policy: str = None,
        username: str = None,
        password: str = None,
    ):
        super().__init__(host, port, device_name)
        if endpoint:
            self.endpoint = endpoint
        elif host.startswith("opc.tcp://"):
            self.endpoint = host
        else:
            self.endpoint = f"opc.tcp://{host}:{port}"
        self.security_policy = security_policy
        self.username = username
        self.password = password
        self._client: Optional[Client] = None

    @property
    def protocol_name(self) -> str:
        return "opcua"

    async def connect(self) -> bool:
        try:
            self._client = Client(url=self.endpoint)
            if self.username and self.password:
                self._client.set_user(self.username)
                self._client.set_password(self.password)
            await self._client.connect()
            self._connected = True
            logger.info("OPC UA connected to %s", self.endpoint)
            return True
        except Exception as e:
            logger.error("OPC UA connection error: %s", e)
            self._connected = False
            return False

    async def disconnect(self) -> None:
        if self._client:
            await self._client.disconnect()
            self._connected = False

    async def read(self, address: str) -> Any:
        if not self._connected or not self._client:
            return None
        try:
            node = self._client.get_node(address)
            return await node.read_value()
        except Exception as e:
            logger.error("OPC UA read error at %s: %s", address, e)
            return None

    async def write(self, address: str, value: Any) -> bool:
        if not self._connected or not self._client:
            return False
        try:
            node = self._client.get_node(address)
            await node.write_value(value)
            return True
        except Exception as e:
            logger.error("OPC UA write error at %s: %s", address, e)
            return False

    async def browse(self, node_id: str = None) -> List[dict]:
        if not self._connected or not self._client:
            return []
        try:
            parent = self._client.get_node(node_id) if node_id else self._client.get_root_node()
            children = await parent.get_children()
            result = []
            for child in children:
                try:
                    name = await child.read_browse_name()
                    result.append({
                        "node_id": str(child.nodeid),
                        "name": name.Name,
                        "namespace": name.NamespaceIndex,
                    })
                except Exception:
                    pass
            return result
        except Exception as e:
            logger.error("OPC UA browse error: %s", e)
            return []

    async def get_node_info(self, address: str) -> Optional[dict]:
        if not self._connected or not self._client:
            return None
        try:
            node = self._client.get_node(address)
            name = await node.read_browse_name()
            display_name = await node.read_display_name()
            return {
                "node_id": address,
                "name": name.Name,
                "display_name": display_name.Text,
            }
        except Exception as e:
            logger.error("OPC UA get info error: %s", e)
            return None
