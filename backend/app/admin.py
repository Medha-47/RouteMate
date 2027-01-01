import bcrypt
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from typing import Literal
from pydantic import BaseModel, Field
from sqlalchemy import DateTime, ForeignKey, UniqueConstraint, func, select
from sqlalchemy.orm import Mapped, mapped_column
from app.auth import current_user
from app.db import Base, engine, get_db
from app.models import AuditLog, Booking, Trip, User, Gender
from app.signup import Profile, Otp, College
from app.trips import drop, riders_of, tell
from app.models import Pickup

class Report(Base):
    __tablename__ = "reports"
    __table_args__ = (UniqueConstraint("trip_id", "user_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("trips.id"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    reason: Mapped[str]

class ReportDetail(Base):
    __tablename__ = "report_details"
    report_id: Mapped[int] = mapped_column(ForeignKey("reports.id"), primary_key=True)
    details: Mapped[str] = mapped_column(default="")
    status: Mapped[str] = mapped_column(default="Pending")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

Base.metadata.create_all(engine)
router = APIRouter()

class NewReport(BaseModel):
    reason: Literal["Fake or misleading ride details", "Inappropriate behaviour", "Suspicious or unsafe activity",
                    "Incorrect pickup or destination", "Spam or duplicate ride", "Other"]
    details: str = Field(default="", max_length=500)

class ReportStatus(BaseModel):
    status: Literal["Pending", "Under Review", "Resolved"]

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
    row = Report(trip_id=trip_id, user_id=user.id, reason=body.reason)
    db.add(row)
    db.flush()
    db.add(ReportDetail(report_id=row.id, details=body.details.strip()))
    db.commit()
    return {"ok": True}

@router.get("/admin")
def overview(admin: User = Depends(admin_user), db=Depends(get_db)):
    rows = db.execute(select(Report, Trip, User)
        .join(Trip, Trip.id == Report.trip_id)
        .join(User, User.id == Trip.owner_id)
        .order_by(Report.id.desc())).all()
    blocked = db.scalars(select(User).where(User.is_blocked)).all()
    reports = []
    for r, t, u in rows:
        d = db.get(ReportDetail, r.id)
        reports.append({
            "id": r.id, "trip_id": t.id, "route": f"{t.origin} to {t.destination}",
            "owner_id": u.id, "owner": u.name, "reason": r.reason,
            "destination": t.destination, "departs_at": t.departs_at, "trip_open": t.status == "open",
            "reporter_id": r.user_id, "reporter": db.get(User, r.user_id).name,
            "details": d.details if d else "", "status": d.status if d else "Pending",
            "submitted_at": d.created_at if d else None,
        })
    return {"reports": reports, "blocked": [{"id": u.id, "name": u.name} for u in blocked
                                     if u.role == "student" and not u.email.endswith("@deleted.invalid")]}

@router.post("/admin/reports/{report_id}/status")
def set_status(report_id: int, body: ReportStatus, admin: User = Depends(admin_user), db=Depends(get_db)):
    if not db.get(Report, report_id):
        raise HTTPException(404, "Report not found")
    row = db.get(ReportDetail, report_id)
    if row:
        row.status = body.status
    else:
        db.add(ReportDetail(report_id=report_id, status=body.status))
    db.add(AuditLog(actor_id=admin.id, action=f"report {report_id} {body.status}"))
    db.commit()
    return {"ok": True}

@router.post("/admin/trips/{trip_id}/cancel")
def cancel_trip(trip_id: int, admin: User = Depends(admin_user), db=Depends(get_db)):
    trip = db.get(Trip, trip_id, with_for_update=True)
    if not trip:
        raise HTTPException(404, "Trip not found")
    trip.status = "cancelled"
    db.add(AuditLog(actor_id=admin.id, action=f"cancel trip {trip_id}"))
    db.commit()
    tell(db, trip, riders_of(db, trip_id), "Your ride was cancelled by an admin")
    return {"ok": True}

@router.post("/admin/users/{user_id}/block")
def block(user_id: int, admin: User = Depends(admin_user), db=Depends(get_db)):
    user = db.get(User, user_id)
    if not user or user.role == "admin":
        raise HTTPException(400, "Cannot block this user")
    user.is_blocked = True
    release(db, user_id)
    db.add(AuditLog(actor_id=admin.id, action=f"block user {user_id}"))
    db.commit()
    return {"ok": True}

@router.post("/admin/users/{user_id}/unblock")
def unblock(user_id: int, admin: User = Depends(admin_user), db=Depends(get_db)):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(404, "User not found")
    if user.email.endswith("@deleted.invalid"):
        raise HTTPException(400, "Deleted accounts cannot be restored")
    user.is_blocked = False
    db.add(AuditLog(actor_id=admin.id, action=f"unblock user {user_id}"))
    db.commit()
    return {"ok": True}

@router.get("/admin/dashboard")
def dashboard(admin: User = Depends(admin_user), db=Depends(get_db)):
    now = datetime.now(timezone.utc)
    users = {u.id: u for u in db.scalars(select(User))}
    trips = db.scalars(select(Trip).order_by(Trip.departs_at.desc())).all()
    bookings = db.scalars(select(Booking).where(Booking.status == "joined")).all()
    reports = db.scalars(select(Report)).all()
    state = {t.id: "cancelled" if t.status != "open" else "completed" if t.departs_at <= now else "active" for t in trips}
    rides = [{"id": t.id, "route": f"{t.origin} to {t.destination}", "host": users[t.owner_id].name,
              "departs_at": t.departs_at, "state": state[t.id],
              "passengers": [users[b.user_id].name for b in bookings if b.trip_id == t.id]} for t in trips]
    students = []
    for u in users.values():
        if u.role != "student" or u.email.endswith("@deleted.invalid"):
            continue
        p, g = db.get(Profile, u.id), db.get(Gender, u.id)
        hosted = {t.id for t in trips if t.owner_id == u.id}
        mine = {b.trip_id for b in bookings if b.user_id == u.id}
        students.append({"id": u.id, "name": u.name, "email": u.email, "blocked": u.is_blocked,
            "roll": p.roll_no if p else "", "year": p.year if p else "", "section": p.section if p else "",
            "gender": g.gender if g else "not set",
            "college": getattr(db.get(College, u.id), "name", ""), "reports": sum(r.trip_id in hosted for r in reports),
            "history": [f"{r['route']} ({r['state']})" for r in rides if r["id"] in mine]})
    resolved = db.scalars(select(ReportDetail.report_id).where(ReportDetail.status == "Resolved")).all()
    logs = db.scalars(select(AuditLog).order_by(AuditLog.id.desc()).limit(50)).all()
    return {"stats": {"Students": len(students), "Active rides": list(state.values()).count("active"),
                      "Completed rides": list(state.values()).count("completed"),
                      "Open reports": len(reports) - len(resolved), "Suspended": sum(s["blocked"] for s in students)},
            "students": students, "rides": rides,
            "logs": [{"id": l.id, "by": users[l.actor_id].name, "action": l.action, "at": l.created_at} for l in logs]}

def release(db, user_id):
    """Free the user's seats on upcoming rides."""
    rows = db.execute(select(Booking, Trip).join(Trip, Trip.id == Booking.trip_id).where(
        Booking.user_id == user_id, Booking.status == "joined", Trip.status == "open",
        Trip.departs_at > datetime.now(timezone.utc)).with_for_update()).all()
    for booking, trip in rows:
        drop(db, trip, booking)

@router.post("/admin/users/{user_id}/delete")
def delete_student(user_id: int, admin: User = Depends(admin_user), db=Depends(get_db)):
    user = db.get(User, user_id)
    if not user or user.role != "student":
        raise HTTPException(404, "Student not found")
    release(db, user_id)
    for booking_id in db.scalars(select(Booking.id).where(Booking.user_id == user_id)):
        pickup = db.get(Pickup, booking_id)
        if pickup:
            db.delete(pickup)
    for row in (db.get(Profile, user_id), db.get(College, user_id), db.get(Gender, user_id), db.get(Otp, user.email)):
        if row:
            db.delete(row)
    # keep the row for ride and report history, without personal details
    user.email, user.name = f"deleted-{user.id}@deleted.invalid", "Deleted user"
    user.password_hash, user.is_blocked = None, True
    db.add(AuditLog(actor_id=admin.id, action=f"delete user {user_id}"))
    db.commit()
    return {"ok": True}

class NewAdmin(BaseModel):
    name: str = Field(min_length=2, max_length=60)
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=120)
    password: str = Field(min_length=8, max_length=72)

@router.get("/admin/admins")
def list_admins(admin: User = Depends(admin_user), db=Depends(get_db)):
    rows = db.scalars(select(User).where(User.role == "admin").order_by(User.id))
    return [{"id": u.id, "name": u.name, "email": u.email, "active": not u.is_blocked} for u in rows]

@router.post("/admin/admins")
def create_admin(body: NewAdmin, admin: User = Depends(admin_user), db=Depends(get_db)):
    email = body.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(409, "This email is already registered")
    if len(body.password.encode()) > 72:
        raise HTTPException(400, "Password is too long")
    hashed = bcrypt.hashpw(body.password.encode(), bcrypt.gensalt()).decode()
    db.add(User(email=email, name=body.name.strip(), role="admin", password_hash=hashed))
    db.add(AuditLog(actor_id=admin.id, action="create admin"))
    db.commit()
    return {"ok": True}

@router.post("/admin/admins/{user_id}/{action}")
def set_admin(user_id: int, action: Literal["activate", "deactivate"],
              admin: User = Depends(admin_user), db=Depends(get_db)):
    # lock all admin rows so two requests cannot remove the last two admins
    admins = {u.id: u for u in db.scalars(select(User).where(User.role == "admin")
              .order_by(User.id).with_for_update().execution_options(populate_existing=True))}
    target = admins.get(user_id)
    if not target or admins[admin.id].is_blocked:
        raise HTTPException(404, "Admin not found")
    if action == "deactivate" and not any(not u.is_blocked and u.id != user_id for u in admins.values()):
        raise HTTPException(400, "You cannot deactivate the last active admin")
    target.is_blocked = action == "deactivate"
    db.add(AuditLog(actor_id=admin.id, action=f"{action} admin {user_id}"))
    db.commit()
    return {"ok": True}
