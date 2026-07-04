"""WebSocket connection manager for SOS broadcast + order/timer updates."""
from __future__ import annotations
import asyncio
import json
from typing import Dict, Set

from fastapi import WebSocket


class ConnectionManager:
    def __init__(self) -> None:
        # channel -> set of sockets
        self._channels: Dict[str, Set[WebSocket]] = {}
        self._lock = asyncio.Lock()

    async def connect(self, channel: str, ws: WebSocket) -> None:
        await ws.accept()
        async with self._lock:
            self._channels.setdefault(channel, set()).add(ws)

    async def disconnect(self, channel: str, ws: WebSocket) -> None:
        async with self._lock:
            if channel in self._channels:
                self._channels[channel].discard(ws)
                if not self._channels[channel]:
                    self._channels.pop(channel, None)

    async def broadcast(self, channel: str, payload: dict) -> None:
        async with self._lock:
            sockets = list(self._channels.get(channel, ()))
        data = json.dumps(payload, default=str)
        stale: list[WebSocket] = []
        for ws in sockets:
            try:
                await ws.send_text(data)
            except Exception:
                stale.append(ws)
        if stale:
            async with self._lock:
                for ws in stale:
                    self._channels.get(channel, set()).discard(ws)


manager = ConnectionManager()
