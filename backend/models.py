"""Pydantic domain models for the 10-Minute Try-On marketplace."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from enum import Enum
from typing import List, Optional

from pydantic import BaseModel, EmailStr, Field, ConfigDict


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _uid() -> str:
    return str(uuid.uuid4())


# ---------- Enums ----------
class Role(str, Enum):
    CUSTOMER = "customer"
    SHOP = "shop"
    AGENT = "agent"
    ADMIN = "admin"


class OrderState(str, Enum):
    PENDING_PAYMENT = "pending_payment"
    PAID = "paid"
    ACCEPTED = "accepted"        # shop accepted
    PACKED = "packed"            # shop packed
    ASSIGNED = "assigned"        # agent assigned
    EN_ROUTE = "en_route"        # agent moving to customer
    ARRIVED = "arrived"          # agent scanned QR at doorstep
    TRY_ON = "try_on"            # 10-min timer running
    KEPT = "kept"                # customer decided keep -> captured
    RETURNED = "returned"        # customer decided return -> released
    OVERTIME = "overtime"        # >10 min, charges accruing
    CANCELLED = "cancelled"


class PaymentStatus(str, Enum):
    PENDING = "pending"
    HELD = "held"            # pre-auth completed via Stripe Checkout
    CAPTURED = "captured"    # kept -> shop paid, platform kept fee
    RELEASED = "released"    # returned -> refunded
    OVERTIME_CAPTURED = "overtime_captured"
    FAILED = "failed"
    EXPIRED = "expired"


class SosRole(str, Enum):
    CUSTOMER = "customer"
    AGENT = "agent"


class SosStatus(str, Enum):
    ACTIVE = "active"
    ACKNOWLEDGED = "acknowledged"
    RESOLVED = "resolved"


# ---------- Base doc ----------
class DocBase(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=_uid)
    created_at: str = Field(default_factory=_now)


# ---------- Users ----------
class User(DocBase):
    email: EmailStr
    name: str
    role: Role
    phone: Optional[str] = None
    city: Optional[str] = None
    banned: bool = False
    # Shop-specific
    store_id: Optional[str] = None
    # Agent-specific
    agent_status: Optional[str] = None  # online/offline/busy


class UserPublic(BaseModel):
    id: str
    email: str
    name: str
    role: Role
    phone: Optional[str] = None
    city: Optional[str] = None
    store_id: Optional[str] = None
    banned: bool = False


# ---------- OTP ----------
class OtpRecord(BaseModel):
    email: EmailStr
    otp_code: str
    role: Role
    expires_at: str
    consumed: bool = False


# ---------- Stores ----------
class Store(DocBase):
    name: str
    owner_id: str
    tagline: Optional[str] = None
    city: str
    lat: float
    lng: float
    cover_image: Optional[str] = None


# ---------- Products ----------
class Product(DocBase):
    store_id: str
    name: str
    category: str          # e.g. "shirts", "dresses", "denim"
    size: str              # S / M / L / XL / one-size
    color: str
    price: float           # source price in INR
    admin_override_price: Optional[float] = None
    image_url: str
    processed: bool = False    # mock AI pipeline flag
    description: Optional[str] = None
    active: bool = True

    @property
    def effective_price(self) -> float:
        return self.admin_override_price if self.admin_override_price is not None else self.price


# ---------- Orders ----------
class OrderItem(BaseModel):
    product_id: str
    name: str
    size: str
    price: float
    image_url: str
    quantity: int = 1


class Order(DocBase):
    customer_id: str
    store_id: str
    agent_id: Optional[str] = None
    items: List[OrderItem]
    subtotal: float
    delivery_fee: float = 40.0
    overtime_fee: float = 0.0
    total_hold: float                 # subtotal + delivery_fee (initial hold)
    state: OrderState = OrderState.PENDING_PAYMENT
    delivery_address: str
    delivery_lat: float
    delivery_lng: float
    # Timer state
    try_on_started_at: Optional[str] = None
    try_on_ends_at: Optional[str] = None
    decision_at: Optional[str] = None
    decision: Optional[str] = None     # "keep" or "return"
    # Stripe
    payment_session_id: Optional[str] = None
    payment_status: PaymentStatus = PaymentStatus.PENDING


# ---------- Payments ----------
class PaymentTransaction(DocBase):
    order_id: str
    session_id: str
    customer_email: EmailStr
    amount: float
    currency: str = "inr"
    status: PaymentStatus = PaymentStatus.PENDING
    stripe_payment_status: Optional[str] = None
    metadata: dict = Field(default_factory=dict)
    kind: str = "hold"      # hold | overtime


# ---------- SOS ----------
class SosAlert(DocBase):
    triggered_by: str          # user id
    role: SosRole
    name: str
    lat: float
    lng: float
    order_id: Optional[str] = None
    message: Optional[str] = None
    status: SosStatus = SosStatus.ACTIVE
    resolved_at: Optional[str] = None
    resolved_by: Optional[str] = None
