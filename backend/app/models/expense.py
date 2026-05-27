from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from ..database import Base

class Expense(Base):
    __tablename__ = "expenses"
    id                  = Column(Integer, primary_key=True, index=True)
    employee_id         = Column(Integer, ForeignKey("users.id"), nullable=False)
    title               = Column(String(200), nullable=False)
    description         = Column(Text, nullable=True)
    amount              = Column(Float, nullable=False)
    category            = Column(String(100), nullable=True)
    status              = Column(String(50), default="pending")
    current_approver_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    approved_by_id      = Column(Integer, ForeignKey("users.id"), nullable=True)
    rejection_reason    = Column(Text, nullable=True)
    attachment_url      = Column(String(500), nullable=True)
    attachment_name     = Column(String(200), nullable=True)
    created_at          = Column(DateTime(timezone=True), server_default=func.now())
    updated_at          = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    employee         = relationship("User", foreign_keys=[employee_id], back_populates="expenses")
    current_approver = relationship("User", foreign_keys=[current_approver_id])
    approved_by      = relationship("User", foreign_keys=[approved_by_id])
    history          = relationship("ApprovalHistory", back_populates="expense", order_by="ApprovalHistory.timestamp")

class ApprovalHistory(Base):
    __tablename__ = "approval_history"
    id          = Column(Integer, primary_key=True, index=True)
    expense_id  = Column(Integer, ForeignKey("expenses.id"), nullable=False)
    approver_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    action      = Column(String(50), nullable=False)
    remarks     = Column(Text, nullable=True)
    timestamp   = Column(DateTime(timezone=True), server_default=func.now())

    expense  = relationship("Expense", back_populates="history")
    approver = relationship("User", back_populates="approvals_given")
