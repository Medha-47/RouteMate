from datetime import datetime
from sqlalchemy import DateTime, ForeignKey, UniqueConstraint, CheckConstraint, func
from sqlalchemy.orm import Mapped, mapped_column
from app.db import Base

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(unique=True)
    name: Mapped[str]
    password_hash: Mapped[str | None]
    role: Mapped[str] = mapped_column(default="student")
    is_blocked: Mapped[bool] = mapped_column(default=False)

class Trip(Base):
    __tablename__ = "trips"
    __table_args__ = (CheckConstraint("seats > 0"), CheckConstraint("fare > 0"))
    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    origin: Mapped[str]
    destination: Mapped[str]
    departs_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    seats: Mapped[int]
    fare: Mapped[int]
    status: Mapped[str] = mapped_column(default="open")

class Booking(Base):
    __tablename__ = "bookings"
    __table_args__ = (UniqueConstraint("trip_id", "user_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("trips.id"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    status: Mapped[str] = mapped_column(default="joined")

class AuditLog(Base):
    __tablename__ = "audit_log"
    id: Mapped[int] = mapped_column(primary_key=True)
    actor_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    action: Mapped[str]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

class Confirmation(Base):
    __tablename__ = "confirmations"
    booking_id: Mapped[int] = mapped_column(ForeignKey("bookings.id"), primary_key=True)

class Pickup(Base):
    __tablename__ = "pickups"
    booking_id: Mapped[int] = mapped_column(ForeignKey("bookings.id"), primary_key=True)
    place: Mapped[str]
    eta: Mapped[datetime] = mapped_column(DateTime(timezone=True))

class Gender(Base):
    __tablename__ = "genders"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), primary_key=True)
    gender: Mapped[str]

class WomenOnly(Base):
    __tablename__ = "women_only"
    trip_id: Mapped[int] = mapped_column(ForeignKey("trips.id"), primary_key=True)

class TripExtra(Base):
    __tablename__ = "trip_extras"
    trip_id: Mapped[int] = mapped_column(ForeignKey("trips.id"), primary_key=True)
    vehicle: Mapped[str]
    mode: Mapped[str]
    per_person: Mapped[int]
    min_people: Mapped[int]

class TripDriver(Base):
    __tablename__ = "trip_drivers"
    trip_id: Mapped[int] = mapped_column(ForeignKey("trips.id"), primary_key=True)
    name: Mapped[str]
    phone: Mapped[str]
