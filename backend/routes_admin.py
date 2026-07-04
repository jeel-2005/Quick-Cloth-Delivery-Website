"""Admin-only routes: users, override product price, escrow ledger."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from auth import require_roles
from database import get_db
from models import Role, User

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/users")
async def all_users(_: User = Depends(require_roles(Role.ADMIN))):
    db = get_db()
    docs = await db.users.find({}, {"_id": 0}).to_list(1000)
    return docs


@router.post("/users/{user_id}/ban")
async def ban_user(user_id: str, _: User = Depends(require_roles(Role.ADMIN))):
    db = get_db()
    await db.users.update_one({"id": user_id}, {"$set": {"banned": True}})
    return {"success": True}


@router.post("/users/{user_id}/unban")
async def unban_user(user_id: str, _: User = Depends(require_roles(Role.ADMIN))):
    db = get_db()
    await db.users.update_one({"id": user_id}, {"$set": {"banned": False}})
    return {"success": True}


@router.delete("/users/{user_id}")
async def delete_user(user_id: str, _: User = Depends(require_roles(Role.ADMIN))):
    db = get_db()
    await db.users.delete_one({"id": user_id})
    return {"success": True}


class PriceOverride(BaseModel):
    admin_override_price: float | None


@router.post("/products/{product_id}/override-price")
async def override_price(
    product_id: str, payload: PriceOverride, _: User = Depends(require_roles(Role.ADMIN))
):
    db = get_db()
    r = await db.products.update_one(
        {"id": product_id}, {"$set": {"admin_override_price": payload.admin_override_price}}
    )
    if r.matched_count == 0:
        raise HTTPException(status_code=404, detail="Product missing")
    return {"success": True}


@router.get("/escrow")
async def escrow_ledger(_: User = Depends(require_roles(Role.ADMIN))):
    db = get_db()
    txns = await db.payment_transactions.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    orders_ids = [t["order_id"] for t in txns]
    orders = {
        o["id"]: o
        for o in await db.orders.find({"id": {"$in": orders_ids}}, {"_id": 0}).to_list(500)
    }
    ledger = []
    for t in txns:
        o = orders.get(t["order_id"], {})
        ledger.append(
            {
                **t,
                "order_state": o.get("state"),
                "decision": o.get("decision"),
                "overtime_fee": o.get("overtime_fee", 0),
            }
        )
    return ledger


@router.get("/orders")
async def all_orders(_: User = Depends(require_roles(Role.ADMIN))):
    db = get_db()
    docs = await db.orders.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return docs


@router.get("/stats")
async def stats(_: User = Depends(require_roles(Role.ADMIN))):
    db = get_db()
    users_count = await db.users.count_documents({})
    stores_count = await db.stores.count_documents({})
    products_count = await db.products.count_documents({})
    orders_count = await db.orders.count_documents({})
    active_sos = await db.sos_alerts.count_documents({"status": "active"})
    return {
        "users": users_count,
        "stores": stores_count,
        "products": products_count,
        "orders": orders_count,
        "active_sos": active_sos,
    }
