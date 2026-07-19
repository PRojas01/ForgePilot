import asyncio
import json
import os
from typing import Any, Callable, Dict, List, Optional
from dataclasses import dataclass, field
from functools import wraps

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from library.logger import get_logger

logger = get_logger("forgepilot.server")

_MCP_TOKEN = os.environ.get("FORGEPILOT_MCP_TOKEN", "")
if not _MCP_TOKEN:
    raise RuntimeError(
        "FORGEPILOT_MCP_TOKEN is not set. "
        "MCP server refuses to start without authentication. "
        "Set the environment variable to a strong, random token."
    )


class ToolDefinition(BaseModel):
    name: str
    description: str
    parameters: Dict[str, Any] = {}


class ToolCallRequest(BaseModel):
    name: str
    arguments: Dict[str, Any] = {}


class ToolCallResponse(BaseModel):
    success: bool
    result: Any = None
    error: Optional[str] = None


@dataclass
class MCPServer:
    name: str
    version: str = "1.0.0"
    host: str = "127.0.0.1"
    port: int = 8080
    _tools: Dict[str, Callable] = field(default_factory=dict)
    _tool_definitions: Dict[str, ToolDefinition] = field(default_factory=dict)
    _resources: Dict[str, Any] = field(default_factory=dict)
    _devices: List[Any] = field(default_factory=list)
    _app: Optional[FastAPI] = field(default=None, init=False)

    def __post_init__(self):
        self._app = FastAPI(
            title=f"ForgePilot MCP - {self.name}",
            version=self.version,
            description="ForgePilot MCP Server for Industrial Equipment",
        )
        self._setup_auth_middleware()
        self._setup_routes()

    def _setup_auth_middleware(self):
        token = _MCP_TOKEN
        server_name = self.name

        @self._app.middleware("http")
        async def _mcp_auth_log(request: Request, call_next):
            client_ip = request.client.host if request.client else "unknown"
            logger.info("MCP %s %s %s from %s", server_name, request.method, request.url.path, client_ip)

            if request.url.path == "/health":
                return await call_next(request)

            auth = request.headers.get("authorization", "")
            if auth != f"Bearer {token}":
                logger.warning("MCP %s: unauthorized access attempt from %s", server_name, client_ip)
                return JSONResponse(status_code=401, content={"error": "Unauthorized. Set FORGEPILOT_MCP_TOKEN and send Bearer token."})

            return await call_next(request)

    def _setup_routes(self):
        @self._app.get("/")
        async def root():
            return {
                "name": self.name,
                "version": self.version,
                "protocol": "mcp",
                "protocol_version": "2024-11-05",
            }

        @self._app.get("/mcp/tools")
        async def list_tools():
            return [
                {
                    "name": defn.name,
                    "description": defn.description,
                    "inputSchema": {"type": "object", "properties": defn.parameters},
                }
                for defn in self._tool_definitions.values()
            ]

        @self._app.post("/mcp/tools/call")
        async def call_tool(request: ToolCallRequest):
            if request.name not in self._tools:
                raise HTTPException(404, f"Tool '{request.name}' not found")
            try:
                tool_func = self._tools[request.name]
                if asyncio.iscoroutinefunction(tool_func):
                    result = await tool_func(**request.arguments)
                else:
                    result = tool_func(**request.arguments)
                return ToolCallResponse(success=True, result=result)
            except Exception as e:
                logger.error("Tool execution failed: tool=%s error=%s", request.name, e)
                return ToolCallResponse(success=False, error=str(e))

        @self._app.post("/mcp/tools/{tool_name}/call")
        async def call_tool_by_name(tool_name: str, arguments: Dict[str, Any] = {}):
            if tool_name not in self._tools:
                raise HTTPException(404, f"Tool '{tool_name}' not found")
            try:
                tool_func = self._tools[tool_name]
                if asyncio.iscoroutinefunction(tool_func):
                    result = await tool_func(**arguments)
                else:
                    result = tool_func(**arguments)
                return result
            except Exception as e:
                logger.error("Tool execution failed: tool=%s error=%s", tool_name, e)
                raise HTTPException(500, str(e))

        @self._app.get("/mcp/resources")
        async def list_resources():
            return {"resources": list(self._resources.values())}

        @self._app.get("/health")
        async def health():
            return {"status": "healthy", "devices_connected": len(self._devices)}

    def tool(self, name: str, description: str = None):
        def decorator(func: Callable):
            desc = description or func.__doc__ or f"Tool: {name}"
            self._tools[name] = func
            self._tool_definitions[name] = ToolDefinition(
                name=name, description=desc.strip(), parameters={}
            )
            logger.info("Registered tool: %s", name)

            @wraps(func)
            async def wrapper(*args, **kwargs):
                if asyncio.iscoroutinefunction(func):
                    return await func(*args, **kwargs)
                return func(*args, **kwargs)

            return wrapper

        return decorator

    def register_device(self, device):
        self._devices.append(device)
        logger.info("Registered device: %s", device)

    def register_resource(self, uri: str, name: str, description: str, mime_type: str = "application/json"):
        self._resources[uri] = {
            "uri": uri,
            "name": name,
            "description": description,
            "mime_type": mime_type,
        }
        logger.info("Registered resource: %s", uri)

    def run(self, host: str = None, port: int = None):
        import uvicorn
        host = host or self.host
        port = port or self.port
        logger.info("Starting ForgePilot MCP Server on %s:%s", host, port)
        uvicorn.run(self._app, host=host, port=port)

    async def run_async(self, host: str = None, port: int = None):
        import uvicorn
        host = host or self.host
        port = port or self.port
        config = uvicorn.Config(self._app, host=host, port=port)
        server = uvicorn.Server(config)
        await server.serve()
