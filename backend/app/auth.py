import os
from datetime import datetime, timedelta, timezone
import bcrypt
import jwt
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
from sqlalchemy import select
from app.db import get_db
from app.models import User

router = APIRouter()
bearer = HTTPBearer()
SECRET = os.environ["JWT_SECRET"]

class Login(BaseModel):
    email: str
    password: str

def make_token(user):
    expires = datetime.now(timezone.utc) + timedelta(hours=12)
    return jwt.encode({"sub": str(user.id), "exp": expires}, SECRET, algorithm="HS256")

def current_user(creds: HTTPAuthorizationCredentials = Depends(bearer), db=Depends(get_db)):
    try:
        data = jwt.decode(creds.credentials, SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(401, "Please sign in again")
    user = db.get(User, int(data["sub"]))
    if not user or user.is_blocked:
        raise HTTPException(401, "Account unavailable")
    return user

@router.post("/auth/login")
def login(body: Login, db=Depends(get_db)):
    user = db.scalar(select(User).where(User.email == body.email.lower()))
    if not user or not user.password_hash or not bcrypt.checkpw(
        body.password.encode(), user.password_hash.encode()
    ):
        raise HTTPException(401, "Wrong email or password")
    return {"token": make_token(user)}

@router.get("/me")
def me(user: User = Depends(current_user)):
    return {"name": user.name, "email": user.email, "role": user.role}

from google.auth.transport import requests as google_requests
from google.oauth2 import id_token

class GoogleLogin(BaseModel):
    credential: str

@router.post("/auth/google")
def google_login(body: GoogleLogin, db=Depends(get_db)):
    try:
        info = id_token.verify_oauth2_token(
            body.credential, google_requests.Request(), os.environ["GOOGLE_CLIENT_ID"])
    except ValueError:
        raise HTTPException(401, "Google sign-in failed")
    domain = os.environ["ALLOWED_EMAIL_DOMAIN"]
    email = info.get("email", "").lower()
    if not info.get("email_verified") or info.get("hd") != domain or not email.endswith("@" + domain):
        raise HTTPException(403, "Use your college email")
    user = db.scalar(select(User).where(User.email == email))
    if not user:
        user = User(email=email, name=info.get("name", "Student"))
        db.add(user)
        db.commit()
    if user.is_blocked:
        raise HTTPException(403, "Account blocked")
    return {"token": make_token(user)}
