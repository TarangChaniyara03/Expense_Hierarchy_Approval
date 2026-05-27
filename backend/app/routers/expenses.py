from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional
from datetime import datetime
from ..database import get_db
from ..models.user import User
from ..models.expense import Expense, ApprovalHistory
from ..schemas.expense import ApprovalAction
from ..core.security import get_current_user, require_admin
from ..services.hierarchy import find_approver, get_all_subordinates
from ..services.email import (
    email_new_request, email_status_update,
    email_submitted_confirmation, send_email
)
from pydantic import BaseModel
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from fastapi.responses import StreamingResponse
import io
from datetime import datetime as dt, datetime
import threading

router = APIRouter(prefix="/api/expenses", tags=["Expenses"])


class ExpenseCreateWithAttachment(BaseModel):
    title:           str
    description:     Optional[str] = None
    amount:          float
    category:        Optional[str] = None
    attachment_url:  Optional[str] = None
    attachment_name: Optional[str] = None


class RevokePayload(BaseModel):
    remarks: Optional[str] = "Revoked — returned to pending"


def send_async(fn, *args, **kwargs):
    t = threading.Thread(target=fn, args=args, kwargs=kwargs, daemon=True)
    t.start()


def serialize_history(h):
    return {
        "id":           h.id,
        "action":       h.action,
        "remarks":      h.remarks,
        "timestamp":    h.timestamp,
        "approver_id":  h.approver_id,
        "approver_name": h.approver.name if h.approver else "—"
    }


def serialize_expense(e, include_history=True):
    return {
        "id":                    e.id,
        "title":                 e.title,
        "description":           e.description,
        "amount":                e.amount,
        "category":              e.category,
        "status":                e.status,
        "employee_id":           e.employee_id,
        "employee_name":         e.employee.name if e.employee else "—",
        "current_approver_id":   e.current_approver_id,
        "current_approver_name": e.current_approver.name if e.current_approver else None,
        "approved_by_id":        e.approved_by_id,
        "approved_by_name":      e.approved_by.name if e.approved_by else None,
        "rejection_reason":      e.rejection_reason,
        "attachment_url":        e.attachment_url,
        "attachment_name":       e.attachment_name,
        "created_at":            e.created_at,
        "updated_at":            e.updated_at,
         "rejected_by_name":      next(
            (h.approver.name for h in e.history if h.action == "rejected" and h.approver),None),
        "history":               [serialize_history(h) for h in e.history] if include_history else [],
    }
    


@router.get("/export")
def export_expenses(
    status: str = "all",
    period: str = "all",
    amount_min: Optional[float] = None,
    amount_max: Optional[float] = None,
    employee_id: Optional[int] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Export expenses to Excel — manager and above."""
    if current_user.role not in ("admin", "ceo", "founder", "director", "manager"):
        raise HTTPException(status_code=403, detail="Not authorized")

    # Build query
    q = db.query(Expense)

    # For managers/directors — only their team
    if current_user.role in ("manager", "director"):
        sub_ids = get_all_subordinates(current_user.id, db)
        if sub_ids:
            q = q.filter(Expense.employee_id.in_(sub_ids))

    if status and status != "all":
        q = q.filter(Expense.status == status)

    if employee_id:
        q = q.filter(Expense.employee_id == employee_id)

    if amount_min is not None:
        q = q.filter(Expense.amount >= amount_min)
    if amount_max is not None:
        q = q.filter(Expense.amount <= amount_max)

    now = dt.utcnow()
    if period == "this_month":
        q = q.filter(Expense.created_at >= dt(now.year, now.month, 1))
    elif period == "last_month":
        if now.month == 1:
            q = q.filter(Expense.created_at >= dt(now.year-1, 12, 1),
                         Expense.created_at < dt(now.year, 1, 1))
        else:
            q = q.filter(Expense.created_at >= dt(now.year, now.month-1, 1),
                         Expense.created_at < dt(now.year, now.month, 1))
    elif period == "this_year":
        q = q.filter(Expense.created_at >= dt(now.year, 1, 1))
    elif period == "last_year":
        q = q.filter(Expense.created_at >= dt(now.year-1, 1, 1),
                     Expense.created_at < dt(now.year, 1, 1))

    # Use date_from/date_to if provided (from period filter in UI)
    if date_from:
        try: q = q.filter(Expense.created_at >= datetime.fromisoformat(date_from.replace("Z","").replace("+00:00","")))
        except: pass
    if date_to:
        try: q = q.filter(Expense.created_at < datetime.fromisoformat(date_to.replace("Z","").replace("+00:00","")))
        except: pass

    expenses = q.order_by(Expense.created_at.desc()).all()

    # Create workbook
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = f"{status.capitalize()} Expenses"

    # Colors
    header_fill   = PatternFill("solid", fgColor="1E3A8A")
    summary_fill  = PatternFill("solid", fgColor="EFF6FF")
    approved_fill = PatternFill("solid", fgColor="F0FDF4")
    rejected_fill = PatternFill("solid", fgColor="FEF2F2")
    pending_fill  = PatternFill("solid", fgColor="FFFBEB")
    alt_fill      = PatternFill("solid", fgColor="F8FAFC")

    header_font  = Font(bold=True, color="FFFFFF", size=11)
    title_font   = Font(bold=True, color="1E3A8A", size=14)
    summary_font = Font(bold=True, color="1E40AF", size=11)
    border = Border(
        left=Side(style="thin", color="E2E8F0"),
        right=Side(style="thin", color="E2E8F0"),
        top=Side(style="thin", color="E2E8F0"),
        bottom=Side(style="thin", color="E2E8F0")
    )

    # Title row
    ws.merge_cells("A1:K1")
    title_cell = ws["A1"]
    period_labels = {
        "all": "All Time", "this_month": "This Month",
        "last_month": "Last Month", "this_year": "This Year",
        "last_year": "Last Year"
    }
    title_cell.value = f"ExpenseFlow — {status.capitalize()} Expenses ({period_labels.get(period, period)})"
    title_cell.font  = Font(bold=True, color="1E3A8A", size=16)
    title_cell.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[1].height = 36

    # Generated on
    ws.merge_cells("A2:K2")
    gen_cell = ws["A2"]
    gen_cell.value = f"Generated on: {dt.now().strftime('%d %B %Y, %I:%M %p')}   |   Generated by: {current_user.name} ({current_user.role})"
    gen_cell.font  = Font(color="64748B", size=10, italic=True)
    gen_cell.alignment = Alignment(horizontal="center")
    ws.row_dimensions[2].height = 20

    ws.append([])  # blank row

    # Summary section
    total_amount   = sum(e.amount for e in expenses)
    approved_count = sum(1 for e in expenses if e.status == "approved")
    pending_count  = sum(1 for e in expenses if e.status == "pending")
    rejected_count = sum(1 for e in expenses if e.status == "rejected")

    summary_headers = ["Total Requests", "Total Amount (₹)", "Approved", "Pending", "Rejected"]
    summary_values  = [len(expenses), f"₹{total_amount:,.0f}", approved_count, pending_count, rejected_count]

    for i, (h, v) in enumerate(zip(summary_headers, summary_values)):
        col = i + 1
        hcell = ws.cell(row=4, column=col, value=h)
        hcell.font      = Font(bold=True, color="1E40AF", size=10)
        hcell.fill      = summary_fill
        hcell.alignment = Alignment(horizontal="center")
        hcell.border    = border

        vcell = ws.cell(row=5, column=col, value=v)
        vcell.font      = Font(bold=True, color="0F172A", size=12)
        vcell.fill      = summary_fill
        vcell.alignment = Alignment(horizontal="center")
        vcell.border    = border

    ws.row_dimensions[4].height = 22
    ws.row_dimensions[5].height = 26
    ws.append([])  # blank row

    # Main table headers
    headers = [
        "Request ID", "Employee Name", "Title / Purpose",
        "Category", "Amount (₹)", "Status",
        "Requested To", "Approved / Rejected By",
        "Submitted Date", "Description", "Bill Attached"
    ]
    header_row = 7
    for col, h in enumerate(headers, 1):
        cell = ws.cell(row=header_row, column=col, value=h)
        cell.font      = header_font
        cell.fill      = header_fill
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border    = border
    ws.row_dimensions[header_row].height = 28

    # Data rows
    for idx, e in enumerate(expenses):
        row = header_row + 1 + idx

        # Row fill based on status
        if e.status == "approved":
            row_fill = approved_fill
        elif e.status == "rejected":
            row_fill = rejected_fill
        elif e.status == "pending":
            row_fill = pending_fill
        else:
            row_fill = alt_fill if idx % 2 == 0 else PatternFill("solid", fgColor="FFFFFF")

        approved_by = ""
        rejected_by = ""
        for h in e.history:
            if h.action == "approved" and h.approver:
                approved_by = h.approver.name
            if h.action == "rejected" and h.approver:
                rejected_by = h.approver.name

        action_by = approved_by or rejected_by or "—"
        requested_to = e.current_approver.name if e.current_approver else (approved_by or "—")
        has_bill = "Yes ✓" if e.attachment_url else "No"

        values = [
            f"#{e.id}",
            e.employee.name if e.employee else "—",
            e.title,
            e.category or "—",
            e.amount,
            e.status.capitalize(),
            requested_to,
            action_by,
            e.created_at.strftime("%d %b %Y") if e.created_at else "—",
            e.description or "—",
            has_bill
        ]

        for col, val in enumerate(values, 1):
            cell = ws.cell(row=row, column=col, value=val)
            cell.fill      = row_fill
            cell.border    = border
            cell.alignment = Alignment(vertical="center", wrap_text=(col in [3, 10]))
            if col == 5:  # Amount column
                cell.font      = Font(bold=True, color="0F172A")
                cell.alignment = Alignment(horizontal="right", vertical="center")
            elif col == 6:  # Status column
                color_map = {"Approved":"16A34A", "Rejected":"DC2626", "Pending":"D97706"}
                cell.font = Font(bold=True, color=color_map.get(val, "0F172A"))
                cell.alignment = Alignment(horizontal="center", vertical="center")
            elif col == 1:  # ID column
                cell.alignment = Alignment(horizontal="center", vertical="center")

        ws.row_dimensions[row].height = 22

    # Column widths
    col_widths = [12, 22, 35, 16, 15, 12, 22, 22, 16, 35, 14]
    for i, w in enumerate(col_widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w

    # Freeze header row
    ws.freeze_panes = f"A{header_row + 1}"

    # Add auto-filter
    ws.auto_filter.ref = f"A{header_row}:K{header_row + len(expenses)}"

    # Save to buffer
    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)

    filename = f"ExpenseFlow_{status}_{period}_{dt.now().strftime('%Y%m%d_%H%M')}.xlsx"
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@router.post("/")
def create_expense(
    payload: ExpenseCreateWithAttachment,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if payload.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be greater than 0")

    # Find approver first to know if it will be auto-approved or pending
    approver = find_approver(current_user, payload.amount, db)
    will_be_auto_approved = approver is None

    # Quota check — ONLY for AUTO-APPROVED requests
    # Requests going to an approver are unlimited (approved by real person)
    if will_be_auto_approved and current_user.monthly_quota > 0:
        now = datetime.utcnow()
        used = db.query(Expense).filter(
            Expense.employee_id == current_user.id,
            Expense.status == "approved",
            Expense.approved_by_id == current_user.id,  # auto-approved by themselves
            Expense.created_at >= datetime(now.year, now.month, 1)
        ).count()
        if used >= current_user.monthly_quota:
            raise HTTPException(
                status_code=400,
                detail=f"Monthly auto-approval quota exceeded ({used}/{current_user.monthly_quota} this month). Submit to your manager instead or contact admin to increase limit."
            )

    if approver is None:
        status      = "approved"
        approver_id = None
        approved_by = current_user.id
        note        = "Auto-approved — within your approval limit"
    else:
        status      = "pending"
        approver_id = approver.id
        approved_by = None
        note        = f"Submitted — awaiting approval from {approver.name}"

    expense = Expense(
        employee_id         = current_user.id,
        title               = payload.title.strip(),
        description         = payload.description,
        amount              = payload.amount,
        category            = payload.category,
        status              = status,
        current_approver_id = approver_id,
        approved_by_id      = approved_by,
        attachment_url      = payload.attachment_url,
        attachment_name     = payload.attachment_name,
    )
    db.add(expense)
    db.flush()
    db.add(ApprovalHistory(
        expense_id  = expense.id,
        approver_id = current_user.id,
        action      = "submitted" if status == "pending" else "auto_approved",
        remarks     = note
    ))
    db.commit()
    db.refresh(expense)

    # Emails
    if status == "pending" and approver:
        send_async(email_new_request,
            approver.email, approver.name,
            current_user.name, payload.title, payload.amount,
            expense.id, payload.category or "",
            payload.description or "", payload.attachment_url or "",
            payload.attachment_name or ""
        )
        send_async(email_submitted_confirmation,
            current_user.email, current_user.name,
            payload.title, payload.amount,
            approver.name, expense.id,
            payload.category or "", payload.description or "",
            payload.attachment_url or "", payload.attachment_name or ""
        )
    elif status == "approved":
        send_async(email_status_update,
            current_user.email, current_user.name,
            payload.title, payload.amount,
            "approved", "Auto-approved within your limit", expense.id,
            current_user.name, payload.category or "",
            payload.description or "", payload.attachment_url or "",
            payload.attachment_name or ""
        )

    return serialize_expense(expense)


@router.get("/my")
def my_expenses(
    status: Optional[str] = None,
    page: int = Query(1, ge=1),
    per_page: int = Query(10, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    q = db.query(Expense).filter(Expense.employee_id == current_user.id)
    if status: q = q.filter(Expense.status == status)
    total = q.count()
    items = q.order_by(Expense.created_at.desc()).offset((page-1)*per_page).limit(per_page).all()
    return {"total": total, "page": page, "per_page": per_page,
            "total_pages": (total+per_page-1)//per_page,
            "items": [serialize_expense(e, False) for e in items]}


@router.get("/pending-approvals")
def pending_approvals(
    page: int = Query(1, ge=1),
    per_page: int = Query(10, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    q = db.query(Expense).filter(
        Expense.current_approver_id == current_user.id,
        Expense.status == "pending"
    )
    total = q.count()
    items = q.order_by(Expense.created_at.asc()).offset((page-1)*per_page).limit(per_page).all()
    return {"total": total, "page": page, "per_page": per_page,
            "total_pages": (total+per_page-1)//per_page,
            "items": [serialize_expense(e, False) for e in items]}


@router.get("/team")
def team_expenses(
    status: Optional[str] = None,
    search: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    amount_min: Optional[float] = None,
    amount_max: Optional[float] = None,
    page: int = Query(1, ge=1),
    per_page: int = Query(10, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    sub_ids = get_all_subordinates(current_user.id, db)
    if not sub_ids:
        return {"total": 0, "page": page, "per_page": per_page, "total_pages": 0, "items": []}
    q = db.query(Expense).join(Expense.employee).filter(Expense.employee_id.in_(sub_ids))
    if status: q = q.filter(Expense.status == status)
    if search:
        q = q.filter(
            User.name.ilike(f"%{search}%") |
            Expense.title.ilike(f"%{search}%")
        )
    if date_from:
        try: q = q.filter(Expense.created_at >= datetime.fromisoformat(date_from.replace("Z","").replace("+00:00","")))
        except: pass
    if date_to:
        try: q = q.filter(Expense.created_at < datetime.fromisoformat(date_to.replace("Z","").replace("+00:00","")))
        except: pass
    if amount_min is not None: q = q.filter(Expense.amount >= amount_min)
    if amount_max is not None: q = q.filter(Expense.amount <= amount_max)
    total = q.count()
    items = q.order_by(Expense.created_at.desc()).offset((page-1)*per_page).limit(per_page).all()
    return {"total": total, "page": page, "per_page": per_page,
            "total_pages": (total+per_page-1)//per_page,
            "items": [serialize_expense(e, False) for e in items]}


@router.get("/all-pending")
def all_pending_expenses(
    page: int = Query(1, ge=1),
    per_page: int = Query(10, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """All pending expenses — for admin/CEO/founder to approve any request."""
    if current_user.role not in ("admin", "founder", "ceo"):
        raise HTTPException(status_code=403, detail="Not authorized")
    q = db.query(Expense).filter(Expense.status == "pending")
    total = q.count()
    items = q.order_by(Expense.created_at.asc()).offset((page-1)*per_page).limit(per_page).all()
    return {"total": total, "page": page, "per_page": per_page,
            "total_pages": (total+per_page-1)//per_page,
            "items": [serialize_expense(e, False) for e in items]}


@router.get("/all")
def all_expenses(
    status: Optional[str] = None,
    employee_id: Optional[int] = None,
    search: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    amount_min: Optional[float] = None,
    amount_max: Optional[float] = None,
    page: int = Query(1, ge=1),
    per_page: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(require_admin)
):
    q = db.query(Expense).join(Expense.employee)
    if status:      q = q.filter(Expense.status == status)
    if employee_id: q = q.filter(Expense.employee_id == employee_id)
    if search:
        q = q.filter(
            User.name.ilike(f"%{search}%") |
            Expense.title.ilike(f"%{search}%")
        )
    if date_from:
        try: q = q.filter(Expense.created_at >= datetime.fromisoformat(date_from.replace("Z","").replace("+00:00","")))
        except: pass
    if date_to:
        try: q = q.filter(Expense.created_at < datetime.fromisoformat(date_to.replace("Z","").replace("+00:00","")))
        except: pass
    if amount_min is not None: q = q.filter(Expense.amount >= amount_min)
    if amount_max is not None: q = q.filter(Expense.amount <= amount_max)
    total = q.count()
    items = q.order_by(Expense.created_at.desc()).offset((page-1)*per_page).limit(per_page).all()
    return {"total": total, "page": page, "per_page": per_page,
            "total_pages": (total+per_page-1)//per_page,
            "items": [serialize_expense(e, False) for e in items]}


@router.get("/stats/me")
def my_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    base = db.query(Expense).filter(Expense.employee_id == current_user.id)
    now = datetime.utcnow()
    # Count only auto-approved requests this month for quota
    quota_used = db.query(Expense).filter(
        Expense.employee_id == current_user.id,
        Expense.status == "approved",
        Expense.approved_by_id == current_user.id,
        Expense.created_at >= datetime(now.year, now.month, 1)
    ).count()
    return {
        "total":    base.count(),
        "pending":  base.filter(Expense.status == "pending").count(),
        "approved": base.filter(Expense.status == "approved").count(),
        "rejected": base.filter(Expense.status == "rejected").count(),
        "need_my_approval": db.query(Expense).filter(
            Expense.current_approver_id == current_user.id,
            Expense.status == "pending"
        ).count(),
        "quota_used":      quota_used,
        "monthly_quota":   current_user.monthly_quota,
        "quota_remaining": max(0, current_user.monthly_quota - quota_used) if current_user.monthly_quota > 0 else None,
    }


@router.get("/stats/admin")
def admin_stats(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin)
):
    all_exp = db.query(Expense)
    return {
        "total":       all_exp.count(),
        "pending":     all_exp.filter(Expense.status == "pending").count(),
        "approved":    all_exp.filter(Expense.status == "approved").count(),
        "rejected":    all_exp.filter(Expense.status == "rejected").count(),
        "total_users": db.query(User).filter(User.is_active == True).count(),
        "need_my_approval": 0
    }


@router.get("/{expense_id}")
def get_expense(
    expense_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    expense = db.query(Expense).filter(Expense.id == expense_id).first()
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")
    sub_ids = get_all_subordinates(current_user.id, db)
    allowed = (
        expense.employee_id == current_user.id or
        expense.current_approver_id == current_user.id or
        expense.employee_id in sub_ids or
        current_user.is_admin
    )
    if not allowed:
        raise HTTPException(status_code=403, detail="Access denied")
    return serialize_expense(expense, True)


@router.post("/{expense_id}/action")
def take_action(
    expense_id: int,
    payload: ApprovalAction,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    expense = db.query(Expense).filter(Expense.id == expense_id).first()
    if not expense:
        raise HTTPException(status_code=404, detail="Not found")
    if expense.status != "pending":
        raise HTTPException(status_code=400, detail=f"Already {expense.status}")
    # Admin, Founder, CEO can approve ANY pending request
    # Others can only approve if they are the assigned approver
    is_override_approver = current_user.role in ("admin", "founder", "ceo")
    if not is_override_approver and expense.current_approver_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not the current approver")

    employee = db.query(User).filter(User.id == expense.employee_id).first()

    if payload.action == "approve":
        can = (
            current_user.role in ("founder",) or
            current_user.approval_limit >= expense.amount
        )
        if not can:
            next_approver = find_approver(current_user, expense.amount, db)
            if not next_approver:
                raise HTTPException(status_code=400, detail="No higher approver found")
            expense.current_approver_id = next_approver.id
            db.add(ApprovalHistory(
                expense_id=expense.id, approver_id=current_user.id,
                action="escalated",
                remarks=f"Escalated to {next_approver.name}"
            ))
            db.commit()
            send_async(email_new_request,
                next_approver.email, next_approver.name,
                employee.name, expense.title, expense.amount,
                expense.id, expense.category or "",
                expense.description or "", expense.attachment_url or "",
                expense.attachment_name or ""
            )
            send_async(email_status_update,
                employee.email, employee.name,
                expense.title, expense.amount,
                "escalated", f"Escalated to {next_approver.name}",
                expense.id, next_approver.name,
                expense.category or "", expense.description or "",
                expense.attachment_url or "", expense.attachment_name or ""
            )
        else:
            # Store original approver before clearing
            original_approver_id = expense.current_approver_id
            expense.status              = "approved"
            expense.approved_by_id      = current_user.id
            expense.current_approver_id = None
            db.add(ApprovalHistory(
                expense_id=expense.id, approver_id=current_user.id,
                action="approved",
                remarks=payload.remarks or f"Approved by {current_user.name}"
            ))
            db.commit()

            approval_note = payload.remarks or f"Approved by {current_user.name}"

            # Email employee — their request was approved
            send_async(email_status_update,
                employee.email, employee.name,
                expense.title, expense.amount,
                "approved", approval_note,
                expense.id, current_user.name,
                expense.category or "", expense.description or "",
                expense.attachment_url or "", expense.attachment_name or ""
            )

            # If approved by someone OTHER than the assigned approver
            # notify the original assigned approver so they know
            if original_approver_id and original_approver_id != current_user.id:
                original_approver = db.query(User).filter(
                    User.id == original_approver_id
                ).first()
                if original_approver:
                    send_async(send_email,
                        original_approver.email,
                        f"[ExpenseFlow] FYI — #{expense.id} Approved by {current_user.name}",
                        f"""
                        <div style="font-family:Inter,Arial,sans-serif;max-width:620px;margin:auto;background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.10)">
                          <div style="background:#1e3a8a;padding:28px 32px">
                            <div style="color:#fff;font-size:20px;font-weight:700">ExpenseFlow</div>
                            <div style="color:#93c5fd;font-size:12px;margin-top:4px">Hierarchical Expense Approval System</div>
                          </div>
                          <div style="padding:28px 32px">
                            <p style="color:#334155;font-size:15px;margin:0 0 6px">Hi <strong>{original_approver.name}</strong>,</p>
                            <p style="color:#64748b;font-size:14px;margin:0 0 20px">
                              This is to inform you that an expense request assigned to you has been <strong>approved by {current_user.name} ({current_user.role})</strong>. No action needed from your side.
                            </p>
                            <table style="width:100%;border-collapse:collapse;background:#f8fafc;border-radius:10px;overflow:hidden;border:1px solid #e2e8f0">
                              <tr>
                                <td style="padding:10px 12px;color:#64748b;font-size:13px;width:38%;border-bottom:1px solid #f1f5f9">🔢 Request ID</td>
                                <td style="padding:10px 12px;color:#0f172a;font-size:13px;font-weight:700;border-bottom:1px solid #f1f5f9">#{expense.id}</td>
                              </tr>
                              <tr>
                                <td style="padding:10px 12px;color:#64748b;font-size:13px;border-bottom:1px solid #f1f5f9">👤 Requested By</td>
                                <td style="padding:10px 12px;color:#0f172a;font-size:13px;font-weight:600;border-bottom:1px solid #f1f5f9">{employee.name}</td>
                              </tr>
                              <tr>
                                <td style="padding:10px 12px;color:#64748b;font-size:13px;border-bottom:1px solid #f1f5f9">📌 Title</td>
                                <td style="padding:10px 12px;color:#0f172a;font-size:13px;font-weight:600;border-bottom:1px solid #f1f5f9">{expense.title}</td>
                              </tr>
                              <tr>
                                <td style="padding:10px 12px;color:#64748b;font-size:13px;border-bottom:1px solid #f1f5f9">💰 Amount</td>
                                <td style="padding:10px 12px;color:#0f172a;font-size:22px;font-weight:800;border-bottom:1px solid #f1f5f9">₹{expense.amount:,.0f}</td>
                              </tr>
                              <tr>
                                <td style="padding:10px 12px;color:#64748b;font-size:13px">✅ Approved By</td>
                                <td style="padding:10px 12px;color:#16a34a;font-size:13px;font-weight:700">{current_user.name} ({current_user.role})</td>
                              </tr>
                            </table>
                            <div style="margin-top:20px;padding:14px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px">
                              <p style="color:#166534;font-size:13px;margin:0">
                                ✅ No action required from you. This request has been handled by <strong>{current_user.name}</strong>.
                              </p>
                            </div>
                          </div>
                          <div style="background:#f1f5f9;padding:16px 32px;text-align:center;border-top:1px solid #e2e8f0">
                            <a href="http://localhost:3000/login" style="display:inline-block;background:#2563eb;color:#fff;font-size:14px;font-weight:700;padding:10px 28px;border-radius:8px;text-decoration:none;margin-bottom:10px">🔐 Open ExpenseFlow</a>
                            <p style="color:#94a3b8;font-size:12px;margin:8px 0 0">ExpenseFlow · Automated Notification</p>
                          </div>
                        </div>
                        """
                    )

    elif payload.action == "reject":
        if not payload.remarks:
            raise HTTPException(status_code=400, detail="Rejection reason required")
        expense.status              = "rejected"
        expense.rejection_reason    = payload.remarks
        expense.current_approver_id = None
        db.add(ApprovalHistory(
            expense_id=expense.id, approver_id=current_user.id,
            action="rejected", remarks=payload.remarks
        ))
        db.commit()
        send_async(email_status_update,
            employee.email, employee.name,
            expense.title, expense.amount,
            "rejected", payload.remarks, expense.id,
            current_user.name, expense.category or "",
            expense.description or "", expense.attachment_url or "",
            expense.attachment_name or ""
        )

    db.refresh(expense)
    return serialize_expense(expense, True)


@router.patch("/{expense_id}")
def edit_expense(
    expense_id: int,
    payload: ExpenseCreateWithAttachment,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Edit a pending expense — only the submitter can edit their own request."""
    expense = db.query(Expense).filter(Expense.id == expense_id).first()
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")
    if expense.employee_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only edit your own requests")
    if expense.status != "pending":
        raise HTTPException(status_code=400, detail="Only pending requests can be edited")

    if payload.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be greater than 0")

    # Recalculate approver based on new amount
    approver = find_approver(current_user, payload.amount, db)

    if approver is None:
        expense.status              = "approved"
        expense.current_approver_id = None
        expense.approved_by_id      = current_user.id
        note = "Auto-approved after edit"
    else:
        expense.status              = "pending"
        expense.current_approver_id = approver.id
        expense.approved_by_id      = None
        note = f"Edited — awaiting approval from {approver.name}"

    expense.title           = payload.title.strip()
    expense.description     = payload.description
    expense.amount          = payload.amount
    expense.category        = payload.category
    expense.attachment_url  = payload.attachment_url
    expense.attachment_name = payload.attachment_name

    db.add(ApprovalHistory(
        expense_id  = expense.id,
        approver_id = current_user.id,
        action      = "submitted",
        remarks     = note
    ))
    db.commit()
    db.refresh(expense)

    # Send email to new approver if changed
    if expense.status == "pending" and approver:
        send_async(email_new_request,
            approver.email, approver.name,
            current_user.name, expense.title,
            expense.amount, expense.id, expense.category or ""
        )

    return serialize_expense(expense)


@router.delete("/{expense_id}")
def delete_expense(
    expense_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a pending expense — only the submitter can delete."""
    expense = db.query(Expense).filter(Expense.id == expense_id).first()
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")
    if expense.employee_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only delete your own requests")
    if expense.status != "pending":
        raise HTTPException(status_code=400, detail="Only pending requests can be deleted")

    db.query(ApprovalHistory).filter(ApprovalHistory.expense_id == expense_id).delete()
    db.delete(expense)
    db.commit()
    return {"message": "Expense deleted successfully"}


@router.post("/{expense_id}/revoke")
def revoke_expense(
    expense_id: int,
    payload: RevokePayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Revoke an approved expense — sends it back to pending.
    Works for both auto-approved and manually approved expenses.
    Admin/Founder can revoke ANY approved expense.
    The person who approved it can also revoke their own approval.
    """
    expense = db.query(Expense).filter(Expense.id == expense_id).first()
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")
    if expense.status != "approved":
        raise HTTPException(status_code=400, detail="Only approved expenses can be revoked")

    # Who can revoke:
    # 1. Admin or Founder — can revoke ANY approved expense
    # 2. The person who manually approved it
    # 3. The employee themselves (for their own auto-approved expense)
    is_admin_or_founder   = current_user.role in ("admin", "founder")
    is_manual_approver    = expense.approved_by_id == current_user.id
    is_own_auto_approval  = (
        expense.employee_id == current_user.id and
        expense.approved_by_id == current_user.id
    )

    can_revoke = is_admin_or_founder or is_manual_approver or is_own_auto_approval

    if not can_revoke:
        raise HTTPException(
            status_code=403,
            detail="Only admin, founder, or the approver can revoke this expense"
        )

    # Determine who should review it after revoke
    # For auto-approved — find the manager who should approve
    # For manually approved — send back to the same approver
    employee_user = db.query(User).filter(User.id == expense.employee_id).first()

    if expense.approved_by_id == expense.employee_id:
        # Was auto-approved — find correct approver in chain
        approver = find_approver(employee_user, expense.amount, db)
        new_approver_id = approver.id if approver else None
        revoke_note = f"Auto-approval revoked by {current_user.name} — sent to approver for review"
    else:
        # Was manually approved — send back to same approver
        new_approver_id = expense.approved_by_id
        revoke_note = f"Approval revoked by {current_user.name} — returned to pending"

    expense.status              = "pending"
    expense.approved_by_id      = None
    expense.current_approver_id = new_approver_id
    expense.rejection_reason    = None

    db.add(ApprovalHistory(
        expense_id  = expense.id,
        approver_id = current_user.id,
        action      = "revoked",
        remarks     = payload.remarks or revoke_note
    ))
    db.commit()
    db.refresh(expense)

    # Notify employee
    if employee_user:
        new_approver = db.query(User).filter(User.id == new_approver_id).first() if new_approver_id else None
        approver_note = f"Now assigned to {new_approver.name} for approval." if new_approver else ""
        send_async(email_status_update,
            employee_user.email, employee_user.name,
            expense.title, expense.amount,
            "escalated",
            f"{revoke_note}. {approver_note}",
            expense.id
        )

    return serialize_expense(expense, True)
