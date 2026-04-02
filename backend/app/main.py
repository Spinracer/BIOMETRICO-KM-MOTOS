from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from apscheduler.schedulers.asyncio import AsyncIOScheduler
import logging

from app.core.config import settings
from app.core.database import init_db, AsyncSessionLocal
from app.core.auth import hash_password
from app.api.routes import router
from app.services.sync import sync_attendance

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

scheduler = AsyncIOScheduler()


async def scheduled_sync():
    """Tarea programada de sincronización."""
    async with AsyncSessionLocal() as db:
        await sync_attendance(db, days_back=1)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("Inicializando base de datos...")
    await init_db()
    await _create_default_admin()

    # Sync inicial
    async with AsyncSessionLocal() as db:
        await sync_attendance(db, days_back=7)

    # Programar sync automático
    scheduler.add_job(
        scheduled_sync,
        "interval",
        minutes=settings.SYNC_INTERVAL_MINUTES,
        id="auto_sync",
    )
    scheduler.start()
    logger.info(f"Sync automático cada {settings.SYNC_INTERVAL_MINUTES} minutos")

    yield

    # Shutdown
    scheduler.shutdown()


async def _create_default_admin():
    """Crea usuario admin por defecto si no existe."""
    from sqlalchemy import select
    from app.models.user import User
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(User).where(User.username == "admin"))
        if not result.scalar_one_or_none():
            admin = User(
                username="admin",
                full_name="Administrador",
                hashed_password=hash_password("admin123"),
                is_admin=True,
            )
            db.add(admin)
            await db.commit()
            logger.info("Usuario admin creado: admin / admin123 — ¡Cambia la contraseña!")


app = FastAPI(
    title="Sistema de Control de Asistencia",
    description="Integración con Anviz/Enviz CrossChex Cloud",
    version="1.0.0",
    lifespan=lifespan,
)

allow_origins = [o.strip() for o in settings.ALLOW_ORIGINS.split(",") if o.strip()]

# For dev: allow all origins if requested
if allow_origins == ["*"]:
    cors_origins = ["*"]
    allow_credentials = False
else:
    cors_origins = allow_origins
    allow_credentials = True

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=allow_credentials,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router, prefix="/api")


@app.get("/")
async def root():
    return {"status": "ok", "service": "Biometric Attendance API", "version": "1.0.0"}


@app.get("/health")
async def health():
    return {"status": "healthy"}
