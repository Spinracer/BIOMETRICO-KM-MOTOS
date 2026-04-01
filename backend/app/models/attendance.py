from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Boolean
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from app.core.database import Base


# checktype values from CrossChex:
# 0 = Check In, 1 = Check Out, 4 = Overtime In, 5 = Overtime Out
# 128 = otros / sin definir
CHECKTYPE_LABELS = {
    0: "Entrada",
    1: "Salida",
    4: "Entrada Extra",
    5: "Salida Extra",
    128: "Registro",
}


class AttendanceRecord(Base):
    __tablename__ = "attendance_records"

    id = Column(Integer, primary_key=True, index=True)
    employee_id = Column(Integer, ForeignKey("employees.id", ondelete="CASCADE"), nullable=False, index=True)
    crosschex_workno = Column(String(50), index=True)  # denormalizado para búsquedas rápidas

    checktime = Column(DateTime(timezone=True), nullable=False, index=True)
    checktype = Column(Integer, default=0)  # 0=in, 1=out
    device_name = Column(String(200), default="")
    device_serial = Column(String(100), default="")

    # Procesado: entrada/salida pareada
    is_entry = Column(Boolean, default=True)
    synced_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    employee = relationship("Employee", back_populates="attendance_records")

    @property
    def checktype_label(self):
        return CHECKTYPE_LABELS.get(self.checktype, "Desconocido")
