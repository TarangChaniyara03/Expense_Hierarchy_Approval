from pydantic import BaseModel, field_validator
from typing import Optional
from datetime import datetime

class ExpenseCreate(BaseModel):
    title:       str
    description: Optional[str] = None
    amount:      float
    category:    Optional[str] = None

    @field_validator("amount")
    @classmethod
    def amount_must_be_positive(cls, v):
        if v <= 0:
            raise ValueError("Amount must be greater than 0")
        return v

class ApprovalAction(BaseModel):
    action:  str
    remarks: Optional[str] = None

    @field_validator("action")
    @classmethod
    def action_must_be_valid(cls, v):
        if v not in ("approve", "reject"):
            raise ValueError("Action must be 'approve' or 'reject'")
        return v
