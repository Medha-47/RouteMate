from datetime import datetime, timedelta, timezone
from math import ceil
from fastapi import APIRouter, Depends, HTTPException
from pydantic import AwareDatetime, BaseModel, Field
from sqlalchemy import func, select
from app.auth import current_user
from app.db import engine, get_db
from app.models import Booking, Confirmation, Pickup, Trip, User, Gender, WomenOnly, TripExtra
from typing import Literal
from app.signup import Profile, COLLEGE_DOMAIN
from app import notify

router = APIRouter(prefix="/trips")
Confirmation.__table__.create(engine, checkfirst=True)
Gender.__table__.create(engine, checkfirst=True)
WomenOnly.__table__.create(engine, checkfirst=True)

TripExtra.__table__.create(engine, checkfirst=True)

def share_of(db, trip, riders):
    extra = db.get(TripExtra, trip.id)
    if extra and extra.mode == "fixed" and riders > extra.min_people:
        return extra.per_person
    return ceil(trip.fare * 100 / max(riders, 1)) / 100

def need_gender(db, user):
    if user.role == "admin":
        raise HTTPException(403, "Admin accounts cannot post or join rides")
    if not db.get(Gender, user.id) or db.get(Gender, user.id).gender == "unspecified":
        raise HTTPException(403, "Select your gender first")

def is_female(db, user_id):
    row = db.get(Gender, user_id)
    return bool(row and row.gender == "female")

class MyGender(BaseModel):
    gender: str = Field(pattern="^(female|male|other)$")

# Riders confirm from 24 hours before departure. Unconfirmed seats are released 3 hours before.
CONFIRM_FROM = timedelta(hours=24)
RELEASE_AT = timedelta(hours=3)

def confirm(db, booking):
    if not db.get(Confirmation, booking.id):
        db.add(Confirmation(booking_id=booking.id))

def riders_of(db, trip_id):
    return db.scalars(select(User.email).join(Booking, Booking.user_id == User.id).where(
        Booking.trip_id == trip_id, Booking.status == "joined")).all()

def tell(db, trip, emails, what):
    share = share_of(db, trip, count_riders(db, trip.id))
    notify.send(emails, f"Route Mate: {what}",
        f"{what}\n{trip.origin} to {trip.destination}\nFare now: Rs {share} per person.")

def drop(db, trip, booking):
    booking.status = "cancelled"
    row = db.get(Confirmation, booking.id)
    if row:
        db.delete(row)
    pickup = db.get(Pickup, booking.id)
    if pickup:
        db.delete(pickup)
    db.flush()
    remaining = db.scalar(select(Booking).where(
        Booking.trip_id == trip.id, Booking.status == "joined").order_by(Booking.id))
    if not remaining:
        trip.status = "cancelled"
    elif trip.owner_id == booking.user_id:
        trip.owner_id = remaining.user_id
    left = db.get(User, booking.user_id).email
    tell(db, trip, [*riders_of(db, trip.id), left], "A seat was cancelled or released")

def release_unconfirmed(db):
    now = datetime.now(timezone.utc)
    due = db.scalars(select(Trip).where(
        Trip.status == "open", Trip.departs_at > now,
        Trip.departs_at <= now + RELEASE_AT).order_by(Trip.id).with_for_update()).all()
    for trip in due:
        late = db.scalars(select(Booking).where(
            Booking.trip_id == trip.id, Booking.status == "joined",
            Booking.id.not_in(select(Confirmation.booking_id)))).all()
        for booking in late:
            drop(db, trip, booking)
    db.commit()

class NewTrip(BaseModel):
    origin: str = Field(min_length=2, max_length=80)
    destination: str = Field(min_length=2, max_length=80)
    departs_at: AwareDatetime
    seats: int = Field(ge=2, le=6)
    fare: int = Field(gt=0, le=20000)
    women_only: bool = False
    vehicle: str = Field(default="Car", min_length=2, max_length=40)
    mode: Literal["equal", "fixed"] = "equal"
    per_person: int = Field(default=0, ge=0, le=20000)
    min_people: int = Field(default=2, ge=2, le=6)

@router.post("", status_code=201)
def post_trip(body: NewTrip, user: User = Depends(current_user), db=Depends(get_db)):
    need_gender(db, user)
    if body.mode == "fixed" and not body.per_person:
        raise HTTPException(400, "Enter the price per person")
    now = datetime.now(timezone.utc)
    if body.departs_at <= now:
        raise HTTPException(400, "Departure must be in the future")
    active = db.scalar(select(func.count()).select_from(Trip).where(
        Trip.owner_id == user.id, Trip.status == "open", Trip.departs_at > now))
    if active >= 5:
        raise HTTPException(429, "You already have 5 upcoming trips")
    trip = Trip(owner_id=user.id, **body.model_dump(exclude={"women_only"} | {"vehicle", "mode", "per_person", "min_people"}))
    db.add(trip)
    db.flush()
    db.add(TripExtra(trip_id=trip.id, **body.model_dump(include={"vehicle", "mode", "per_person", "min_people"})))
    if body.women_only:
        if not is_female(db, user.id):
            raise HTTPException(403, "Female-only rides need a female host. Set your gender on Find Rides.")
        db.add(WomenOnly(trip_id=trip.id))
    booking = Booking(trip_id=trip.id, user_id=user.id)
    db.add(booking)
    db.flush()
    if body.departs_at <= now + CONFIRM_FROM:
        confirm(db, booking)
    db.commit()
    return {"id": trip.id}

@router.get("")
def list_trips(user: User = Depends(current_user), db=Depends(get_db)):
    release_unconfirmed(db)
    now = datetime.now(timezone.utc)
    trips = db.scalars(select(Trip).where(
        Trip.status == "open", Trip.departs_at > now).order_by(Trip.departs_at)).all()
    result = []
    for t in trips:
        riders = db.execute(select(User.id, User.name, Booking.id.label("booking_id"))
            .join(Booking, Booking.user_id == User.id)
            .order_by(Booking.id).where(Booking.trip_id == t.id, Booking.status == "joined")).all()
        women_only = db.get(WomenOnly, t.id) is not None
        if women_only and not is_female(db, user.id):
            continue
        genders = [getattr(db.get(Gender, r.id), "gender", "unspecified") for r in riders]
        mine = find_booking(db, t.id, user.id)
        joined = bool(mine and mine.status == "joined")
        confirmed = joined and db.get(Confirmation, mine.id) is not None
        result.append({
            "confirmed": confirmed,
            "women_only": women_only,
            "female": genders.count("female"), "male": genders.count("male"),
            "host": next((r.name for r in riders if r.id == t.owner_id), ""),
            "verified": db.get(Profile, t.owner_id) is not None
                and db.get(User, t.owner_id).email.endswith("@" + COLLEGE_DOMAIN),
            "needs_confirm": joined and not confirmed and t.departs_at <= now + CONFIRM_FROM,
            "id": t.id, "origin": t.origin, "destination": t.destination,
            "departs_at": t.departs_at, "seats_left": t.seats - len(riders),
            "share": share_of(db, t, len(riders)),
            "vehicle": getattr(db.get(TripExtra, t.id), "vehicle", "Car"),
            "riders": [r.name for r in riders],
            "seats": t.seats,
            "rider_info": [{
                "name": r.name, "host": r.id == t.owner_id, "you": r.id == user.id,
                "confirmed": db.get(Confirmation, r.booking_id) is not None,
            } for r in riders],
            "joined": any(r.id == user.id for r in riders),
        })
    return result

@router.get("/mine")
def my_rides(user: User = Depends(current_user), db=Depends(get_db)):
    release_unconfirmed(db)
    rows = db.execute(select(Booking, Trip).join(Trip, Trip.id == Booking.trip_id)
        .where(Booking.user_id == user.id).order_by(Trip.departs_at)).all()
    now = datetime.now(timezone.utc)
    result = []
    for booking, t in rows:
        cancelled = booking.status != "joined" or t.status != "open"
        confirmed = db.get(Confirmation, booking.id) is not None
        result.append({
            "id": t.id, "origin": t.origin, "destination": t.destination,
            "departs_at": t.departs_at, "cancelled": cancelled, "completed": not cancelled and t.departs_at <= now, "confirmed": confirmed,
            "needs_confirm": t.departs_at > now and not cancelled and not confirmed and t.departs_at <= now + CONFIRM_FROM,
            "share": share_of(db, t, count_riders(db, t.id)),
        })
    return result

def lock_trip(db, trip_id):
    release_unconfirmed(db)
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
    need_gender(db, user)
    trip = lock_trip(db, trip_id)
    booking = find_booking(db, trip_id, user.id)
    if booking and booking.status == "joined":
        raise HTTPException(409, "You already joined this trip")
    if count_riders(db, trip_id) >= trip.seats:
        raise HTTPException(409, "Trip is full")
    if db.get(WomenOnly, trip_id) and not is_female(db, user.id):
        raise HTTPException(403, "This ride is female-only")
    if booking:
        booking.status = "joined"
    else:
        booking = Booking(trip_id=trip_id, user_id=user.id)
        db.add(booking)
    db.flush()
    if trip.departs_at <= datetime.now(timezone.utc) + CONFIRM_FROM:
        confirm(db, booking)
    db.commit()
    tell(db, trip, riders_of(db, trip_id), "A rider joined your ride")
    return {"ok": True}

@router.post("/{trip_id}/cancel")
def cancel_booking(trip_id: int, user: User = Depends(current_user), db=Depends(get_db)):
    trip = lock_trip(db, trip_id)
    booking = find_booking(db, trip_id, user.id)
    if not booking or booking.status != "joined":
        raise HTTPException(404, "You are not on this trip")
    drop(db, trip, booking)
    db.commit()
    return {"ok": True}

@router.post("/{trip_id}/confirm")
def confirm_seat(trip_id: int, user: User = Depends(current_user), db=Depends(get_db)):
    trip = lock_trip(db, trip_id)
    booking = find_booking(db, trip_id, user.id)
    if not booking or booking.status != "joined":
        raise HTTPException(404, "You are not on this trip")
    if trip.departs_at > datetime.now(timezone.utc) + CONFIRM_FROM:
        raise HTTPException(400, "Confirmation opens 24 hours before departure")
    confirm(db, booking)
    db.commit()
    tell(db, trip, [user.email], "Your seat is confirmed")
    return {"ok": True}

@router.get("/gender")
def my_gender(user: User = Depends(current_user), db=Depends(get_db)):
    return {"gender": getattr(db.get(Gender, user.id), "gender", "unspecified")}

@router.post("/gender")
def set_gender(body: MyGender, user: User = Depends(current_user), db=Depends(get_db)):
    old = db.get(Gender, user.id)
    if old and old.gender not in ("unspecified", body.gender):
        raise HTTPException(409, "Gender is already set and cannot be changed.")
    db.merge(Gender(user_id=user.id, gender=body.gender))
    db.commit()
    return {"ok": True}
