import asyncio
import logging
from typing import Any, List, Optional

from pymodbus.client import AsyncModbusTcpClient, AsyncModbusSerialClient
from pymodbus.exceptions import ModbusException

from library.adapters.base import BaseAdapter

logger = logging.getLogger("forgepilot.modbus")


class ModbusAdapter(BaseAdapter):
    def __init__(
        self,
        host: str = "localhost",
        port: int = 502,
        device_name: str = "modbus-device",
        unit_id: int = 1,
        mode: str = "tcp",
        serial_port: str = None,
        baudrate: int = 9600,
        timeout: float = 3.0,
    ):
        super().__init__(host, port, device_name)
        self.unit_id = unit_id
        self.mode = mode
        self.serial_port = serial_port
        self.baudrate = baudrate
        self.timeout = timeout
        self._client = None

    @property
    def protocol_name(self) -> str:
        return f"modbus-{self.mode}"

    async def connect(self) -> bool:
        try:
            if self.mode == "tcp":
                self._client = AsyncModbusTcpClient(
                    host=self.host, port=self.port, timeout=self.timeout
                )
            else:
                self._client = AsyncModbusSerialClient(
                    port=self.serial_port, baudrate=self.baudrate, timeout=self.timeout
                )
            connected = await self._client.connect()
            self._connected = connected
            if connected:
                logger.info("Modbus connected to %s:%s", self.host, self.port)
            return connected
        except Exception as e:
            logger.error("Modbus connection error: %s", e)
            self._connected = False
            return False

    async def disconnect(self) -> None:
        if self._client:
            self._client.close()
            self._connected = False

    async def read(self, address: int) -> Any:
        return await self.read_register(address)

    async def write(self, address: int, value: int) -> bool:
        return await self.write_register(address, value)

    async def read_register(self, address: int, unit_id: int = None) -> Optional[int]:
        if not self._connected:
            return None
        try:
            unit = unit_id or self.unit_id
            result = await self._client.read_holding_registers(
                address=address, count=1, slave=unit
            )
            if result.isError():
                return None
            return result.registers[0]
        except ModbusException:
            return None

    async def read_registers(
        self, address: int, count: int = 1, unit_id: int = None
    ) -> Optional[List[int]]:
        if not self._connected:
            return None
        try:
            unit = unit_id or self.unit_id
            result = await self._client.read_holding_registers(
                address=address, count=count, slave=unit
            )
            if result.isError():
                return None
            return list(result.registers)
        except ModbusException:
            return None

    async def write_register(
        self, address: int, value: int, unit_id: int = None
    ) -> bool:
        if not self._connected:
            return False
        try:
            unit = unit_id or self.unit_id
            result = await self._client.write_register(
                address=address, value=value, slave=unit
            )
            return not result.isError()
        except ModbusException:
            return False

    async def read_coils(
        self, address: int, count: int = 1, unit_id: int = None
    ) -> Optional[List[bool]]:
        if not self._connected:
            return None
        try:
            unit = unit_id or self.unit_id
            result = await self._client.read_coils(
                address=address, count=count, slave=unit
            )
            if result.isError():
                return None
            return list(result.bits[:count])
        except ModbusException:
            return None

    async def read_input_registers(
        self, address: int, count: int = 1, unit_id: int = None
    ) -> Optional[List[int]]:
        if not self._connected:
            return None
        try:
            unit = unit_id or self.unit_id
            result = await self._client.read_input_registers(
                address=address, count=count, slave=unit
            )
            if result.isError():
                return None
            return list(result.registers)
        except ModbusException:
            return None
