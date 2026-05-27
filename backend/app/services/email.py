import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from ..core.config import settings


def send_email(to: str, subject: str, html: str):
    if not settings.MAIL_USERNAME or not settings.MAIL_PASSWORD:
        print(f"📧 Email not configured — skipping: {subject} → {to}")
        return
    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"]    = f"{settings.MAIL_FROM_NAME} <{settings.MAIL_FROM}>"
        msg["To"]      = to
        msg.attach(MIMEText(html, "html"))
        with smtplib.SMTP(settings.MAIL_SERVER, settings.MAIL_PORT) as server:
            server.starttls()
            server.login(settings.MAIL_USERNAME, settings.MAIL_PASSWORD)
            server.sendmail(settings.MAIL_FROM, to, msg.as_string())
        print(f"✅ Email sent: {subject} → {to}")
    except Exception as e:
        print(f"❌ Email failed: {e}")


FRONTEND_URL = "http://localhost:3000"

def _base_template(content: str) -> str:
    return f"""
    <div style="font-family:Inter,Arial,sans-serif;max-width:620px;margin:auto;background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.10)">
      <div style="background:#1e3a8a;padding:28px 32px;display:flex;align-items:center;gap:12px">
        <div style="background:#2563eb;width:40px;height:40px;border-radius:10px;display:flex;align-items:center;justify-content:center">
          <span style="color:#fff;font-size:20px;font-weight:800">E</span>
        </div>
        <div>
          <div style="color:#fff;font-size:20px;font-weight:700;margin:0">ExpenseFlow</div>
          <div style="color:#93c5fd;font-size:12px;margin:2px 0 0">Hierarchical Expense Approval System</div>
        </div>
      </div>
      {content}
      <div style="background:#f1f5f9;padding:20px 32px;text-align:center;border-top:1px solid #e2e8f0">
        <a href="http://localhost:3000/login"
           style="display:inline-block;background:#2563eb;color:#ffffff;font-size:14px;font-weight:700;padding:12px 32px;border-radius:8px;text-decoration:none;margin-bottom:12px">
          🔐 Open ExpenseFlow
        </a>
        <p style="color:#94a3b8;font-size:12px;margin:8px 0 0">ExpenseFlow · Automated Notification · Do not reply to this email</p>
      </div>
    </div>
    """


def _expense_detail_table(expense_id: int, employee_name: str, approver_name: str,
                           title: str, amount: float, category: str,
                           description: str, attachment_url: str,
                           attachment_name: str) -> str:
    """Reusable expense detail block used in all emails."""

    attachment_row = ""
    if attachment_url:
        full_url = f"http://127.0.0.1:8000{attachment_url}"
        attachment_row = f"""
        <tr>
          <td style="padding:10px 12px;color:#64748b;font-size:13px;width:38%;vertical-align:top;border-bottom:1px solid #f1f5f9">📎 Attachment</td>
          <td style="padding:10px 12px;font-size:13px;border-bottom:1px solid #f1f5f9">
            <a href="{full_url}" target="_blank"
               style="color:#2563eb;font-weight:600;text-decoration:none;background:#eff6ff;border:1px solid #bfdbfe;padding:4px 10px;border-radius:6px;display:inline-block">
               🔗 {attachment_name or 'View Bill / Receipt'}
            </a>
          </td>
        </tr>"""

    desc_row = ""
    if description:
        desc_row = f"""
        <tr>
          <td style="padding:10px 12px;color:#64748b;font-size:13px;vertical-align:top;border-bottom:1px solid #f1f5f9">📝 Description</td>
          <td style="padding:10px 12px;color:#334155;font-size:13px;border-bottom:1px solid #f1f5f9">{description}</td>
        </tr>"""

    cat_row = ""
    if category:
        cat_row = f"""
        <tr>
          <td style="padding:10px 12px;color:#64748b;font-size:13px;border-bottom:1px solid #f1f5f9">🏷️ Category</td>
          <td style="padding:10px 12px;color:#334155;font-size:13px;border-bottom:1px solid #f1f5f9">{category}</td>
        </tr>"""

    return f"""
    <table style="width:100%;border-collapse:collapse;background:#f8fafc;border-radius:10px;overflow:hidden;border:1px solid #e2e8f0">
      <tr>
        <td style="padding:10px 12px;color:#64748b;font-size:13px;width:38%;border-bottom:1px solid #f1f5f9">🔢 Request ID</td>
        <td style="padding:10px 12px;color:#0f172a;font-size:13px;font-weight:700;border-bottom:1px solid #f1f5f9">#{expense_id}</td>
      </tr>
      <tr>
        <td style="padding:10px 12px;color:#64748b;font-size:13px;border-bottom:1px solid #f1f5f9">👤 Requested By</td>
        <td style="padding:10px 12px;color:#0f172a;font-size:13px;font-weight:600;border-bottom:1px solid #f1f5f9">{employee_name}</td>
      </tr>
      <tr>
        <td style="padding:10px 12px;color:#64748b;font-size:13px;border-bottom:1px solid #f1f5f9">📨 Requested To</td>
        <td style="padding:10px 12px;color:#0f172a;font-size:13px;font-weight:600;border-bottom:1px solid #f1f5f9">{approver_name}</td>
      </tr>
      <tr>
        <td style="padding:10px 12px;color:#64748b;font-size:13px;border-bottom:1px solid #f1f5f9">📌 Title / Purpose</td>
        <td style="padding:10px 12px;color:#0f172a;font-size:13px;font-weight:600;border-bottom:1px solid #f1f5f9">{title}</td>
      </tr>
      <tr>
        <td style="padding:10px 12px;color:#64748b;font-size:13px;border-bottom:1px solid #f1f5f9">💰 Amount</td>
        <td style="padding:10px 12px;color:#0f172a;font-size:22px;font-weight:800;border-bottom:1px solid #f1f5f9">₹{amount:,.0f}</td>
      </tr>
      {cat_row}
      {desc_row}
      {attachment_row}
    </table>
    """


def email_new_request(approver_email: str, approver_name: str,
                      employee_name: str, title: str, amount: float,
                      expense_id: int, category: str = "",
                      description: str = "", attachment_url: str = "",
                      attachment_name: str = ""):
    """Notify approver about new pending request."""
    subject = f"[ExpenseFlow] Approval Required — #{expense_id} · ₹{amount:,.0f} · {title}"

    detail = _expense_detail_table(
        expense_id, employee_name, approver_name,
        title, amount, category, description,
        attachment_url, attachment_name
    )

    content = f"""
    <div style="padding:28px 32px">
      <p style="color:#334155;font-size:15px;margin:0 0 6px">Hi <strong>{approver_name}</strong>,</p>
      <p style="color:#64748b;font-size:14px;margin:0 0 22px">
        A new expense request has been submitted and requires <strong>your approval</strong>.
      </p>
      {detail}
      <div style="margin-top:22px;padding:14px 16px;background:#fffbeb;border:1px solid #fde68a;border-radius:10px">
        <p style="color:#92400e;font-size:13px;margin:0">
          ⏳ Please login to <strong>ExpenseFlow</strong> to <strong>Approve</strong> or <strong>Reject</strong> this request.
        </p>
      </div>
    </div>
    """
    send_email(approver_email, subject, _base_template(content))


def email_submitted_confirmation(employee_email: str, employee_name: str,
                                  title: str, amount: float,
                                  approver_name: str = "", expense_id: int = 0,
                                  category: str = "", description: str = "",
                                  attachment_url: str = "", attachment_name: str = ""):
    """Confirm to employee that their request was submitted."""
    subject = f"[ExpenseFlow] Request Submitted — #{expense_id} · ₹{amount:,.0f} · {title}"

    detail = _expense_detail_table(
        expense_id, employee_name, approver_name or "—",
        title, amount, category, description,
        attachment_url, attachment_name
    )

    content = f"""
    <div style="padding:28px 32px">
      <p style="color:#334155;font-size:15px;margin:0 0 6px">Hi <strong>{employee_name}</strong>,</p>
      <p style="color:#64748b;font-size:14px;margin:0 0 22px">
        Your expense request has been <strong>submitted successfully</strong>. Here are the details:
      </p>
      {detail}
      <div style="margin-top:22px;padding:14px 16px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px">
        <p style="color:#1e40af;font-size:13px;margin:0">
          📬 You will receive another email once your request is approved or rejected by <strong>{approver_name or 'your manager'}</strong>.
        </p>
      </div>
    </div>
    """
    send_email(employee_email, subject, _base_template(content))


def email_status_update(employee_email: str, employee_name: str,
                        title: str, amount: float, status: str,
                        remarks: str = "", expense_id: int = 0,
                        approver_name: str = "", category: str = "",
                        description: str = "", attachment_url: str = "",
                        attachment_name: str = ""):
    """Notify employee about status change."""
    is_approved  = status == "approved"
    is_rejected  = status == "rejected"
    is_escalated = status == "escalated"

    color  = "#16a34a" if is_approved else "#dc2626" if is_rejected else "#d97706"
    bg     = "#f0fdf4" if is_approved else "#fef2f2" if is_rejected else "#fffbeb"
    border = "#bbf7d0" if is_approved else "#fecaca" if is_rejected else "#fde68a"
    icon   = "✅" if is_approved else "❌" if is_rejected else "⏳"
    label  = "Approved" if is_approved else "Rejected" if is_rejected else "Escalated"
    subject = f"[ExpenseFlow] Request {label} — #{expense_id} · ₹{amount:,.0f} · {title}"

    detail = _expense_detail_table(
        expense_id, employee_name, approver_name or "—",
        title, amount, category, description,
        attachment_url, attachment_name
    )

    remarks_block = ""
    if remarks:
        remarks_label = "Rejection Reason" if is_rejected else "Note"
        remarks_bg    = "#fef2f2" if is_rejected else "#fffbeb"
        remarks_border = "#fecaca" if is_rejected else "#fde68a"
        remarks_color  = "#7f1d1d" if is_rejected else "#78350f"
        remarks_block = f"""
        <div style="margin-top:16px;padding:14px 16px;background:{remarks_bg};border:1px solid {remarks_border};border-radius:10px">
          <p style="color:{remarks_color};font-size:13px;margin:0">
            <strong>{remarks_label}:</strong> {remarks}
          </p>
        </div>"""

    content = f"""
    <div style="padding:28px 32px">
      <p style="color:#334155;font-size:15px;margin:0 0 6px">Hi <strong>{employee_name}</strong>,</p>
      <p style="color:#64748b;font-size:14px;margin:0 0 22px">
        Your expense request status has been updated.
      </p>

      <div style="background:{bg};border:1px solid {border};border-radius:12px;padding:20px;text-align:center;margin-bottom:22px">
        <div style="font-size:40px;margin-bottom:8px">{icon}</div>
        <div style="color:{color};font-size:22px;font-weight:800">{label}</div>
        <div style="color:#64748b;font-size:13px;margin-top:4px">Request #{expense_id}</div>
      </div>

      {detail}
      {remarks_block}

      <div style="margin-top:22px;padding:14px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px">
        <p style="color:#64748b;font-size:13px;margin:0;text-align:center">
          Login to <strong>ExpenseFlow</strong> to view the full details and approval history.
        </p>
      </div>
    </div>
    """
    send_email(employee_email, subject, _base_template(content))
