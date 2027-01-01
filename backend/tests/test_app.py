"""End-to-end tests. They ERASE the database they run on, so use a separate one.

Run from backend/:  TEST_DATABASE_URL=<url of a database named ...test> python -m tests.test_app
"""
import os
import sys
from urllib.parse import urlparse

url = os.environ.get("TEST_DATABASE_URL", "")
if not urlparse(url).path.endswith("test"):
    sys.exit("Set TEST_DATABASE_URL to a separate database whose name ends in 'test'")
os.environ["DATABASE_URL"] = url
os.environ.setdefault("JWT_SECRET", "test-secret-test-secret-test-secret")
os.environ.setdefault("FRONTEND_URL", "http://localhost:5173")

from datetime import datetime, timedelta, timezone
from concurrent.futures import ThreadPoolExecutor
import bcrypt
from fastapi.testclient import TestClient
from app.db import Base, engine, Session
from app.models import User, Trip
from app.main import app
Base.metadata.drop_all(engine)
Base.metadata.create_all(engine)
h=bcrypt.hashpw(b"p",bcrypt.gensalt(4)).decode()
with Session() as db:
    for i in range(1,5): db.add(User(email=f"s{i}@d.test",name=f"S{i}",password_hash=h))
    db.flush()
    from app.models import Gender
    for i,u in enumerate(db.query(User).order_by(User.id)): db.add(Gender(user_id=u.id,gender="female" if i==0 else "male"))
    db.commit()
c=TestClient(app)
H=[{"Authorization":"Bearer "+c.post("/auth/login",json={"email":f"s{i}@d.test","password":"p"}).json()["token"]} for i in range(1,5)]
def post(hours,seats=3):
    return c.post("/trips",headers=H[0],json={"driver_name":"Ravi","driver_phone":"9000000000","origin":"Gate","destination":"Airport","departs_at":(datetime.now(timezone.utc)+timedelta(hours=hours)).isoformat(),"seats":seats,"fare":900}).json()["id"]
def get(i,u): return next(t for t in c.get("/trips",headers=H[u]).json() if t["id"]==i)
a=post(48); assert c.post(f"/trips/{a}/join",headers=H[1]).status_code==200
assert c.post(f"/trips/{a}/confirm",headers=H[1]).status_code==400
def move(i,hours):
    with Session() as db:
        db.get(Trip,i).departs_at=datetime.now(timezone.utc)+timedelta(hours=hours); db.commit()
move(a,10); assert get(a,1)["needs_confirm"]
assert c.post(f"/trips/{a}/confirm",headers=H[1]).status_code==200
move(a,2); t=get(a,1); assert t["riders"]==["S2"] and t["share"]==900, t
assert c.post(f"/trips/{a}/join",headers=H[0]).status_code==200 and get(a,0)["confirmed"]
assert c.post(f"/trips/{a}/cancel",headers=H[0]).status_code==200
b=post(48,2)
with ThreadPoolExecutor(3) as ex: codes=sorted(ex.map(lambda u:c.post(f"/trips/{b}/join",headers=H[u]).status_code,[1,2,3]))
assert codes==[200,409,409],codes
assert c.post(f"/trips/{b}/join",headers=H[0]).status_code==409  # duplicate booking
assert c.post("/trips",headers=H[0],json={"driver_name":"Ravi","driver_phone":"9000000000","origin":"Gate","destination":"Airport","departs_at":"2020-01-01T00:00:00Z","seats":3,"fare":900}).status_code==400  # past date
assert c.get("/admin",headers=H[0]).status_code==403  # students cannot use admin
print("ALL TESTS PASSED")
mine = c.get("/trips/mine", headers=H[0])
assert mine.status_code == 200 and any(r["cancelled"] for r in mine.json())  # my rides
print("MY RIDES TEST PASSED")
g=post(48)
assert c.post("/trips/gender",headers=H[0],json={"gender":"female"}).status_code==200
w=c.post("/trips",headers=H[0],json={"driver_name":"Ravi","driver_phone":"9000000000","origin":"Gate","destination":"Airport","women_only":True,"departs_at":(datetime.now(timezone.utc)+timedelta(hours=50)).isoformat(),"seats":3,"fare":900}).json()["id"]
assert c.post(f"/trips/{w}/join",headers=H[1]).status_code==403
assert get(g,0)["female"]==1 and all(t["id"]!=w for t in c.get("/trips",headers=H[1]).json())
print("GENDER TESTS PASSED")
rid=post(48)
body={"reason":"Other","details":"test"}
assert c.post(f"/trips/{rid}/report",headers=H[1],json=body).status_code==200
assert c.post(f"/trips/{rid}/report",headers=H[1],json=body).status_code==409
with Session() as db:
    db.get(User,4).role="admin"; db.commit()
rep=c.get("/admin",headers=H[3]).json()["reports"][0]
assert rep["status"]=="Pending" and rep["details"]=="test" and rep["submitted_at"] and rep["trip_open"]
assert c.post(f"/admin/reports/{rep['id']}/status",headers=H[3],json={"status":"Resolved"}).status_code==200
assert c.get("/admin",headers=H[3]).json()["reports"][0]["status"]=="Resolved"
print("REPORT TESTS PASSED")
fx=c.post("/trips",headers=H[0],json={"driver_name":"Ravi","driver_phone":"9000000000","origin":"Gate","destination":"Town","departs_at":(datetime.now(timezone.utc)+timedelta(hours=60)).isoformat(),"seats":4,"fare":200,"mode":"fixed","per_person":50,"min_people":3}).json()["id"]
assert get(fx,0)["share"]==200
c.post(f"/trips/{fx}/join",headers=H[1]); assert get(fx,0)["share"]==100
c.post(f"/trips/{fx}/join",headers=H[2]); assert get(fx,0)["share"]==66.67  # at the threshold: split
assert c.get("/admin/dashboard",headers=H[1]).status_code==403
assert c.get("/admin/dashboard",headers=H[3]).json()["stats"]["Students"]==3
print("FARE AND ADMIN TESTS PASSED")
A=H[3]
from app.trips import share_of
from app.models import TripExtra
with Session() as db:
    t=db.get(Trip,fx); db.get(TripExtra,fx).min_people=4
    assert [share_of(db,t,n) for n in (1,2,3,4,5)]==[200,100,66.67,50,50]
    db.rollback()
c.post(f"/trips/{fx}/cancel",headers=H[2]); assert get(fx,0)["share"]==100  # someone leaves
def login(e,p="p"): return c.post("/auth/login",json={"email":e,"password":p})
assert c.post("/admin/users/2/block",headers=A).status_code==200
r=login("s2@d.test"); assert r.status_code==403 and "Suspended" in r.json()["detail"]
assert c.get("/trips",headers=H[1]).status_code==401
c.post("/admin/users/2/unblock",headers=A); assert login("s2@d.test").status_code==200
assert c.post("/admin/users/2/delete",headers=A).status_code==200
assert login("s2@d.test").status_code==401
with Session() as db:
    db.add(User(email="s2@d.test",name="New",password_hash=h)); db.commit()  # same email is free again
assert login("s2@d.test").status_code==200
new={"name":"Ad Two","email":"a2@d.test","password":"password1"}
assert c.post("/admin/admins",headers=H[2],json=new).status_code==403
assert c.post("/admin/admins",headers=A,json=new).status_code==200 and login("a2@d.test","password1").status_code==200
assert c.post("/admin/admins",headers=A,json=new).status_code==409
ids=[a["id"] for a in c.get("/admin/admins",headers=A).json()]
assert c.post(f"/admin/admins/{ids[1]}/deactivate",headers=A).status_code==200
assert c.post(f"/admin/admins/{ids[0]}/deactivate",headers=A).status_code==400  # last admin
print("ACCOUNT, ADMIN AND FARE TESTS PASSED")

d={"origin":"Gate","destination":"Airport","departs_at":(datetime.now(timezone.utc)+timedelta(hours=70)).isoformat(),"seats":3,"fare":900}
assert c.post("/trips",headers=H[2],json={**d,"driver_name":"Ravi"}).status_code==422
i=c.post("/trips",headers=H[2],json={**d,"driver_name":"Ravi","driver_phone":"90000 00000"}).json()["id"]
assert get(i,2)["driver"]["phone"]=="90000 00000" and get(i,0)["driver"] is None
assert c.post(f"/trips/{i}/join",headers=H[0]).status_code==200 and get(i,0)["driver"]["name"]=="Ravi"
print("DRIVER TESTS PASSED")
