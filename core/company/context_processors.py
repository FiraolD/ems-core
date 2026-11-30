from django.apps import apps
from django.urls import reverse

from .models import Company
from .navigation import build_nav


def company(request):
    """Make ``company`` available to every template."""
    return {"company": Company.get()}


def _pending(model_label: str) -> int:
    model = apps.get_model(model_label)
    return model.objects.filter(status="pending").count()


def navigation(request):
    """The module links this person may use, with a badge for requests waiting on them."""
    user = getattr(request, "user", None)
    if user is None or not user.is_authenticated:
        return {"nav_items": [], "pending_leave": 0, "pending_overtime": 0}
    has = user.has_perm
    employee = getattr(user, "employee", None) if hasattr(user, "employee") else None
    entries = [("Workspace", reverse("home"))]
    pending_leave = pending_overtime = 0
    if apps.is_installed("modules.payroll"):
        if has("payroll.view_payrollrun"):
            entries.append(("Payroll", reverse("payroll:index")))
        if employee:
            entries.append(("My payslips", reverse("payroll:my_payslips")))
    if apps.is_installed("modules.leave"):
        if employee or has("leave.add_leaverequest"):
            entries.append(("Leave", reverse("leave:mine")))
        if has("leave.approve_leaverequest"):
            pending_leave = _pending("leave.LeaveRequest")
            entries.append(("Leave approvals", reverse("leave:approvals"), pending_leave))
    if apps.is_installed("modules.overtime"):
        if employee or has("overtime.add_overtimeentry"):
            entries.append(("Overtime", reverse("overtime:mine")))
        if has("overtime.approve_overtimeentry"):
            pending_overtime = _pending("overtime.OvertimeEntry")
            entries.append(("Overtime approvals", reverse("overtime:approvals"), pending_overtime))
    if apps.is_installed("modules.attendance"):
        if has("attendance.view_attendancerecord"):
            entries.append(("Attendance", reverse("attendance:report")))
    if user.is_staff:
        entries.append(("Administration", reverse("admin:index")))
    return {"nav_items": build_nav(entries, request.path),
            "pending_leave": pending_leave, "pending_overtime": pending_overtime}
