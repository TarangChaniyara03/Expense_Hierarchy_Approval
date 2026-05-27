from sqlalchemy.orm import Session
from ..models.user import User

# Only FOUNDER is truly unlimited
UNLIMITED_ROLES = ("founder",)

def find_approver(employee, amount: float, db: Session):
    def can_approve(user, amt):
        if user.role in UNLIMITED_ROLES:
            return True
        # Everyone else including CEO needs approval_limit >= amount
        return user.approval_limit >= amt

    if can_approve(employee, amount):
        return None  # auto-approve

    current = employee
    visited = set()
    while current.manager_id and current.id not in visited:
        visited.add(current.id)
        manager = db.query(User).filter(
            User.id == current.manager_id,
            User.is_active == True
        ).first()
        if not manager:
            break
        if can_approve(manager, amount):
            return manager
        current = manager
    return None

def get_full_chain(user, db: Session):
    chain = []
    current = user
    visited = set()
    while current and current.id not in visited:
        visited.add(current.id)
        chain.append({
            "id":             current.id,
            "name":           current.name,
            "role":           current.role,
            "approval_limit": current.approval_limit,
            "manager_id":     current.manager_id,
        })
        if not current.manager_id:
            break
        current = db.query(User).filter(User.id == current.manager_id).first()
    return chain

def get_all_subordinates(manager_id: int, db: Session):
    result = []
    direct = db.query(User).filter(
        User.manager_id == manager_id,
        User.is_active == True
    ).all()
    for u in direct:
        result.append(u.id)
        result.extend(get_all_subordinates(u.id, db))
    return result
