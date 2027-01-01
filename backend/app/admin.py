from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import ForeignKey, UniqueConstraint, select
from sqlalchemy.orm import Mapped, mapped_column
from app.auth import current_user
from app.db import Base, engine, get_db
from app.models import AuditLog, Booking, Trip, User

class Report(Base):
    __tablename__ = "reports"
    __table_args__ = (UniqueConstraint("trip_id", "user_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("trips.id"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    reason: Mapped[str]

Base.metadata.create_all(engine)
router = APIRouter()

class NewReport(BaseModel):
    reason: str = Field(min_length=3, max_length=200)

def admin_user(user: User = Depends(current_user)):
    if user.role != "admin":
        raise HTTPException(403, "Admins only")
    return user

@router.post("/trips/{trip_id}/report")
def report(trip_id: int, body: NewReport, user: User = Depends(current_user), db=Depends(get_db)):
    if not db.get(Trip, trip_id):
        raise HTTPException(404, "Trip not found")
    if db.scalar(select(Report).where(Report.trip_id == trip_id, Report.user_id == user.id)):
        raise HTTPException(409, "You already reported this trip")
    db.add(Report(trip_id=trip_id, user_id=user.id, reason=body.reason))
    db.commit()
    return {"ok": True}

@router.get("/admin")
def overview(admin: User = Depends(admin_user), db=Depends(get_db)):
    rows = db.execute(select(Report, Trip, User)
        .join(Trip, Trip.id == Report.trip_id)
        .join(User, User.id == Trip.owner_id)
        .where(Trip.status == "open")).all()
    blocked = db.scalars(select(User).where(User.is_blocked)).all()
    return {
        "reports": [{"id": r.id, "trip_id": t.id, "route": f"{t.origin} to {t.destination}",
                     "owner_id": u.id, "owner": u.name, "reason": r.reason,
                     "destination": t.destination, "departs_at": t.departs_at} for r, t, u in rows],
        "blocked": [{"id": u.id, "name": u.name} for u in blocked],
    }

@router.post("/admin/trips/{trip_id}/cancel")
def cancel_trip(trip_id: int, admin: User = Depends(admin_user), db=Depends(get_db)):
    trip = db.get(Trip, trip_id, with_for_update=True)
    if not trip:
        raise HTTPException(404, "Trip not found")
    trip.status = "cancelled"
    db.add(AuditLog(actor_id=admin.id, action=f"cancel trip {trip_id}"))
    db.commit()
    return {"ok": True}

@router.post("/admin/users/{user_id}/block")
def block(user_id: int, admin: User = Depends(admin_user), db=Depends(get_db)):
    user = db.get(User, user_id)
    if not user or user.role == "admin":
        raise HTTPException(400, "Cannot block this user")
    user.is_blocked = True
    bookings = db.scalars(select(Booking).join(Trip, Trip.id == Booking.trip_id).where(
        Booking.user_id == user_id, Booking.status == "joined",
        Trip.status == "open", Trip.departs_at > datetime.now(timezone.utc))).all()
    for booking in bookings:
        trip = db.get(Trip, booking.trip_id, with_for_update=True)
        booking.status = "cancelled"
        db.flush()
        other = db.scalar(select(Booking).where(
            Booking.trip_id == trip.id, Booking.status == "joined").order_by(Booking.id))
        if not other:
            trip.status = "cancelled"
        elif trip.owner_id == user_id:
            trip.owner_id = other.user_id
    db.add(AuditLog(actor_id=admin.id, action=f"block user {user_id}"))
    db.commit()
    return {"ok": True}

@router.post("/admin/users/{user_id}/unblock")
def unblock(user_id: int, admin: User = Depends(admin_user), db=Depends(get_db)):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(404, "User not found")
    user.is_blocked = False
    db.add(AuditLog(actor_id=admin.id, action=f"unblock user {user_id}"))
    db.commit()
    return {"ok": True}
