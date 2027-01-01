from app.models import Gender
"""College email sign-up: OTP by email, then profile and password."""
import hashlib
import hmac
import json
import os
import secrets
import urllib.request
from datetime import datetime, timedelta, timezone

import bcrypt
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import DateTime, ForeignKey, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Mapped, mapped_column

from app.auth import SECRET, make_token
from app.db import Base, engine, get_db
from app.models import User

COLLEGE_DOMAIN = "av.students.amrita.edu"
# comma-separated list, for example: av.students.amrita.edu,gmail.com
DOMAINS = [d.strip().lower() for d in os.getenv("ALLOWED_EMAIL_DOMAIN", COLLEGE_DOMAIN).split(",") if d.strip()]


class Profile(Base):
    __tablename__ = "profiles"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), primary_key=True)
    year: Mapped[int]
    section: Mapped[str]
    roll_no: Mapped[str] = mapped_column(unique=True)


class College(Base):
    __tablename__ = "colleges"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), primary_key=True)
    name: Mapped[str]


class Otp(Base):
    __tablename__ = "otps"
    email: Mapped[str] = mapped_column(primary_key=True)
    code_hash: Mapped[str]
    sent_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    attempts: Mapped[int] = mapped_column(default=0)
    sends: Mapped[int] = mapped_column(default=1)


Base.metadata.create_all(engine, tables=[Profile.__table__, Otp.__table__, College.__table__])
router = APIRouter(prefix="/auth/signup")


class Start(BaseModel):
    email: str = Field(max_length=120)


class Finish(Start):
    gender: str = ""
    college: str = Field(min_length=2, max_length=100)
    code: str = Field(pattern=r"^\d{6}$")
    name: str = Field(min_length=2, max_length=60)
    year: int = Field(ge=1, le=5)
    section: str = Field(min_length=1, max_length=10)
    roll_no: str = Field(min_length=5, max_length=30)
    password: str = Field(min_length=8, max_length=72)
    consent: bool


def college_email(email):
    email = email.strip().lower()
    local, _, domain = email.partition("@")
    if not local or domain not in DOMAINS:
        raise HTTPException(400, "Use an email ending in " + " or ".join(f"@{d}" for d in DOMAINS))
    return email


def digest(email, code):
    return hmac.new(SECRET.encode(), f"{email}:{code}".encode(), hashlib.sha256).hexdigest()


def send_code(email, code):
    key, sender = os.getenv("BREVO_API_KEY"), os.getenv("MAIL_FROM")
    if not key or not sender:
        raise HTTPException(503, "Email sending is not set up")
    body = {
        "sender": {"name": "Route Mate", "email": sender},
        "to": [{"email": email}],
        "subject": "Your Route Mate code",
        "textContent": f"Your code is {code}. It expires in 10 minutes.",
    }
    request = urllib.request.Request(
        "https://api.brevo.com/v3/smtp/email",
        data=json.dumps(body).encode(),
        headers={"api-key": key, "content-type": "application/json"},
    )
    try:
        urllib.request.urlopen(request, timeout=20).close()
    except OSError as error:
        print("Email error:", error)
        raise HTTPException(502, "Could not send the email. Try again later.")


@router.post("/start")
def start(body: Start, db=Depends(get_db)):
    email = college_email(body.email)
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(409, "This email already has an account. Sign in instead.")
    now = datetime.now(timezone.utc)
    otp = db.get(Otp, email, with_for_update=True)
    sends = 1
    if otp:
        age = now - otp.sent_at
        if age < timedelta(seconds=60):
            raise HTTPException(429, "Wait a minute before asking for another code")
        if age < timedelta(days=1):
            sends = otp.sends + 1
        if sends > 5:
            raise HTTPException(429, "Too many codes. Try again tomorrow.")
    code = f"{secrets.randbelow(1_000_000):06d}"
    send_code(email, code)
    db.merge(Otp(email=email, code_hash=digest(email, code), sent_at=now, attempts=0, sends=sends))
    db.commit()
    return {"ok": True}


@router.post("/finish")
def finish(body: Finish, db=Depends(get_db)):
    email = college_email(body.email)
    if not body.consent:
        raise HTTPException(400, "Please agree to the use of your details")
    if len(body.password.encode()) > 72:
        raise HTTPException(400, "Password is too long")
    if body.gender not in ("female", "male", "other"):
        raise HTTPException(400, "Select your gender")
    if len(body.college.strip()) < 2:
        raise HTTPException(400, "Enter your college name")
    otp = db.get(Otp, email, with_for_update=True)
    expired = not otp or datetime.now(timezone.utc) - otp.sent_at > timedelta(minutes=10)
    if expired or otp.attempts >= 5:
        raise HTTPException(400, "Code expired. Ask for a new one.")
    if not hmac.compare_digest(otp.code_hash, digest(email, body.code)):
        otp.attempts += 1
        db.commit()
        raise HTTPException(400, "Wrong code")
    hashed = bcrypt.hashpw(body.password.encode(), bcrypt.gensalt()).decode()
    user = User(email=email, name=body.name.strip(), password_hash=hashed)
    try:
        db.add(user)
        db.flush()
        db.add(Gender(user_id=user.id, gender=body.gender))
        db.add(College(user_id=user.id, name=body.college.strip()))
        db.add(Profile(user_id=user.id, year=body.year, section=body.section.strip().upper(),
                       roll_no=body.roll_no.strip().upper()))
        otp.code_hash = ""
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "That email or roll number is already registered")
    return {"token": make_token(user)}


class Reset(Start):
    code: str = Field(pattern=r"^\d{6}$")
    password: str = Field(min_length=8, max_length=72)


@router.post("/reset/start")
def reset_start(body: Start, db=Depends(get_db)):
    email = college_email(body.email)
    if not db.scalar(select(User).where(User.email == email)):
        raise HTTPException(404, "No account with this email")
    now = datetime.now(timezone.utc)
    otp = db.get(Otp, email, with_for_update=True)
    recent = otp and now - otp.sent_at < timedelta(days=1)
    if otp and now - otp.sent_at < timedelta(seconds=60):
        raise HTTPException(429, "Wait a minute before asking for another code")
    if recent and otp.sends >= 5:
        raise HTTPException(429, "Too many codes. Try again tomorrow.")
    code = f"{secrets.randbelow(1_000_000):06d}"
    send_code(email, code)
    db.merge(Otp(email=email, code_hash=digest(email, code), sent_at=now, attempts=0,
                 sends=otp.sends + 1 if recent else 1))
    db.commit()
    return {"ok": True}


@router.post("/reset/finish")
def reset_finish(body: Reset, db=Depends(get_db)):
    email = college_email(body.email)
    if len(body.password.encode()) > 72:
        raise HTTPException(400, "Password is too long")
    otp = db.get(Otp, email, with_for_update=True)
    if not otp or datetime.now(timezone.utc) - otp.sent_at > timedelta(minutes=10) or otp.attempts >= 5:
        raise HTTPException(400, "Code expired. Ask for a new one.")
    if not hmac.compare_digest(otp.code_hash, digest(email, body.code)):
        otp.attempts += 1
        db.commit()
        raise HTTPException(400, "Wrong code")
    user = db.scalar(select(User).where(User.email == email))
    if not user:
        raise HTTPException(404, "No account with this email")
    user.password_hash = bcrypt.hashpw(body.password.encode(), bcrypt.gensalt()).decode()
    otp.code_hash = ""
    db.commit()
    return {"ok": True}
