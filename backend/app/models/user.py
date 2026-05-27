from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from ..database import Base

class User(Base):
    __tablename__ = "users"
    id             = Column(Integer, primary_key=True, index=True)
    name           = Column(String(120), nullable=False)
    email          = Column(String(200), unique=True, nullable=False, index=True)
    password_hash  = Column(String(255), nullable=False)
    role           = Column(String(50), default="employee", nullable=False)
    department     = Column(String(100), nullable=True)
    approval_limit = Column(Float, default=0.0, nullable=False)
    monthly_quota  = Column(Integer, default=0, nullable=False)  # 0 = unlimited
    manager_id     = Column(Integer, ForeignKey("users.id"), nullable=True)
    is_active      = Column(Boolean, default=True)
    created_at     = Column(DateTime(timezone=True), server_default=func.now())
    updated_at     = Column(DateTime(timezone=True), onupdate=func.now())

    manager         = relationship("User", remote_side=[id], back_populates="subordinates")
    subordinates    = relationship("User", back_populates="manager")
    expenses        = relationship("Expense", back_populates="employee", foreign_keys="Expense.employee_id")
    approvals_given = relationship("ApprovalHistory", back_populates="approver")

    @property
    def is_admin(self):
        return self.role in ("admin", "ceo", "founder")
