from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os
from .database import engine, Base
from .models import user, expense
from .routers import auth, users, expenses, uploads
from .core.security import hash_password
from .database import SessionLocal
from .models.user import User

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Expense Approval System", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve uploaded files
os.makedirs("uploads", exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(expenses.router)
app.include_router(uploads.router)

@app.get("/")
def root():
    return {"message": "Expense Approval System API"}

@app.on_event("startup")
def seed_admin():
    db = SessionLocal()
    try:
        existing = db.query(User).first()
        if not existing:
            admin = User(
                name="Admin CEO",
                email="admin@company.com",
                password_hash=hash_password("Admin@123"),
                role="admin",
                department="Management",
                approval_limit=0,
                manager_id=None,
                is_active=True,
            )
            db.add(admin)
            db.commit()
            print("✅ Admin created: admin@company.com / Admin@123")
        else:
            print(f"✅ Found {db.query(User).count()} users in DB")
    finally:
        db.close()
