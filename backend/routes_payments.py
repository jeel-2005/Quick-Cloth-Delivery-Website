"""Stripe Escrow (pre-auth hold via Stripe Checkout) + polling status."""
import os
import logging
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

from emergentintegrations.payments.stripe.checkout import (
    StripeCheckout,
    CheckoutSessionRequest,
    CheckoutSessionResponse,
    CheckoutStatusResponse,
)

from auth import get_current_user, require_roles
from database import get_db
from models import Role, User, PaymentTransaction, PaymentStatus, OrderState
from ws_manager import manager

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/payments", tags=["payments"])

STRIPE_API_KEY = os.environ.get("STRIPE_API_KEY", "sk_test_emergent")


class HoldRequest(BaseModel):
    order_id: str
    origin_url: str


@router.post("/create-hold")
async def create_hold(
    payload: HoldRequest,
    http_request: Request,
    user: User = Depends(require_roles(Role.CUSTOMER)),
):
    db = get_db()
    order = await db.orders.find_one({"id": payload.order_id}, {"_id": 0})
    if not order or order["customer_id"] != user.id:
        raise HTTPException(status_code=404, detail="Order not found")
    if order["state"] != OrderState.PENDING_PAYMENT.value:
        raise HTTPException(status_code=400, detail="Order not awaiting payment")

    # amount is derived on the backend — never trust the client
    amount = float(order["total_hold"])

    webhook_url = f"{str(http_request.base_url).rstrip('/')}/api/webhook/stripe"
    stripe = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)

    success_url = f"{payload.origin_url.rstrip('/')}/customer/order/{payload.order_id}?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{payload.origin_url.rstrip('/')}/customer/order/{payload.order_id}?cancelled=1"

    session: CheckoutSessionResponse = await stripe.create_checkout_session(
        CheckoutSessionRequest(
            amount=amount,
            currency="inr",
            success_url=success_url,
            cancel_url=cancel_url,
            metadata={"order_id": payload.order_id, "kind": "hold", "user_id": user.id},
        )
    )

    txn = PaymentTransaction(
        order_id=payload.order_id,
        session_id=session.session_id,
        customer_email=user.email,
        amount=amount,
        currency="inr",
        status=PaymentStatus.PENDING,
        metadata={"kind": "hold"},
        kind="hold",
    )
    await db.payment_transactions.insert_one(txn.model_dump())
    await db.orders.update_one(
        {"id": payload.order_id}, {"$set": {"payment_session_id": session.session_id}}
    )

    return {"url": session.url, "session_id": session.session_id}


@router.get("/status/{session_id}")
async def get_status(session_id: str, http_request: Request, user: User = Depends(get_current_user)):
    db = get_db()
    txn = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
    if not txn:
        raise HTTPException(status_code=404, detail="Transaction missing")

    stripe = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=f"{str(http_request.base_url).rstrip('/')}/api/webhook/stripe")
    stat: CheckoutStatusResponse = await stripe.get_checkout_status(session_id)

    # only progress the order once
    already_progressed = txn["status"] in (
        PaymentStatus.HELD.value,
        PaymentStatus.CAPTURED.value,
        PaymentStatus.RELEASED.value,
    )
    new_status = txn["status"]
    if stat.payment_status == "paid" and not already_progressed:
        new_status = PaymentStatus.HELD.value
        await db.payment_transactions.update_one(
            {"session_id": session_id},
            {"$set": {"status": new_status, "stripe_payment_status": stat.payment_status}},
        )
        # progress the order
        await db.orders.update_one(
            {"id": txn["order_id"]},
            {"$set": {"state": OrderState.PAID.value, "payment_status": new_status}},
        )
        await manager.broadcast(
            f"order:{txn['order_id']}",
            {"type": "state", "state": OrderState.PAID.value},
        )
        # notify shop dashboards
        order = await db.orders.find_one({"id": txn["order_id"]}, {"_id": 0})
        if order:
            await manager.broadcast(
                f"shop:{order['store_id']}",
                {"type": "new_paid_order", "order_id": txn["order_id"]},
            )
    elif stat.status == "expired" and not already_progressed:
        new_status = PaymentStatus.EXPIRED.value
        await db.payment_transactions.update_one(
            {"session_id": session_id},
            {"$set": {"status": new_status, "stripe_payment_status": stat.status}},
        )
    else:
        await db.payment_transactions.update_one(
            {"session_id": session_id},
            {"$set": {"stripe_payment_status": stat.payment_status}},
        )

    return {
        "status": stat.status,
        "payment_status": stat.payment_status,
        "amount_total": stat.amount_total,
        "currency": stat.currency,
        "internal_status": new_status,
    }


@router.post("/webhook/stripe-noop")
async def webhook_noop():
    # placeholder — webhook wiring below in server.py to /api/webhook/stripe
    return {"ok": True}
