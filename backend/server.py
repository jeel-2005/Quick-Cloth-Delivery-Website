"""Main FastAPI app: routers + WebSockets + Stripe webhook + seed."""
import os
import logging
from pathlib import Path

from fastapi import FastAPI, APIRouter, Request, WebSocket, WebSocketDisconnect
from starlette.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

from database import get_db, close_db  # noqa: E402
from ws_manager import manager  # noqa: E402
from routes_auth import router as auth_router  # noqa: E402
from routes_catalog import router as catalog_router  # noqa: E402
from routes_orders import router as orders_router  # noqa: E402
from routes_payments import router as payments_router  # noqa: E402
from routes_sos import router as sos_router  # noqa: E402
from routes_admin import router as admin_router  # noqa: E402
from seed import run_seed  # noqa: E402


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)

app = FastAPI(title="Trialrun · 10-Minute Try-On Marketplace")

api = APIRouter(prefix="/api")


@api.get("/")
async def root():
    return {"message": "Trialrun — 10-Minute Try-On Marketplace API", "ok": True}


@api.get("/health")
async def health():
    return {"status": "healthy"}


# ---- Stripe webhook ----
@api.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    """Receive Stripe events (kept minimal — polling handles the primary flow)."""
    try:
        from emergentintegrations.payments.stripe.checkout import StripeCheckout

        api_key = os.environ.get("STRIPE_API_KEY", "sk_test_emergent")
        webhook_url = f"{str(request.base_url).rstrip('/')}/api/webhook/stripe"
        checkout = StripeCheckout(api_key=api_key, webhook_url=webhook_url)
        body = await request.body()
        signature = request.headers.get("Stripe-Signature")
        event = await checkout.handle_webhook(body, signature)
        logger.info(f"stripe webhook event: {event.event_type}")
        return {"received": True}
    except Exception as e:
        logger.exception(f"webhook error: {e}")
        return {"received": False, "error": str(e)}


# ---- WebSockets ----
@app.websocket("/api/ws/{channel}")
async def ws_channel(websocket: WebSocket, channel: str):
    """Generic channel WS: order:{id}, admin:sos, shop:{store_id}, agent:{agent_id}"""
    await manager.connect(channel, websocket)
    try:
        while True:
            # keepalive — echo any client ping
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        await manager.disconnect(channel, websocket)
    except Exception:
        await manager.disconnect(channel, websocket)


# Attach sub-routers under /api
api.include_router(auth_router)
api.include_router(catalog_router)
api.include_router(orders_router)
api.include_router(payments_router)
api.include_router(sos_router)
api.include_router(admin_router)

app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def _startup():
    logger.info("Starting up — running seed")
    try:
        await run_seed()
    except Exception as e:
        logger.exception(f"seed failed: {e}")


@app.on_event("shutdown")
async def _shutdown():
    close_db()
