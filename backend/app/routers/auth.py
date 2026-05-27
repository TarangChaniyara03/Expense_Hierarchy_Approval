from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models.user import User
from ..core.security import verify_password, create_access_token, hash_password, get_current_user

router = APIRouter(prefix="/api/auth", tags=["Auth"])

def serialize_user(u):
    return {
        "id": u.id, "name": u.name, "email": u.email,
        "role": u.role, "department": u.department,
        "approval_limit": u.approval_limit,
        "manager_id": u.manager_id,
        "manager_name": u.manager.name if u.manager else None,
        "is_active": u.is_active,
        "created_at": str(u.created_at),
    }

class LoginPayload:
    def __init__(self, email: str, password: str):
        self.email = email
        self.password = password

from pydantic import BaseModel

class LoginSchema(BaseModel):
    email: str
    password: str

class ChangePasswordSchema(BaseModel):
    current_password: str
    new_password: str

@router.post("/login")
def login(payload: LoginSchema, db: Session = Depends(get_db)):
    user = db.query(User).filter(
        User.email == payload.email.lower().strip(),
        User.is_active == True
    ).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token({"sub": str(user.id)})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": serialize_user(user)
    }

@router.get("/me")
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.refresh(current_user)
    return serialize_user(current_user)

@router.post("/change-password")
def change_password(payload: ChangePasswordSchema, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Current password incorrect")
    current_user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password changed"}
