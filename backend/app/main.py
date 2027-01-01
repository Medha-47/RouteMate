import os
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import create_engine, text
from app.auth import router as auth_router

load_dotenv()
url = os.environ["DATABASE_URL"].replace("postgresql://", "postgresql+psycopg://", 1)
engine = create_engine(url, pool_pre_ping=True)

app = FastAPI(title="Route Mate API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.environ["FRONTEND_URL"]],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health():
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    return {"status": "ok", "database": "connected"}
app.include_router(auth_router)
from app.admin import router as admin_router
app.include_router(admin_router)

from app.trips import router as trips_router
app.include_router(trips_router)

from app.signup import router as signup_router
app.include_router(signup_router)

from app.maps import router as maps_router
app.include_router(maps_router)
