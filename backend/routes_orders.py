"""Order lifecycle routes + timer + Keep/Return decision."""
from datetime import datetime, timezone, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

from auth import get_current_user, require_roles
from database import get_db
from models import Role, User, Order, OrderItem, OrderState, PaymentStatus
from ws_manager import manager

router = APIRouter(prefix="/orders", tags=["orders"])

DELIVERY_FEE = 40.0
TRY_ON_MINUTES = 10
OVERTIME_RATE_PER_MIN = 10.0
PLATFORM_FEE_PERCENT = 0.10


# ---------- Payload models ----------
class OrderItemIn(BaseModel):
    product_id: str
    quantity: int = 1


class OrderCreate(BaseModel):
    items: list[OrderItemIn]
    delivery_address: str
    delivery_lat: float
    delivery_lng: float


# ---------- Utilities ----------
async def _load_products(db, product_ids: list[str]) -> dict:
    docs = await db.products.find({"id": {"$in": product_ids}}, {"_id": 0}).to_list(200)
    return {d["id"]: d for d in docs}


def _effective_price(p: dict) -> float:
    if p.get("admin_override_price") is not None:
        return float(p["admin_override_price"])
    return float(p["price"])


# ---------- Customer creates order (pending payment) ----------
@router.post("/create")
async def create_order(payload: OrderCreate, user: User = Depends(require_roles(Role.CUSTOMER))):
    if not payload.items:
        raise HTTPException(status_code=400, detail="No items.")
    db = get_db()
    prods = await _load_products(db, [i.product_id for i in payload.items])
    if len(prods) != len({i.product_id for i in payload.items}):
        raise HTTPException(status_code=404, detail="One or more products missing.")

    store_ids = {p["store_id"] for p in prods.values()}
    if len(store_ids) > 1:
        raise HTTPException(status_code=400, detail="Order must be from a single store.")
    store_id = store_ids.pop()

    items: list[OrderItem] = []
    subtotal = 0.0
    for it in payload.items:
        p = prods[it.product_id]
        price = _effective_price(p)
        items.append(
            OrderItem(
                product_id=p["id"],
                name=p["name"],
                size=p["size"],
                price=price,
                image_url=p["image_url"],
                quantity=it.quantity,
            )
        )
        subtotal += price * it.quantity

    total = round(subtotal + DELIVERY_FEE, 2)
    order = Order(
        customer_id=user.id,
        store_id=store_id,
        items=items,
        subtotal=round(subtotal, 2),
        delivery_fee=DELIVERY_FEE,
        total_hold=total,
        delivery_address=payload.delivery_address,
        delivery_lat=payload.delivery_lat,
        delivery_lng=payload.delivery_lng,
        state=OrderState.PENDING_PAYMENT,
        payment_status=PaymentStatus.PENDING,
    )
    await db.orders.insert_one(order.model_dump())
    return order.model_dump()


# ---------- Fetch (customer / shop / agent / admin) ----------
@router.get("/{order_id}")
async def get_order(order_id: str, user: User = Depends(get_current_user)):
    db = get_db()
    o = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not o:
        raise HTTPException(status_code=404, detail="Order not found")
    # authorization
    if user.role == Role.CUSTOMER and o["customer_id"] != user.id:
        raise HTTPException(status_code=403, detail="Not your order")
    if user.role == Role.SHOP and o["store_id"] != user.store_id:
        raise HTTPException(status_code=403, detail="Not your store's order")
    if user.role == Role.AGENT and o.get("agent_id") not in (None, user.id):
        raise HTTPException(status_code=403, detail="Not your delivery")
    return o


@router.get("")
async def list_orders(user: User = Depends(get_current_user)):
    db = get_db()
    if user.role == Role.CUSTOMER:
        q = {"customer_id": user.id}
    elif user.role == Role.SHOP:
        q = {"store_id": user.store_id}
    elif user.role == Role.AGENT:
        q = {"$or": [{"agent_id": user.id}, {"agent_id": None, "state": {"$in": ["packed"]}}]}
    else:
        q = {}
    docs = await db.orders.find(q, {"_id": 0}).sort("created_at", -1).to_list(200)
    return docs


# ---------- Shop actions ----------
@router.post("/{order_id}/accept")
async def shop_accept(order_id: str, user: User = Depends(require_roles(Role.SHOP))):
    db = get_db()
    o = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not o or o["store_id"] != user.store_id:
        raise HTTPException(status_code=404, detail="Order not found")
    if o["state"] not in (OrderState.PAID.value,):
        raise HTTPException(status_code=400, detail="Order not paid yet")
    await db.orders.update_one({"id": order_id}, {"$set": {"state": OrderState.ACCEPTED.value}})
    await manager.broadcast(f"order:{order_id}", {"type": "state", "state": OrderState.ACCEPTED.value})
    return {"success": True}


@router.post("/{order_id}/pack")
async def shop_pack(order_id: str, user: User = Depends(require_roles(Role.SHOP))):
    db = get_db()
    o = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not o or o["store_id"] != user.store_id:
        raise HTTPException(status_code=404, detail="Order not found")
    if o["state"] != OrderState.ACCEPTED.value:
        raise HTTPException(status_code=400, detail="Order not in accepted state")
    await db.orders.update_one({"id": order_id}, {"$set": {"state": OrderState.PACKED.value}})
    await manager.broadcast(f"order:{order_id}", {"type": "state", "state": OrderState.PACKED.value})
    return {"success": True}


# ---------- Agent actions ----------
@router.post("/{order_id}/claim")
async def agent_claim(order_id: str, user: User = Depends(require_roles(Role.AGENT))):
    db = get_db()
    o = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not o:
        raise HTTPException(status_code=404, detail="Order not found")
    if o["state"] != OrderState.PACKED.value or o.get("agent_id"):
        raise HTTPException(status_code=400, detail="Order not available")
    await db.orders.update_one(
        {"id": order_id, "agent_id": None},
        {"$set": {"agent_id": user.id, "state": OrderState.EN_ROUTE.value}},
    )
    await manager.broadcast(f"order:{order_id}", {"type": "state", "state": OrderState.EN_ROUTE.value, "agent_id": user.id})
    return {"success": True}


@router.post("/{order_id}/arrived")
async def agent_arrived(order_id: str, user: User = Depends(require_roles(Role.AGENT))):
    db = get_db()
    o = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not o or o.get("agent_id") != user.id:
        raise HTTPException(status_code=404, detail="Order not found")
    if o["state"] != OrderState.EN_ROUTE.value:
        raise HTTPException(status_code=400, detail="Order not en-route")
    await db.orders.update_one({"id": order_id}, {"$set": {"state": OrderState.ARRIVED.value}})
    await manager.broadcast(f"order:{order_id}", {"type": "state", "state": OrderState.ARRIVED.value})
    return {"success": True}


@router.post("/{order_id}/start-tryon")
async def start_tryon(order_id: str, user: User = Depends(require_roles(Role.AGENT))):
    """Agent scans QR at doorstep -> timer begins."""
    db = get_db()
    o = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not o or o.get("agent_id") != user.id:
        raise HTTPException(status_code=404, detail="Order not found")
    if o["state"] not in (OrderState.ARRIVED.value, OrderState.EN_ROUTE.value):
        raise HTTPException(status_code=400, detail="Not at doorstep")
    now = datetime.now(timezone.utc)
    ends = now + timedelta(minutes=TRY_ON_MINUTES)
    await db.orders.update_one(
        {"id": order_id},
        {
            "$set": {
                "state": OrderState.TRY_ON.value,
                "try_on_started_at": now.isoformat(),
                "try_on_ends_at": ends.isoformat(),
            }
        },
    )
    await manager.broadcast(
        f"order:{order_id}",
        {
            "type": "timer_start",
            "state": OrderState.TRY_ON.value,
            "try_on_started_at": now.isoformat(),
            "try_on_ends_at": ends.isoformat(),
        },
    )
    return {"success": True, "try_on_ends_at": ends.isoformat()}


# ---------- Customer decision (Keep / Return) ----------
class DecisionPayload(BaseModel):
    decision: str   # "keep" | "return"


def _compute_overtime(o: dict) -> tuple[int, float]:
    if not o.get("try_on_ends_at"):
        return 0, 0.0
    ends = datetime.fromisoformat(o["try_on_ends_at"])
    now = datetime.now(timezone.utc)
    if now <= ends:
        return 0, 0.0
    minutes = int((now - ends).total_seconds() // 60) + 1  # round up
    return minutes, round(minutes * OVERTIME_RATE_PER_MIN, 2)


@router.post("/{order_id}/decide")
async def decide(order_id: str, payload: DecisionPayload, user: User = Depends(require_roles(Role.CUSTOMER))):
    if payload.decision not in ("keep", "return"):
        raise HTTPException(status_code=400, detail="Invalid decision")
    db = get_db()
    o = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not o or o["customer_id"] != user.id:
        raise HTTPException(status_code=404, detail="Order not found")
    if o["state"] not in (OrderState.TRY_ON.value, OrderState.OVERTIME.value):
        raise HTTPException(status_code=400, detail="Not in try-on window")

    overtime_min, overtime_fee = _compute_overtime(o)

    now = datetime.now(timezone.utc).isoformat()
    new_state = OrderState.KEPT.value if payload.decision == "keep" else OrderState.RETURNED.value
    new_pay = PaymentStatus.CAPTURED.value if payload.decision == "keep" else PaymentStatus.RELEASED.value

    # split calc for informational purposes (real Stripe Connect transfers would go here)
    subtotal = float(o["subtotal"])
    delivery_fee = float(o.get("delivery_fee", DELIVERY_FEE))
    platform_fee = round(subtotal * PLATFORM_FEE_PERCENT, 2)
    shop_payout = round(subtotal - platform_fee, 2) if payload.decision == "keep" else 0.0
    agent_payout = round(delivery_fee + overtime_fee, 2) if payload.decision == "keep" else round(delivery_fee, 2)

    await db.orders.update_one(
        {"id": order_id},
        {
            "$set": {
                "state": new_state,
                "payment_status": new_pay,
                "decision": payload.decision,
                "decision_at": now,
                "overtime_fee": overtime_fee,
            }
        },
    )
    await manager.broadcast(
        f"order:{order_id}",
        {
            "type": "decision",
            "state": new_state,
            "decision": payload.decision,
            "overtime_fee": overtime_fee,
            "shop_payout": shop_payout,
            "agent_payout": agent_payout,
            "platform_fee": platform_fee if payload.decision == "keep" else 0,
        },
    )
    return {
        "success": True,
        "decision": payload.decision,
        "overtime_minutes": overtime_min,
        "overtime_fee": overtime_fee,
        "shop_payout": shop_payout,
        "agent_payout": agent_payout,
        "platform_fee": platform_fee if payload.decision == "keep" else 0,
    }


@router.get("/{order_id}/timer")
async def order_timer(order_id: str, user: User = Depends(get_current_user)):
    db = get_db()
    o = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not o:
        raise HTTPException(status_code=404, detail="Order not found")
    overtime_min, overtime_fee = _compute_overtime(o)
    # promote to OVERTIME state
    if o["state"] == OrderState.TRY_ON.value and overtime_min > 0:
        await db.orders.update_one({"id": order_id}, {"$set": {"state": OrderState.OVERTIME.value}})
        o["state"] = OrderState.OVERTIME.value
    return {
        "state": o["state"],
        "try_on_started_at": o.get("try_on_started_at"),
        "try_on_ends_at": o.get("try_on_ends_at"),
        "server_now": datetime.now(timezone.utc).isoformat(),
        "overtime_minutes": overtime_min,
        "overtime_fee": overtime_fee,
    }
