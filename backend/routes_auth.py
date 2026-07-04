"""Authentication routes: request OTP, verify OTP, whoami."""
import os
import logging
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, EmailStr

from auth import (
    generate_otp,
    create_access_token,
    otp_expires_iso,
    get_current_user,
)
from database import get_db
from models import Role, User, UserPublic

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/auth", tags=["auth"])

DEV_EXPOSE_OTP = os.environ.get("DEV_EXPOSE_OTP", "false").lower() == "true"


class OtpRequest(BaseModel):
    email: EmailStr
    role: Role


class OtpVerify(BaseModel):
    email: EmailStr
    otp_code: str


class SignupPayload(BaseModel):
    email: EmailStr
    name: str
    role: Role
    phone: str | None = None
    city: str | None = None


@router.post("/request-otp")
async def request_otp(payload: OtpRequest):
    db = get_db()
    user = await db.users.find_one({"email": payload.email}, {"_id": 0})
    if user is None:
        raise HTTPException(
            status_code=404,
            detail="No account found for this email. Please sign up first.",
        )
    if user["role"] != payload.role.value:
        raise HTTPException(
            status_code=403,
            detail=f"This email is registered as '{user['role']}', not '{payload.role.value}'.",
        )
    if user.get("banned"):
        raise HTTPException(status_code=403, detail="Account is banned.")

    code = generate_otp()
    await db.otp_codes.update_one(
        {"email": payload.email},
        {
            "$set": {
                "email": payload.email,
                "otp_code": code,
                "role": payload.role.value,
                "expires_at": otp_expires_iso(),
                "consumed": False,
            }
        },
        upsert=True,
    )
    # In production, send via SendGrid/Resend/SES. For MVP dev, log + optional expose.
    logger.info(f"[OTP] email={payload.email} code={code}")
    resp = {"success": True, "message": "OTP sent. Check the console log (dev)."}
    if DEV_EXPOSE_OTP:
        resp["dev_otp"] = code
    return resp


@router.post("/verify-otp")
async def verify_otp(payload: OtpVerify):
    db = get_db()
    from datetime import datetime, timezone

    record = await db.otp_codes.find_one({"email": payload.email}, {"_id": 0})
    if not record:
        raise HTTPException(status_code=404, detail="Request an OTP first.")
    if record.get("consumed"):
        raise HTTPException(status_code=400, detail="OTP already used.")
    if record["otp_code"] != payload.otp_code:
        raise HTTPException(status_code=401, detail="Invalid OTP.")
    exp = datetime.fromisoformat(record["expires_at"])
    if exp < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="OTP expired.")

    await db.otp_codes.update_one(
        {"email": payload.email}, {"$set": {"consumed": True}}
    )
    user_doc = await db.users.find_one({"email": payload.email}, {"_id": 0})
    if not user_doc:
        raise HTTPException(status_code=404, detail="User missing.")

    token = create_access_token(user_doc["id"], user_doc["role"])
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": UserPublic(**user_doc).model_dump(),
    }


@router.post("/signup")
async def signup(payload: SignupPayload):
    """Create a lightweight account so an OTP can then be requested.
    For MVP we don't collect passwords — the OTP is proof of ownership.
    """
    db = get_db()
    existing = await db.users.find_one({"email": payload.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered.")
    user = User(
        email=payload.email,
        name=payload.name,
        role=payload.role,
        phone=payload.phone,
        city=payload.city,
    )
    doc = user.model_dump()
    await db.users.insert_one(doc)
    return {"success": True, "user_id": user.id}


@router.get("/me", response_model=UserPublic)
async def whoami(user: User = Depends(get_current_user)):
    return UserPublic(**user.model_dump())
