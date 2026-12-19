"""Local-only live wearable demonstration. Never stores or returns the token."""
import asyncio
import json
import os
from urllib.parse import urlencode, urlsplit

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from websockets import connect

router = APIRouter(prefix="/api/wearable", tags=["wearable"])

@router.websocket("/live")
async def wearable_live(ws: WebSocket):
    origin = urlsplit(ws.headers.get("origin", ""))
    if (not ws.client or ws.client.host not in {"127.0.0.1", "::1"}
            or origin.scheme not in {"http", "https"}
            or origin.hostname not in {"localhost", "127.0.0.1", "::1"}
            or origin.netloc != ws.headers.get("host")):
        await ws.close(code=1008)
        return
    await ws.accept()
    token = os.getenv("PULSOID_API_TOKEN", "").strip()
    if not token:
        await ws.send_json({"status": "not_configured"})
        await ws.close()
        return
    uri = "wss://dev.pulsoid.net/api/v1/data/real_time?" + urlencode({"access_token": token})
    try:
        async with connect(uri, open_timeout=10, close_timeout=2) as upstream:
            await ws.send_json({"status": "waiting"})
            while True:
                try:
                    raw = await asyncio.wait_for(upstream.recv(), timeout=10)
                except asyncio.TimeoutError:
                    await ws.send_json({"status": "waiting"})
                    continue
                try:
                    m = json.loads(raw)
                    bpm = m["data"]["heart_rate"]
                    ts = m["measured_at"]
                    if type(bpm) is not int or not 0 < bpm <= 300 or type(ts) is not int:
                        continue
                except (ValueError, KeyError, TypeError):
                    continue
                await ws.send_json({"status": "live", "bpm": bpm, "measured_at": ts})
    except WebSocketDisconnect:
        pass
    except Exception:
        # Do not log upstream exception: its URL may contain the credential.
        try:
            await ws.send_json({"status": "error"})
        except Exception:
            pass
    finally:
        try:
            await ws.close()
        except Exception:
            pass
