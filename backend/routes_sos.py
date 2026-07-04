"""SOS routes: trigger, list, resolve. WebSocket broadcast to admin channel."""
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from auth import get_current_user, require_roles
from database import get_db
from models import Role, SosAlert, SosRole, SosStatus, User
from ws_manager import manager

router = APIRouter(prefix="/sos", tags=["sos"])


class SosTrigger(BaseModel):
    lat: float
    lng: float
    order_id: Optional[str] = None
    message: Optional[str] = None


@router.post("/trigger")
async def trigger(payload: SosTrigger, user: User = Depends(get_current_user)):
    if user.role not in (Role.CUSTOMER, Role.AGENT):
        raise HTTPException(status_code=403, detail="Only customer/agent can raise SOS")
    alert = SosAlert(
        triggered_by=user.id,
        role=SosRole(user.role.value),
        name=user.name,
        lat=payload.lat,
        lng=payload.lng,
        order_id=payload.order_id,
        message=payload.message,
    )
    db = get_db()
    await db.sos_alerts.insert_one(alert.model_dump())
    await manager.broadcast("admin:sos", {"type": "sos_new", **alert.model_dump()})
    return alert.model_dump()


@router.get("")
async def list_alerts(user: User = Depends(require_roles(Role.ADMIN))):
    db = get_db()
    docs = await db.sos_alerts.find({}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return docs


@router.post("/{sos_id}/resolve")
async def resolve(sos_id: str, user: User = Depends(require_roles(Role.ADMIN))):
    from datetime import datetime, timezone

    db = get_db()
    r = await db.sos_alerts.update_one(
        {"id": sos_id},
        {
            "$set": {
                "status": SosStatus.RESOLVED.value,
                "resolved_at": datetime.now(timezone.utc).isoformat(),
                "resolved_by": user.id,
            }
        },
    )
    if r.matched_count == 0:
        raise HTTPException(status_code=404, detail="SOS not found")
    await manager.broadcast("admin:sos", {"type": "sos_resolved", "id": sos_id})
    return {"success": True}
