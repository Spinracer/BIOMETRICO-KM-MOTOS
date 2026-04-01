"""
Servicio de sincronización entre CrossChex Cloud y la base de datos local.
Se ejecuta periódicamente y al arrancar.
"""
import logging
from datetime import datetime, timezone, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.services.crosschex import get_all_records_paginated
from app.models.employee import Employee
from app.models.attendance import AttendanceRecord
from app.models.alert import Alert
from app.models.schedule import Schedule
from app.core.config import settings
from dateutil import parser as date_parser
import pytz

logger = logging.getLogger(__name__)

CHECKTYPE_ENTRY = {0, 4}   # Entrada / Entrada Extra
CHECKTYPE_EXIT = {1, 5}    # Salida / Salida Extra


async def sync_attendance(db: AsyncSession, days_back: int = 1) -> dict:
    """
    Sincroniza registros del último N días desde CrossChex Cloud.
    Retorna resumen con estadísticas.
    """
    now = datetime.now(timezone.utc)
    begin = now - timedelta(days=days_back)

    begin_str = begin.isoformat()
    end_str = now.isoformat()

    logger.info(f"Iniciando sync CrossChex: {begin_str} → {end_str}")

    records = await get_all_records_paginated(begin_str, end_str)
    if records is None:
        return {"status": "error", "message": "No se pudo conectar a CrossChex Cloud"}

    new_employees = 0
    new_records = 0
    alerts_created = 0

    for rec in records:
        emp_data = rec.get("employee", {})
        workno = emp_data.get("workno", "")
        if not workno:
            continue

        # Obtener o crear empleado
        result = await db.execute(select(Employee).where(Employee.workno == workno))
        employee = result.scalar_one_or_none()

        if not employee:
            employee = Employee(
                workno=workno,
                first_name=emp_data.get("first_name", workno),
                last_name=emp_data.get("last_name", ""),
                active=True,
            )
            db.add(employee)
            await db.flush()
            new_employees += 1

        # Parsear checktime
        checktime_str = rec.get("checktime", "")
        try:
            checktime = date_parser.parse(checktime_str)
            if checktime.tzinfo is None:
                checktime = checktime.replace(tzinfo=timezone.utc)
        except Exception:
            continue

        # Verificar si ya existe este registro (evitar duplicados)
        existing = await db.execute(
            select(AttendanceRecord).where(
                AttendanceRecord.crosschex_workno == workno,
                AttendanceRecord.checktime == checktime,
            )
        )
        if existing.scalar_one_or_none():
            continue

        checktype = rec.get("checktype", 0)
        device = rec.get("device", {})

        ar = AttendanceRecord(
            employee_id=employee.id,
            crosschex_workno=workno,
            checktime=checktime,
            checktype=checktype,
            device_name=device.get("name", ""),
            device_serial=device.get("serial_number", ""),
            is_entry=checktype in CHECKTYPE_ENTRY,
        )
        db.add(ar)
        new_records += 1

    await db.commit()

    # Generar alertas si hay horarios configurados
    alerts_created = await _generate_alerts(db, begin, now)

    result = {
        "status": "ok",
        "synced_at": now.isoformat(),
        "new_employees": new_employees,
        "new_records": new_records,
        "alerts_created": alerts_created,
        "total_processed": len(records),
    }
    logger.info(f"Sync completado: {result}")
    return result


async def _generate_alerts(db: AsyncSession, since: datetime, until: datetime) -> int:
    """Genera alertas de tardanza/ausencia basadas en horarios configurados."""
    count = 0
    tolerance = settings.LATE_TOLERANCE_MINUTES

    # Obtener todos los empleados activos con horario
    schedules_result = await db.execute(
        select(Schedule).where(Schedule.active == True)
    )
    schedules = schedules_result.scalars().all()

    for schedule in schedules:
        # Verificar cada día en el rango
        current = since.date()
        end_date = until.date()

        while current <= end_date:
            weekday = current.weekday()  # 0=Lunes
            day_active = [
                schedule.monday, schedule.tuesday, schedule.wednesday,
                schedule.thursday, schedule.friday, schedule.saturday, schedule.sunday
            ][weekday]

            if not day_active:
                current += timedelta(days=1)
                continue

            # Buscar registros de entrada de ese empleado ese día
            day_start = datetime.combine(current, datetime.min.time()).replace(tzinfo=timezone.utc)
            day_end = day_start + timedelta(days=1)

            entries_result = await db.execute(
                select(AttendanceRecord).where(
                    AttendanceRecord.employee_id == schedule.employee_id,
                    AttendanceRecord.is_entry == True,
                    AttendanceRecord.checktime >= day_start,
                    AttendanceRecord.checktime < day_end,
                )
            )
            entries = entries_result.scalars().all()

            alert_date = day_start

            # Verificar alerta existente para este día
            existing_alert = await db.execute(
                select(Alert).where(
                    Alert.employee_id == schedule.employee_id,
                    Alert.date >= day_start,
                    Alert.date < day_end,
                    Alert.alert_type.in_(["absent", "late"]),
                )
            )
            if existing_alert.scalar_one_or_none():
                current += timedelta(days=1)
                continue

            if not entries:
                # Ausente
                alert = Alert(
                    employee_id=schedule.employee_id,
                    alert_type="absent",
                    date=alert_date,
                    message=f"Sin registro de entrada el {current.strftime('%d/%m/%Y')}",
                )
                db.add(alert)
                count += 1
            else:
                # Verificar tardanza (primera entrada del día)
                first_entry = min(entries, key=lambda x: x.checktime)
                expected_entry = datetime.combine(current, schedule.entry_time).replace(tzinfo=timezone.utc)
                diff_minutes = (first_entry.checktime - expected_entry).total_seconds() / 60

                if diff_minutes > tolerance:
                    alert = Alert(
                        employee_id=schedule.employee_id,
                        alert_type="late",
                        date=alert_date,
                        message=f"Tardanza de {int(diff_minutes)} min el {current.strftime('%d/%m/%Y')}",
                    )
                    db.add(alert)
                    count += 1

                # Verificar salida temprana
                exits_result = await db.execute(
                    select(AttendanceRecord).where(
                        AttendanceRecord.employee_id == schedule.employee_id,
                        AttendanceRecord.is_entry == False,
                        AttendanceRecord.checktime >= day_start,
                        AttendanceRecord.checktime < day_end,
                    )
                )
                exits = exits_result.scalars().all()
                if exits:
                    last_exit = max(exits, key=lambda x: x.checktime)
                    expected_exit = datetime.combine(current, schedule.exit_time).replace(tzinfo=timezone.utc)
                    early_minutes = (expected_exit - last_exit.checktime).total_seconds() / 60

                    if early_minutes > tolerance:
                        existing_early = await db.execute(
                            select(Alert).where(
                                Alert.employee_id == schedule.employee_id,
                                Alert.date >= day_start,
                                Alert.date < day_end,
                                Alert.alert_type == "early_exit",
                            )
                        )
                        if not existing_early.scalar_one_or_none():
                            alert = Alert(
                                employee_id=schedule.employee_id,
                                alert_type="early_exit",
                                date=alert_date,
                                message=f"Salida {int(early_minutes)} min antes el {current.strftime('%d/%m/%Y')}",
                            )
                            db.add(alert)
                            count += 1

            current += timedelta(days=1)

    await db.commit()
    return count
