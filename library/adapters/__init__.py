from library.adapters.base import BaseAdapter

# Lazy imports — each adapter loads its deps only when instantiated
def ModbusAdapter(*a, **kw):
    from library.adapters.modbus import ModbusAdapter as _cls
    return _cls(*a, **kw)

def OPCUAAdapter(*a, **kw):
    from library.adapters.opcua import OPCUAAdapter as _cls
    return _cls(*a, **kw)

def MQTTAdapter(*a, **kw):
    from library.adapters.mqtt import MQTTAdapter as _cls
    return _cls(*a, **kw)

def S7Adapter(*a, **kw):
    from library.adapters.s7 import S7Adapter as _cls
    return _cls(*a, **kw)

def IndustrialDatabaseAdapter(*a, **kw):
    from library.adapters.database import IndustrialDatabaseAdapter as _cls
    return _cls(*a, **kw)

__all__ = [
    "BaseAdapter",
    "ModbusAdapter",
    "OPCUAAdapter",
    "MQTTAdapter",
    "S7Adapter",
    "IndustrialDatabaseAdapter",
]
