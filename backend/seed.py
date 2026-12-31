import os
import bcrypt
from sqlalchemy import select
from app.db import Base, engine, Session
from app.models import User

Base.metadata.create_all(engine)

people = [
    ("student1@demo.test", "Demo Student 1", "student", "DEMO_PASSWORD"),
    ("student2@demo.test", "Demo Student 2", "student", "DEMO_PASSWORD"),
    ("admin@demo.test", "Demo Admin", "admin", "ADMIN_PASSWORD"),
]

with Session() as db:
    for email, name, role, key in people:
        if not db.scalar(select(User).where(User.email == email)):
            hashed = bcrypt.hashpw(os.environ[key].encode(), bcrypt.gensalt()).decode()
            db.add(User(email=email, name=name, role=role, password_hash=hashed))
    db.commit()
print("Database ready")
