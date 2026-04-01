from sqlalchemy import Column, Integer, String, DateTime, Boolean, Text, ForeignKey, Time, Enum, LargeBinary
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
import enum
from app.core.database import Base


class Employee(Base):
    __tablename__ = "employees"

    id = Column(Integer, primary_key=True, index=True)
    workno = Column(String(50), unique=True, index=True, nullable=False)  # ID en CrossChex
    first_name = Column(String(100), nullable=False)
    last_name = Column(String(100), nullable=False)
    department = Column(String(100), default="General")
    position = Column(String(100), default="")
    email = Column(String(200), default="")
    phone = Column(String(50), default="")
    active = Column(Boolean, default=True)
    photo = Column(Text, nullable=True)  # base64 data URL
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    attendance_records = relationship("AttendanceRecord", back_populates="employee", cascade="all, delete-orphan")
    schedules = relationship("Schedule", back_populates="employee", cascade="all, delete-orphan")
    alerts = relationship("Alert", back_populates="employee", cascade="all, delete-orphan")

    @property
    def full_name(self):
        return f"{self.first_name} {self.last_name}".strip()
