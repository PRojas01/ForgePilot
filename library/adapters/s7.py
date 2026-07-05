import asyncio
import logging
from concurrent.futures import ThreadPoolExecutor
from typing import Any, List, Optional

from library.adapters.base import BaseAdapter

logger = logging.getLogger("forgepilot.s7")

_s7_executor = ThreadPoolExecutor(max_workers=4, thread_name_prefix="s7")

def _import_snap7():
    global snap7, get_bool, get_dword, get_int, get_real, get_word, set_bool, set_dword, set_int, set_real, set_word
    import snap7
    from snap7.util import get_bool, get_dword, get_int, get_real, get_word, set_bool, set_dword, set_int, set_real, set_word
    try:
        from snap7.types import Areas  # python-snap7 < 2.0
    except ModuleNotFoundError:
        from snap7.type import Areas  # python-snap7 >= 2.0 renamed types -> type
    return snap7, Areas


class S7Adapter(BaseAdapter):
    DB = 1
    _snap7 = None
    _Areas = None
    AREA_MAP = {}

    def __init__(
        self,
        host: str = "192.168.0.1",
        port: int = 102,
        device_name: str = "s7-plc",
        rack: int = 0,
        slot: int = 2,
        db_number: int = 1,
    ):
        super().__init__(host, port, device_name)
        self.rack = rack
        self.slot = slot
        self.db_number = db_number
        self._client = None
        self._init_snap7()

    @classmethod
    def _init_snap7(cls):
        if cls._snap7 is None:
            s7, Areas = _import_snap7()
            cls._snap7 = s7
            cls._Areas = Areas
            cls.AREA_MAP = {
                "db": Areas.DB, "input": Areas.PE, "output": Areas.PA,
                "merker": Areas.MK, "timer": Areas.TM, "counter": Areas.CT,
            }

    @property
    def protocol_name(self) -> str:
        return "s7"

    async def connect(self) -> bool:
        try:
            def _sync_connect():
                c = self._snap7.client.Client()
                c.connect(self.host, self.rack, self.slot)
                return c
            self._client = await asyncio.get_event_loop().run_in_executor(_s7_executor, _sync_connect)
            self._connected = True
            logger.info("S7 connected to %s (rack=%s, slot=%s)", self.host, self.rack, self.slot)
            return True
        except Exception as e:
            logger.error("S7 connection error: %s", e)
            self._connected = False
            return False

    async def disconnect(self) -> None:
        if self._client:
            def _sync_disconnect():
                self._client.disconnect()
                self._client.destroy()
            await asyncio.get_event_loop().run_in_executor(_s7_executor, _sync_disconnect)
            self._connected = False

    async def read(self, address: str) -> Any:
        if not self._connected or not self._client:
            return None
        parts = address.replace(" ", "").split(".")
        if len(parts) >= 3:
            area_str = parts[0]
            byte_str = parts[1]
            bit_str = parts[2] if len(parts) > 2 else None
            area = self.AREA_MAP.get(area_str)
            byte_addr = int(byte_str)
            if area is not None:
                if bit_str is not None:
                    return await self.read_bit(area, byte_addr, int(bit_str))
                return await self.read_byte(area, byte_addr)
        try:
            db = int(parts[0])
        except ValueError:
            db = self.db_number
        return await self.read_db(db)

    async def write(self, address: str, value: Any) -> bool:
        if not self._connected or not self._client:
            return False
        parts = address.replace(" ", "").split(".")
        if len(parts) >= 3:
            area_str = parts[0]
            byte_str = parts[1]
            bit_str = parts[2] if len(parts) > 2 else None
            area = self.AREA_MAP.get(area_str)
            byte_addr = int(byte_str)
            if area is not None:
                if bit_str is not None:
                    return await self.write_bit(area, byte_addr, int(bit_str), bool(value))
                return await self.write_byte(area, byte_addr, value)
        return False

    async def read_db(self, db_number: int = None, start: int = 0, size: int = 4) -> Optional[bytes]:
        if not self._connected or not self._client:
            return None
        try:
            db = db_number or self.db_number
            data = await asyncio.get_event_loop().run_in_executor(
                _s7_executor, lambda: self._client.db_read(db, start, size))
            return data
        except Exception as e:
            logger.error("S7 DB read error: %s", e)
            return None

    async def write_db(self, db_number: int, start: int, data: bytes) -> bool:
        if not self._connected or not self._client:
            return False
        try:
            await asyncio.get_event_loop().run_in_executor(
                _s7_executor, lambda: self._client.db_write(db_number, start, data))
            return True
        except Exception as e:
            logger.error("S7 DB write error: %s", e)
            return False

    async def read_bit(self, area: int, byte_addr: int, bit: int) -> Optional[bool]:
        if not self._connected or not self._client:
            return None
        try:
            data = await asyncio.get_event_loop().run_in_executor(
                _s7_executor, lambda: self._client.read_area(area, 0, byte_addr, 1))
            return get_bool(data, 0, bit)
        except Exception as e:
            logger.error("S7 bit read error: %s", e)
            return None

    async def write_bit(self, area: int, byte_addr: int, bit: int, value: bool) -> bool:
        if not self._connected or not self._client:
            return False
        try:
            def _sync_write():
                data = self._client.read_area(area, 0, byte_addr, 1)
                set_bool(data, 0, bit, value)
                self._client.write_area(area, 0, byte_addr, data)
                return True
            return await asyncio.get_event_loop().run_in_executor(_s7_executor, _sync_write)
        except Exception as e:
            logger.error("S7 bit write error: %s", e)
            return False

    async def read_int(self, db_number: int, start: int) -> Optional[int]:
        data = await self.read_db(db_number, start, 2)
        if data:
            return get_int(data, 0)
        return None

    async def read_real(self, db_number: int, start: int) -> Optional[float]:
        data = await self.read_db(db_number, start, 4)
        if data:
            return get_real(data, 0)
        return None

    async def read_dword(self, db_number: int, start: int) -> Optional[int]:
        data = await self.read_db(db_number, start, 4)
        if data:
            return get_dword(data, 0)
        return None
