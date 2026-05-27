from pydantic import BaseModel, EmailStr, field_validator
from typing import Optional
from datetime import datetime

class UserCreate(BaseModel):
    name:           str
    email:          EmailStr
    password:       str
    role:           str = "employee"
    department:     Optional[str] = None
    approval_limit: float = 0.0
    manager_id:     Optional[int] = None

class UserUpdate(BaseModel):
    name:           Optional[str]   = None
    role:           Optional[str]   = None
    department:     Optional[str]   = None
    approval_limit: Optional[float] = None
    manager_id:     Optional[int]   = None
    is_active:      Optional[bool]  = None

class UserLogin(BaseModel):
    email:    EmailStr
    password: str

class ChangePasswordPayload(BaseModel):
    current_password: str
    new_password:     str
