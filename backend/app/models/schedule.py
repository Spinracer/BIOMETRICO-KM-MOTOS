from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Boolean, Time
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from app.core.database import Base


class Schedule(Base):
    """Horario asignado a un empleado por día de semana."""
    __tablename__ = "schedules"

    id = Column(Integer, primary_key=True, index=True)
    employee_id = Column(Integer, ForeignKey("employees.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(100), default="Horario Principal")

    # Días activos (0=Lunes ... 6=Domingo)
    monday = Column(Boolean, default=True)
    tuesday = Column(Boolean, default=True)
    wednesday = Column(Boolean, default=True)
    thursday = Column(Boolean, default=True)
    friday = Column(Boolean, default=True)
    saturday = Column(Boolean, default=False)
    sunday = Column(Boolean, default=False)

    entry_time = Column(Time, nullable=False)   # Hora de entrada esperada
    exit_time = Column(Time, nullable=False)    # Hora de salida esperada
    tolerance_minutes = Column(Integer, default=10)

    break_start = Column(Time, nullable=True)   # Inicio descanso
    break_end = Column(Time, nullable=True)     # Fin descanso
    lunch_start = Column(Time, nullable=True)   # Inicio almuerzo
    lunch_end = Column(Time, nullable=True)     # Fin almuerzo

    active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    employee = relationship("Employee", back_populates="schedules")
