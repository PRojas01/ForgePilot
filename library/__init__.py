from library.server import MCPServer

# Lazy adapter imports
def ModbusAdapter(*a, **kw):
    from library.adapters import ModbusAdapter as _f; return _f(*a, **kw)
def OPCUAAdapter(*a, **kw):
    from library.adapters import OPCUAAdapter as _f; return _f(*a, **kw)
def MQTTAdapter(*a, **kw):
    from library.adapters import MQTTAdapter as _f; return _f(*a, **kw)
def S7Adapter(*a, **kw):
    from library.adapters import S7Adapter as _f; return _f(*a, **kw)
def IndustrialDatabaseAdapter(*a, **kw):
    from library.adapters import IndustrialDatabaseAdapter as _f; return _f(*a, **kw)

__version__ = "1.0.0"
__all__ = [
    "MCPServer", "ModbusAdapter", "OPCUAAdapter",
    "MQTTAdapter", "S7Adapter", "IndustrialDatabaseAdapter",
]
