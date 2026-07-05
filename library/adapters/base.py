from abc import ABC, abstractmethod
from typing import Any, Dict, Optional
from dataclasses import dataclass


@dataclass
class DeviceInfo:
    name: str
    protocol: str
    host: str
    port: int
    connected: bool = False
    metadata: Dict[str, Any] = None

    def __post_init__(self):
        if self.metadata is None:
            self.metadata = {}


class BaseAdapter(ABC):
    def __init__(self, host: str, port: int, device_name: str = "device"):
        self.host = host
        self.port = port
        self.device_name = device_name
        self._connected = False

    @property
    def info(self) -> DeviceInfo:
        return DeviceInfo(
            name=self.device_name,
            protocol=self.protocol_name,
            host=self.host,
            port=self.port,
            connected=self._connected,
        )

    @property
    @abstractmethod
    def protocol_name(self) -> str:
        pass

    @abstractmethod
    async def connect(self) -> bool:
        pass

    @abstractmethod
    async def disconnect(self) -> None:
        pass

    @abstractmethod
    async def read(self, address: Any) -> Any:
        pass

    @abstractmethod
    async def write(self, address: Any, value: Any) -> bool:
        pass

    async def __aenter__(self):
        await self.connect()
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        await self.disconnect()

    def __str__(self) -> str:
        return f"{self.protocol_name}://{self.host}:{self.port}/{self.device_name}"
