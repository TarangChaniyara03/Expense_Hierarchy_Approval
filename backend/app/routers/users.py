from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Optional
from ..database import get_db
from ..models.user import User
from ..core.security import get_current_user, require_admin, hash_password
from ..services.hierarchy import get_full_chain, get_all_subordinates
from pydantic import BaseModel

router = APIRouter(prefix="/api/users", tags=["Users"])


class UserCreate(BaseModel):
    name:           str
    email:          str
    password:       str
    role:           str = "employee"
    department:     Optional[str] = None
    approval_limit: float = 0.0
    monthly_quota:  int   = 0
    manager_id:     Optional[int] = None


class UserUpdate(BaseModel):
    name:           Optional[str]   = None
    role:           Optional[str]   = None
    department:     Optional[str]   = None
    approval_limit: Optional[float] = None
    monthly_quota:  Optional[int]   = None
    manager_id:     Optional[int]   = None
    is_active:      Optional[bool]  = None


def serialize_user(u):
    return {
        "id":             u.id,
        "name":           u.name,
        "email":          u.email,
        "role":           u.role,
        "department":     u.department,
        "approval_limit": u.approval_limit,
        "monthly_quota":  u.monthly_quota,
        "manager_id":     u.manager_id,
        "manager_name":   u.manager.name if u.manager else None,
        "is_active":      u.is_active,
        "created_at":     str(u.created_at),
    }


@router.get("/")
def list_users(
    role: Optional[str] = None,
    is_active: Optional[bool] = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user)
):
    q = db.query(User)
    if role:       q = q.filter(User.role == role)
    if is_active is not None: q = q.filter(User.is_active == is_active)
    return [serialize_user(u) for u in q.order_by(User.name).all()]


@router.get("/hierarchy")
def get_hierarchy(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    all_users = db.query(User).filter(User.is_active == True).all()
    user_map  = {u.id: {**serialize_user(u), "children": []} for u in all_users}
    roots = []
    for u in all_users:
        if u.manager_id and u.manager_id in user_map:
            user_map[u.manager_id]["children"].append(user_map[u.id])
        elif not u.manager_id:
            roots.append(user_map[u.id])
    return roots


@router.get("/me/chain")
def my_chain(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return get_full_chain(current_user, db)


@router.get("/{user_id}")
def get_user(user_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user: raise HTTPException(status_code=404, detail="User not found")
    return serialize_user(user)


@router.post("/")
def create_user(payload: UserCreate, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    if db.query(User).filter(User.email == payload.email.lower().strip()).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    if payload.manager_id:
        if not db.query(User).filter(User.id == payload.manager_id, User.is_active == True).first():
            raise HTTPException(status_code=404, detail="Manager not found")
    user = User(
        name           = payload.name.strip(),
        email          = payload.email.lower().strip(),
        password_hash  = hash_password(payload.password),
        role           = payload.role,
        department     = payload.department,
        approval_limit = payload.approval_limit,
        monthly_quota  = payload.monthly_quota,
        manager_id     = payload.manager_id,
    )
    db.add(user); db.commit(); db.refresh(user)
    return serialize_user(user)


@router.patch("/{user_id}")
def update_user(
    user_id: int, payload: UserUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user: raise HTTPException(status_code=404, detail="User not found")
    if payload.manager_id == user_id:
        raise HTTPException(status_code=400, detail="User cannot be their own manager")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(user, field, value)
    db.commit(); db.refresh(user)
    return serialize_user(user)


@router.delete("/{user_id}")
def deactivate_user(user_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user: raise HTTPException(status_code=404, detail="User not found")
    if user.role in ("admin", "ceo", "founder"):
        raise HTTPException(status_code=400, detail="Cannot deactivate admin/CEO/Founder")
    user.is_active = False; db.commit()
    return {"message": f"{user.name} deactivated"}


@router.get("/{user_id}/subordinates")
def get_subordinates(user_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    ids = get_all_subordinates(user_id, db)
    return [serialize_user(u) for u in db.query(User).filter(User.id.in_(ids)).all()]


@router.get("/{user_id}/quota-status")
def get_quota_status(user_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    """Returns how many requests this user has made this month vs their quota."""
    from ..models.expense import Expense
    from datetime import datetime
    user = db.query(User).filter(User.id == user_id).first()
    if not user: raise HTTPException(status_code=404, detail="User not found")

    now = datetime.utcnow()
    count = db.query(Expense).filter(
        Expense.employee_id == user_id,
        Expense.status != "rejected",
        Expense.created_at >= datetime(now.year, now.month, 1)
    ).count()

    return {
        "user_id":       user_id,
        "name":          user.name,
        "monthly_quota": user.monthly_quota,
        "used_this_month": count,
        "remaining":     max(0, user.monthly_quota - count) if user.monthly_quota > 0 else None,
        "is_unlimited":  user.monthly_quota == 0,
        "quota_exceeded": user.monthly_quota > 0 and count >= user.monthly_quota,
    }
