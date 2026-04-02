from fastapi import APIRouter, Depends, HTTPException, Query, Body
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, desc
from datetime import datetime, timezone, timedelta
from typing import Optional, List
from pydantic import BaseModel
import io
from pathlib import Path

from app.core.config import settings
from app.core.database import get_db
from app.core.auth import (
    verify_password, hash_password, create_access_token,
    get_current_user, get_admin_user
)
from app.models.user import User
from app.models.employee import Employee
from app.models.attendance import AttendanceRecord
from app.models.schedule import Schedule
from app.models.alert import Alert
from app.services.sync import sync_attendance
from app.services.crosschex import get_token

router = APIRouter()

ENV_PATH = Path(__file__).resolve().parents[3] / '.env'

def _read_env_file() -> dict:
    config = {}
    if not ENV_PATH.exists():
        return config
    for line in ENV_PATH.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith('#') or '=' not in line:
            continue
        key, value = line.split('=', 1)
        config[key.strip()] = value.strip()
    return config


def _write_env_file(changes: dict):
    lines = []
    current = _read_env_file()

    # update data in current env dict
    for key, value in changes.items():
        current[key] = value

    for key, value in current.items():
        lines.append(f"{key}={value}")

    ENV_PATH.write_text('\n'.join(lines) + '\n')


class ConfigItem(BaseModel):
    key: str
    value: str


# ─── AUTH ───────────────────────────────────────────────────────────────
@router.post("/auth/login")
async def login(form: OAuth2PasswordRequestForm = Depends(), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.username == form.username, User.active == True))
    user = result.scalar_one_or_none()
    if not user or not verify_password(form.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Credenciales incorrectas")
    token = create_access_token({"sub": user.username})
    return {"access_token": token, "token_type": "bearer", "is_admin": user.is_admin, "full_name": user.full_name}


@router.get("/auth/me")
async def me(current_user: User = Depends(get_current_user)):
    return {"username": current_user.username, "full_name": current_user.full_name, "is_admin": current_user.is_admin}


@router.get("/config")
async def get_config(_=Depends(get_admin_user)):
    """Retorna valores de configuración útiles para la UI."""
    config = _read_env_file()
    keys = [
        "DATABASE_URL",
        "SECRET_KEY",
        "FRONTEND_URL",
        "CROSSCHEX_API_URL",
        "CROSSCHEX_API_KEY",
        "CROSSCHEX_API_SECRET",
        "SYNC_INTERVAL_MINUTES",
        "LATE_TOLERANCE_MINUTES",
    ]
    return {k: config.get(k, getattr(settings, k, None)) for k in keys}


@router.put("/config")
async def update_config(item: ConfigItem, _=Depends(get_admin_user)):
    """Actualiza el archivo .env del sistema y settings en memoria."""
    if item.key not in [
        "DATABASE_URL",
        "SECRET_KEY",
        "FRONTEND_URL",
        "CROSSCHEX_API_URL",
        "CROSSCHEX_API_KEY",
        "CROSSCHEX_API_SECRET",
        "SYNC_INTERVAL_MINUTES",
        "LATE_TOLERANCE_MINUTES",
    ]:
        raise HTTPException(400, "Clave de configuración no permitida")

    # Actualiza en .env
    _write_env_file({item.key: item.value})

    # Aplica al settings en memoria si existe el atributo
    if hasattr(settings, item.key):
        try:
            typed_value = item.value
            if item.key in ["SYNC_INTERVAL_MINUTES", "LATE_TOLERANCE_MINUTES", "ACCESS_TOKEN_EXPIRE_MINUTES"]:
                typed_value = int(item.value)
            setattr(settings, item.key, typed_value)
        except ValueError:
            raise HTTPException(400, "Valor de configuración inválido")

    return {"ok": True, "key": item.key, "value": item.value}


# ─── EMPLOYEES ──────────────────────────────────────────────────────────
class EmployeeCreate(BaseModel):
    workno: str
    first_name: str
    last_name: str
    department: str = "General"
    position: str = ""
    email: str = ""
    phone: str = ""

class EmployeeUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    department: Optional[str] = None
    position: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    active: Optional[bool] = None


@router.get("/employees/departments")
async def list_departments(db: AsyncSession = Depends(get_db), _=Depends(get_current_user)):
    result = await db.execute(
        select(Employee.department).where(Employee.active == True).distinct().order_by(Employee.department)
    )
    return [r[0] for r in result.all() if r[0]]


@router.get("/employees")
async def list_employees(
    search: Optional[str] = None,
    active: Optional[bool] = True,
    department: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    _=Depends(get_current_user)
):
    q = select(Employee)
    if active is not None:
        q = q.where(Employee.active == active)
    if department:
        q = q.where(Employee.department == department)
    if search:
        q = q.where(
            (Employee.first_name.ilike(f"%{search}%")) |
            (Employee.last_name.ilike(f"%{search}%")) |
            (Employee.workno.ilike(f"%{search}%")) |
            (Employee.department.ilike(f"%{search}%"))
        )
    q = q.order_by(Employee.last_name, Employee.first_name)
    result = await db.execute(q)
    employees = result.scalars().all()
    return [_emp_dict(e) for e in employees]


def _emp_dict(e: Employee):
    return {
        "id": e.id, "workno": e.workno,
        "first_name": e.first_name, "last_name": e.last_name,
        "full_name": f"{e.first_name} {e.last_name}".strip(),
        "department": e.department, "position": e.position,
        "email": e.email, "phone": e.phone, "active": e.active,
        "photo": e.photo,
    }


@router.post("/employees")
async def create_employee(data: EmployeeCreate, db: AsyncSession = Depends(get_db), _=Depends(get_admin_user)):
    existing = await db.execute(select(Employee).where(Employee.workno == data.workno))
    if existing.scalar_one_or_none():
        raise HTTPException(400, "Ya existe un empleado con ese número de trabajo")
    emp = Employee(**data.model_dump())
    db.add(emp)
    await db.commit()
    await db.refresh(emp)
    return _emp_dict(emp)


@router.put("/employees/{emp_id}")
async def update_employee(emp_id: int, data: EmployeeUpdate, db: AsyncSession = Depends(get_db), _=Depends(get_admin_user)):
    result = await db.execute(select(Employee).where(Employee.id == emp_id))
    emp = result.scalar_one_or_none()
    if not emp:
        raise HTTPException(404, "Empleado no encontrado")
    for k, v in data.model_dump(exclude_none=True).items():
        setattr(emp, k, v)
    await db.commit()
    await db.refresh(emp)
    return _emp_dict(emp)


class PhotoUpdate(BaseModel):
    photo: str  # base64 data URL


@router.put("/employees/{emp_id}/photo")
async def update_employee_photo(emp_id: int, data: PhotoUpdate, db: AsyncSession = Depends(get_db), _=Depends(get_admin_user)):
    result = await db.execute(select(Employee).where(Employee.id == emp_id))
    emp = result.scalar_one_or_none()
    if not emp:
        raise HTTPException(404, "Empleado no encontrado")
    emp.photo = data.photo
    await db.commit()
    return {"ok": True}


@router.delete("/employees/{emp_id}")
async def delete_employee(emp_id: int, db: AsyncSession = Depends(get_db), _=Depends(get_admin_user)):
    result = await db.execute(select(Employee).where(Employee.id == emp_id))
    emp = result.scalar_one_or_none()
    if not emp:
        raise HTTPException(404, "Empleado no encontrado")
    emp.active = False
    await db.commit()
    return {"ok": True}


# ─── ATTENDANCE ─────────────────────────────────────────────────────────
@router.get("/attendance")
async def list_attendance(
    employee_id: Optional[int] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    page: int = 1,
    per_page: int = 50,
    db: AsyncSession = Depends(get_db),
    _=Depends(get_current_user)
):
    q = select(AttendanceRecord, Employee).join(Employee, AttendanceRecord.employee_id == Employee.id)
    if employee_id:
        q = q.where(AttendanceRecord.employee_id == employee_id)
    if date_from:
        dt = datetime.fromisoformat(date_from).replace(tzinfo=timezone.utc)
        q = q.where(AttendanceRecord.checktime >= dt)
    if date_to:
        dt = datetime.fromisoformat(date_to).replace(tzinfo=timezone.utc)
        q = q.where(AttendanceRecord.checktime <= dt)

    total_q = select(func.count()).select_from(q.subquery())
    total = (await db.execute(total_q)).scalar()

    q = q.order_by(desc(AttendanceRecord.checktime)).offset((page - 1) * per_page).limit(per_page)
    rows = (await db.execute(q)).all()

    return {
        "total": total,
        "page": page,
        "per_page": per_page,
        "items": [
            {
                "id": ar.id,
                "employee_id": ar.employee_id,
                "employee_name": f"{emp.first_name} {emp.last_name}".strip(),
                "employee_workno": emp.workno,
                "department": emp.department,
                "checktime": ar.checktime.isoformat(),
                "checktype": ar.checktype,
                "checktype_label": ar.checktype_label,
                "is_entry": ar.is_entry,
                "device_name": ar.device_name,
            }
            for ar, emp in rows
        ]
    }


@router.get("/attendance/daily-summary")
async def daily_summary(
    date: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    _=Depends(get_current_user)
):
    """Resumen del día: quién entró, quién salió, tardanzas."""
    if date:
        target = datetime.fromisoformat(date).replace(tzinfo=timezone.utc)
    else:
        target = datetime.now(timezone.utc)

    day_start = target.replace(hour=0, minute=0, second=0, microsecond=0)
    day_end = day_start + timedelta(days=1)

    rows = await db.execute(
        select(AttendanceRecord, Employee)
        .join(Employee)
        .where(AttendanceRecord.checktime >= day_start, AttendanceRecord.checktime < day_end)
        .order_by(Employee.last_name, AttendanceRecord.checktime)
    )
    records = rows.all()

    # Agrupar por empleado
    summary: dict = {}
    for ar, emp in records:
        eid = emp.id
        if eid not in summary:
            summary[eid] = {
                "employee_id": eid,
                "employee_name": f"{emp.first_name} {emp.last_name}".strip(),
                "department": emp.department,
                "workno": emp.workno,
                "entries": [],
                "exits": [],
            }
        if ar.is_entry:
            summary[eid]["entries"].append(ar.checktime.isoformat())
        else:
            summary[eid]["exits"].append(ar.checktime.isoformat())

    for v in summary.values():
        v["first_entry"] = v["entries"][0] if v["entries"] else None
        v["last_exit"] = v["exits"][-1] if v["exits"] else None
        v["status"] = "present" if v["entries"] else "absent"

    return {"date": day_start.date().isoformat(), "employees": list(summary.values())}


# ─── SCHEDULES ──────────────────────────────────────────────────────────
class ScheduleCreate(BaseModel):
    employee_id: int
    name: str = "Horario Principal"
    monday: bool = True
    tuesday: bool = True
    wednesday: bool = True
    thursday: bool = True
    friday: bool = True
    saturday: bool = False
    sunday: bool = False
    entry_time: str  # "HH:MM"
    exit_time: str   # "HH:MM"
    tolerance_minutes: int = 10
    break_start: Optional[str] = None
    break_end: Optional[str] = None
    lunch_start: Optional[str] = None
    lunch_end: Optional[str] = None


class ScheduleBulkCreate(BaseModel):
    name: str = "Horario Principal"
    monday: bool = True
    tuesday: bool = True
    wednesday: bool = True
    thursday: bool = True
    friday: bool = True
    saturday: bool = False
    sunday: bool = False
    entry_time: str
    exit_time: str
    tolerance_minutes: int = 10
    break_start: Optional[str] = None
    break_end: Optional[str] = None
    lunch_start: Optional[str] = None
    lunch_end: Optional[str] = None


@router.get("/schedules")
async def list_schedules(employee_id: Optional[int] = None, db: AsyncSession = Depends(get_db), _=Depends(get_current_user)):
    q = select(Schedule, Employee).join(Employee)
    if employee_id:
        q = q.where(Schedule.employee_id == employee_id)
    rows = (await db.execute(q)).all()
    return [_sched_dict(s, e) for s, e in rows]


def _sched_dict(s: Schedule, e: Employee):
    def fmt(t): return t.strftime("%H:%M") if t else None
    return {
        "id": s.id, "employee_id": s.employee_id,
        "employee_name": f"{e.first_name} {e.last_name}".strip(),
        "name": s.name,
        "days": {
            "monday": s.monday, "tuesday": s.tuesday, "wednesday": s.wednesday,
            "thursday": s.thursday, "friday": s.friday,
            "saturday": s.saturday, "sunday": s.sunday,
        },
        "entry_time": fmt(s.entry_time),
        "exit_time": fmt(s.exit_time),
        "tolerance_minutes": s.tolerance_minutes,
        "break_start": fmt(s.break_start),
        "break_end": fmt(s.break_end),
        "lunch_start": fmt(s.lunch_start),
        "lunch_end": fmt(s.lunch_end),
        "active": s.active,
    }


def _parse_time(t_str):
    from datetime import time
    if not t_str:
        return None
    h, m = map(int, t_str.split(":"))
    return time(h, m)


@router.post("/schedules")
async def create_schedule(data: ScheduleCreate, db: AsyncSession = Depends(get_db), _=Depends(get_admin_user)):
    s = Schedule(
        employee_id=data.employee_id,
        name=data.name,
        monday=data.monday, tuesday=data.tuesday, wednesday=data.wednesday,
        thursday=data.thursday, friday=data.friday,
        saturday=data.saturday, sunday=data.sunday,
        entry_time=_parse_time(data.entry_time),
        exit_time=_parse_time(data.exit_time),
        tolerance_minutes=data.tolerance_minutes,
        break_start=_parse_time(data.break_start),
        break_end=_parse_time(data.break_end),
        lunch_start=_parse_time(data.lunch_start),
        lunch_end=_parse_time(data.lunch_end),
    )
    db.add(s)
    await db.commit()
    await db.refresh(s)
    result = await db.execute(select(Employee).where(Employee.id == s.employee_id))
    emp = result.scalar_one()
    return _sched_dict(s, emp)


@router.post("/schedules/bulk")
async def create_schedule_bulk(data: ScheduleBulkCreate, db: AsyncSession = Depends(get_db), _=Depends(get_admin_user)):
    """Aplica un horario a todos los empleados activos."""
    employees_result = await db.execute(select(Employee).where(Employee.active == True))
    employees = employees_result.scalars().all()

    created = 0
    skipped = 0
    for emp in employees:
        existing = await db.execute(
            select(Schedule).where(Schedule.employee_id == emp.id, Schedule.name == data.name, Schedule.active == True)
        )
        if existing.scalar_one_or_none():
            skipped += 1
            continue
        s = Schedule(
            employee_id=emp.id,
            name=data.name,
            monday=data.monday, tuesday=data.tuesday, wednesday=data.wednesday,
            thursday=data.thursday, friday=data.friday,
            saturday=data.saturday, sunday=data.sunday,
            entry_time=_parse_time(data.entry_time),
            exit_time=_parse_time(data.exit_time),
            tolerance_minutes=data.tolerance_minutes,
            break_start=_parse_time(data.break_start),
            break_end=_parse_time(data.break_end),
            lunch_start=_parse_time(data.lunch_start),
            lunch_end=_parse_time(data.lunch_end),
        )
        db.add(s)
        created += 1

    await db.commit()
    return {"created": created, "skipped": skipped, "total": len(employees)}


@router.delete("/schedules/{sched_id}")
async def delete_schedule(sched_id: int, db: AsyncSession = Depends(get_db), _=Depends(get_admin_user)):
    result = await db.execute(select(Schedule).where(Schedule.id == sched_id))
    s = result.scalar_one_or_none()
    if not s:
        raise HTTPException(404, "Horario no encontrado")
    await db.delete(s)
    await db.commit()
    return {"ok": True}


# ─── ALERTS ─────────────────────────────────────────────────────────────
@router.get("/alerts")
async def list_alerts(
    resolved: Optional[bool] = False,
    alert_type: Optional[str] = None,
    employee_id: Optional[int] = None,
    db: AsyncSession = Depends(get_db),
    _=Depends(get_current_user)
):
    q = select(Alert, Employee).join(Employee)
    if resolved is not None:
        q = q.where(Alert.resolved == resolved)
    if alert_type:
        q = q.where(Alert.alert_type == alert_type)
    if employee_id:
        q = q.where(Alert.employee_id == employee_id)
    q = q.order_by(desc(Alert.created_at))
    rows = (await db.execute(q)).all()
    return [
        {
            "id": a.id, "employee_id": a.employee_id,
            "employee_name": f"{e.first_name} {e.last_name}".strip(),
            "department": e.department,
            "alert_type": a.alert_type,
            "date": a.date.isoformat(),
            "message": a.message,
            "resolved": a.resolved,
            "created_at": a.created_at.isoformat(),
        }
        for a, e in rows
    ]


@router.patch("/alerts/{alert_id}/resolve")
async def resolve_alert(alert_id: int, db: AsyncSession = Depends(get_db), _=Depends(get_current_user)):
    result = await db.execute(select(Alert).where(Alert.id == alert_id))
    a = result.scalar_one_or_none()
    if not a:
        raise HTTPException(404, "Alerta no encontrada")
    a.resolved = True
    await db.commit()
    return {"ok": True}


# ─── SYNC ───────────────────────────────────────────────────────────────
@router.post("/sync")
async def trigger_sync(days_back: int = 1, db: AsyncSession = Depends(get_db), _=Depends(get_current_user)):
    result = await sync_attendance(db, days_back=days_back)
    return result


@router.get("/sync/status")
async def sync_status():
    """Verifica conectividad con CrossChex Cloud."""
    token = await get_token()
    return {
        "connected": token is not None,
        "api_url": "https://api.us.crosschexcloud.com/",
    }


# ─── DASHBOARD ──────────────────────────────────────────────────────────
@router.get("/dashboard/stats")
async def dashboard_stats(db: AsyncSession = Depends(get_db), _=Depends(get_current_user)):
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    today_end = today_start + timedelta(days=1)

    total_employees = (await db.execute(select(func.count(Employee.id)).where(Employee.active == True))).scalar()
    present_today = (await db.execute(
        select(func.count(func.distinct(AttendanceRecord.employee_id)))
        .where(AttendanceRecord.checktime >= today_start, AttendanceRecord.checktime < today_end, AttendanceRecord.is_entry == True)
    )).scalar()
    pending_alerts = (await db.execute(select(func.count(Alert.id)).where(Alert.resolved == False))).scalar()
    records_today = (await db.execute(
        select(func.count(AttendanceRecord.id))
        .where(AttendanceRecord.checktime >= today_start, AttendanceRecord.checktime < today_end)
    )).scalar()

    return {
        "total_employees": total_employees,
        "present_today": present_today,
        "absent_today": max(0, total_employees - present_today),
        "pending_alerts": pending_alerts,
        "records_today": records_today,
        "date": today_start.date().isoformat(),
    }


@router.get("/dashboard/analytics")
async def dashboard_analytics(
    days: int = 30,
    db: AsyncSession = Depends(get_db),
    _=Depends(get_current_user)
):
    now = datetime.now(timezone.utc)
    since = now - timedelta(days=days)

    rows = (await db.execute(
        select(Alert, Employee).join(Employee).where(Alert.date >= since)
    )).all()

    dept_stats: dict = {}
    emp_stats: dict = {}
    day_stats: dict = {}

    for alert, emp in rows:
        dept = emp.department or "General"
        dept_stats.setdefault(dept, {"late": 0, "absent": 0, "early_exit": 0})
        dept_stats[dept][alert.alert_type] = dept_stats[dept].get(alert.alert_type, 0) + 1

        emp_stats.setdefault(emp.id, {"name": f"{emp.first_name} {emp.last_name}".strip(), "late": 0, "absent": 0, "early_exit": 0})
        emp_stats[emp.id][alert.alert_type] = emp_stats[emp.id].get(alert.alert_type, 0) + 1

        day_key = alert.date.strftime("%Y-%m-%d") if alert.date else None
        if day_key:
            day_stats[day_key] = day_stats.get(day_key, 0) + 1

    dept_list = [{"dept": k, **v, "total": v["late"] + v["absent"] + v["early_exit"]} for k, v in dept_stats.items()]
    emp_list = [{"id": k, **v, "total": v["late"] + v["absent"] + v["early_exit"]} for k, v in emp_stats.items()]

    return {
        "period_days": days,
        "dept_punctuality": sorted(dept_list, key=lambda x: x["total"])[:8],
        "top_absences": sorted(emp_list, key=lambda x: x["absent"], reverse=True)[:8],
        "top_punctual": sorted(emp_list, key=lambda x: x["total"])[:8],
        "incidents_by_day": [{"date": k, "incidents": v} for k, v in sorted(day_stats.items())],
    }


# ─── REPORTS ────────────────────────────────────────────────────────────
@router.get("/reports/attendance")
async def report_attendance(
    date_from: str,
    date_to: str,
    employee_id: Optional[int] = None,
    format: str = "json",
    db: AsyncSession = Depends(get_db),
    _=Depends(get_current_user)
):
    """Reporte de asistencia en JSON o Excel."""
    dt_from = datetime.fromisoformat(date_from).replace(tzinfo=timezone.utc)
    dt_to = datetime.fromisoformat(date_to).replace(hour=23, minute=59, second=59, tzinfo=timezone.utc)

    q = select(AttendanceRecord, Employee).join(Employee).where(
        AttendanceRecord.checktime >= dt_from,
        AttendanceRecord.checktime <= dt_to,
    )
    if employee_id:
        q = q.where(AttendanceRecord.employee_id == employee_id)
    q = q.order_by(Employee.last_name, AttendanceRecord.checktime)

    rows = (await db.execute(q)).all()

    data = [
        {
            "Empleado": f"{emp.first_name} {emp.last_name}".strip(),
            "No. Empleado": emp.workno,
            "Departamento": emp.department,
            "Fecha/Hora": ar.checktime.strftime("%d/%m/%Y %H:%M:%S"),
            "Tipo": ar.checktype_label,
            "Dispositivo": ar.device_name,
        }
        for ar, emp in rows
    ]

    if format == "excel":
        from fastapi.responses import StreamingResponse
        import openpyxl
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Asistencia"
        if data:
            ws.append(list(data[0].keys()))
            for row in data:
                ws.append(list(row.values()))
        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)
        return StreamingResponse(
            buf,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename=asistencia_{date_from}_{date_to}.xlsx"}
        )

    return {"total": len(data), "records": data}


# ─── USERS (Admin) ──────────────────────────────────────────────────────
class UserCreate(BaseModel):
    username: str
    full_name: str = ""
    password: str
    is_admin: bool = False


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    password: Optional[str] = None
    is_admin: Optional[bool] = None
    active: Optional[bool] = None


def _user_dict(u: User):
    return {"id": u.id, "username": u.username, "full_name": u.full_name, "is_admin": u.is_admin, "active": u.active}


@router.get("/users")
async def list_users(db: AsyncSession = Depends(get_db), _=Depends(get_admin_user)):
    result = await db.execute(select(User).order_by(User.username))
    return [_user_dict(u) for u in result.scalars().all()]


@router.post("/users")
async def create_user(data: UserCreate, db: AsyncSession = Depends(get_db), _=Depends(get_admin_user)):
    existing = await db.execute(select(User).where(User.username == data.username))
    if existing.scalar_one_or_none():
        raise HTTPException(400, "El usuario ya existe")
    u = User(
        username=data.username,
        full_name=data.full_name,
        hashed_password=hash_password(data.password),
        is_admin=data.is_admin,
    )
    db.add(u)
    await db.commit()
    return _user_dict(u)


@router.put("/users/{user_id}")
async def update_user(user_id: int, data: UserUpdate, db: AsyncSession = Depends(get_db), _=Depends(get_admin_user)):
    result = await db.execute(select(User).where(User.id == user_id))
    u = result.scalar_one_or_none()
    if not u:
        raise HTTPException(404, "Usuario no encontrado")
    if data.full_name is not None:
        u.full_name = data.full_name
    if data.password:
        u.hashed_password = hash_password(data.password)
    if data.is_admin is not None:
        u.is_admin = data.is_admin
    if data.active is not None:
        u.active = data.active
    await db.commit()
    return _user_dict(u)


@router.delete("/users/{user_id}")
async def delete_user(user_id: int, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_admin_user)):
    result = await db.execute(select(User).where(User.id == user_id))
    u = result.scalar_one_or_none()
    if not u:
        raise HTTPException(404, "Usuario no encontrado")
    if u.id == current_user.id:
        raise HTTPException(400, "No puedes desactivar tu propio usuario")
    u.active = False
    await db.commit()
    return {"ok": True}
