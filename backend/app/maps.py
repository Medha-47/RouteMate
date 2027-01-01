"""Route matching. Nominatim policy: https://operations.osmfoundation.org/policies/nominatim/"""
import json, math, threading, time, urllib.parse, urllib.request
from datetime import datetime, timedelta, timezone
from functools import lru_cache
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import JSON, ForeignKey, select
from sqlalchemy.orm import Mapped, mapped_column
from app.auth import current_user
from app.db import Base, engine, get_db
from app.models import Booking, Pickup, Trip, User
from app.trips import count_riders, find_booking, join_trip

class Route(Base):
    __tablename__ = "routes"
    trip_id: Mapped[int] = mapped_column(ForeignKey("trips.id"), primary_key=True)
    points: Mapped[list] = mapped_column(JSON)  # [lat, lon, seconds from start]

Base.metadata.create_all(engine, tables=[Route.__table__, Pickup.__table__])
router = APIRouter(prefix="/maps")
lock, last = threading.Lock(), [0.0]

def fetch_json(url):
    with lock:  # at most one outside request per second
        time.sleep(max(0, 1.1 - (time.time() - last[0])))
        last[0] = time.time()
    request = urllib.request.Request(url, headers={"User-Agent": "RouteMate/1.0 (https://github.com/Medha-47/RouteMate)"})
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            return json.load(response)
    except (OSError, ValueError):
        raise HTTPException(502, "Map service is busy. Try again.")

@lru_cache(maxsize=500)
def search(q):
    query = urllib.parse.urlencode({"q": q, "format": "jsonv2", "limit": 5, "countrycodes": "in"})
    rows = fetch_json(f"https://nominatim.openstreetmap.org/search?{query}")
    return [{"name": r["display_name"], "lat": float(r["lat"]), "lon": float(r["lon"])} for r in rows]

@router.get("/places")
def places(q: str = Query(min_length=3, max_length=100), user: User = Depends(current_user)):
    return search(q.strip().lower())

@lru_cache(maxsize=500)
def name_of(lat, lon):
    query = urllib.parse.urlencode({"lat": lat, "lon": lon, "format": "jsonv2"})
    return fetch_json(f"https://nominatim.openstreetmap.org/reverse?{query}").get("display_name", "Pinned point")

@router.get("/reverse")
def reverse(lat: float = Query(ge=-90, le=90), lon: float = Query(ge=-180, le=180), user: User = Depends(current_user)):
    return {"name": name_of(round(lat, 5), round(lon, 5))}

class Leg(BaseModel):
    from_lat: float = Field(ge=-90, le=90)
    from_lon: float = Field(ge=-180, le=180)
    to_lat: float = Field(ge=-90, le=90)
    to_lon: float = Field(ge=-180, le=180)

@router.post("/route/{trip_id}")
def save_route(trip_id: int, leg: Leg, user: User = Depends(current_user), db=Depends(get_db)):
    trip = db.get(Trip, trip_id)
    if not trip or trip.owner_id != user.id:
        raise HTTPException(403, "Only the host can set the route")
    data = fetch_json(f"https://router.project-osrm.org/route/v1/driving/{leg.from_lon},{leg.from_lat};"
                      f"{leg.to_lon},{leg.to_lat}?overview=full&geometries=geojson&annotations=duration")
    if data.get("code") != "Ok":
        raise HTTPException(400, "No road route found")
    route = data["routes"][0]
    seconds, points = 0, []
    for (lon, lat), step in zip(route["geometry"]["coordinates"], [0] + route["legs"][0]["annotation"]["duration"]):
        seconds += step
        points.append([lat, lon, round(seconds)])
    db.merge(Route(trip_id=trip_id, points=points))
    db.commit()
    return {"ok": True}

def km(a_lat, a_lon, b_lat, b_lon):
    x = math.radians(b_lon - a_lon) * math.cos(math.radians((a_lat + b_lat) / 2))
    return 6371 * math.hypot(x, math.radians(b_lat - a_lat))

def fit(trip, points, leg):
    """Pickup ETA if both places are within 2 km of the route, in travel order."""
    def nearest(lat, lon):
        return min(range(len(points)), key=lambda i: km(lat, lon, points[i][0], points[i][1]))
    a, b = nearest(leg.from_lat, leg.from_lon), nearest(leg.to_lat, leg.to_lon)
    off_a = km(leg.from_lat, leg.from_lon, *points[a][:2])
    off_b = km(leg.to_lat, leg.to_lon, *points[b][:2])
    if a >= b or off_a > 2 or off_b > 2:
        return None
    return trip.departs_at + timedelta(seconds=points[a][2]), round(off_a, 1)

@router.get("/match")
def match(leg: Leg = Depends(), user: User = Depends(current_user), db=Depends(get_db)):
    rows = db.execute(select(Trip, Route).join(Route, Route.trip_id == Trip.id).where(
        Trip.status == "open", Trip.departs_at > datetime.now(timezone.utc)).order_by(Trip.departs_at)).all()
    result = []
    for trip, route in rows:
        found, booking = fit(trip, route.points, leg), find_booking(db, trip.id, user.id)
        riders = count_riders(db, trip.id)
        if found and riders < trip.seats and not (booking and booking.status == "joined"):
            result.append({"id": trip.id, "origin": trip.origin, "destination": trip.destination,
                           "eta": found[0], "off_km": found[1], "share": math.ceil(trip.fare / (riders + 1))})
    return result

class PickupJoin(Leg):
    place: str = Field(min_length=2, max_length=200)

@router.post("/join/{trip_id}")
def join_on_way(trip_id: int, body: PickupJoin, user: User = Depends(current_user), db=Depends(get_db)):
    trip, route = db.get(Trip, trip_id), db.get(Route, trip_id)
    found = trip and route and fit(trip, route.points, body)
    if not found:
        raise HTTPException(400, "This trip does not pass your places")
    join_trip(trip_id, user, db)
    booking = find_booking(db, trip_id, user.id)
    db.merge(Pickup(booking_id=booking.id, place=body.place, eta=found[0]))
    db.commit()
    return {"ok": True}

@router.get("/pickups/{trip_id}")
def pickups(trip_id: int, user: User = Depends(current_user), db=Depends(get_db)):
    rows = db.execute(select(Pickup, User.name).join(Booking, Booking.id == Pickup.booking_id)
        .join(User, User.id == Booking.user_id)
        .where(Booking.trip_id == trip_id, Booking.status == "joined").order_by(Pickup.eta)).all()
    return [{"name": n, "place": p.place, "eta": p.eta} for p, n in rows]
