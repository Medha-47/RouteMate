from datetime import datetime, timezone
from math import ceil
from fastapi import APIRouter, Depends, HTTPException
from pydantic import AwareDatetime, BaseModel, Field
from sqlalchemy import func, select
from app.auth import current_user
from app.db import get_db
from app.models import Booking, Trip, User

router = APIRouter(prefix="/trips")

class NewTrip(BaseModel):
    origin: str = Field(min_length=2, max_length=80)
    destination: str = Field(min_length=2, max_length=80)
    departs_at: AwareDatetime
    seats: int = Field(ge=2, le=6)
    fare: int = Field(gt=0, le=20000)

@router.post("", status_code=201)
def post_trip(body: NewTrip, user: User = Depends(current_user), db=Depends(get_db)):
    now = datetime.now(timezone.utc)
    if body.departs_at <= now:
        raise HTTPException(400, "Departure must be in the future")
    active = db.scalar(select(func.count()).select_from(Trip).where(
        Trip.owner_id == user.id, Trip.status == "open", Trip.departs_at > now))
    if active >= 5:
        raise HTTPException(429, "You already have 5 upcoming trips")
    trip = Trip(owner_id=user.id, **body.model_dump())
    db.add(trip)
    db.flush()
    db.add(Booking(trip_id=trip.id, user_id=user.id))
    db.commit()
    return {"id": trip.id}

@router.get("")
def list_trips(user: User = Depends(current_user), db=Depends(get_db)):
    now = datetime.now(timezone.utc)
    trips = db.scalars(select(Trip).where(
        Trip.status == "open", Trip.departs_at > now).order_by(Trip.departs_at)).all()
    result = []
    for t in trips:
        riders = db.execute(select(User.id, User.name).join(Booking, Booking.user_id == User.id)
            .where(Booking.trip_id == t.id, Booking.status == "joined")).all()
        result.append({
            "id": t.id, "origin": t.origin, "destination": t.destination,
            "departs_at": t.departs_at, "seats_left": t.seats - len(riders),
            "share": ceil(t.fare / max(len(riders), 1)),
            "riders": [r.name for r in riders],
            "joined": any(r.id == user.id for r in riders),
        })
    return result

def lock_trip(db, trip_id):
    trip = db.scalar(select(Trip).where(Trip.id == trip_id).with_for_update())
    if not trip or trip.status != "open" or trip.departs_at <= datetime.now(timezone.utc):
        raise HTTPException(404, "This trip is no longer available")
    return trip

def find_booking(db, trip_id, user_id):
    return db.scalar(select(Booking).where(
        Booking.trip_id == trip_id, Booking.user_id == user_id))

def count_riders(db, trip_id):
    return db.scalar(select(func.count()).select_from(Booking).where(
        Booking.trip_id == trip_id, Booking.status == "joined"))

@router.post("/{trip_id}/join")
def join_trip(trip_id: int, user: User = Depends(current_user), db=Depends(get_db)):
    trip = lock_trip(db, trip_id)
    booking = find_booking(db, trip_id, user.id)
    if booking and booking.status == "joined":
        raise HTTPException(409, "You already joined this trip")
    if count_riders(db, trip_id) >= trip.seats:
        raise HTTPException(409, "Trip is full")
    if booking:
        booking.status = "joined"
    else:
        db.add(Booking(trip_id=trip_id, user_id=user.id))
    db.commit()
    return {"ok": True}

@router.post("/{trip_id}/cancel")
def cancel_booking(trip_id: int, user: User = Depends(current_user), db=Depends(get_db)):
    trip = lock_trip(db, trip_id)
    booking = find_booking(db, trip_id, user.id)
    if not booking or booking.status != "joined":
        raise HTTPException(404, "You are not on this trip")
    booking.status = "cancelled"
    db.flush()
    remaining = db.scalar(select(Booking).where(
        Booking.trip_id == trip_id, Booking.status == "joined").order_by(Booking.id))
    if not remaining:
        trip.status = "cancelled"
    elif trip.owner_id == user.id:
        trip.owner_id = remaining.user_id
    db.commit()
    return {"ok": True}
