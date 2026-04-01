from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy import text
from app.core.config import settings

engine = create_async_engine(settings.DATABASE_URL, echo=False, pool_pre_ping=True)
AsyncSessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_db():
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()


async def init_db():
    async with engine.begin() as conn:
        from app.models import employee, attendance, schedule, alert, user  # noqa
        await conn.run_sync(Base.metadata.create_all)
        # Migraciones incrementales (idempotentes)
        for sql in [
            "ALTER TABLE schedules ADD COLUMN IF NOT EXISTS break_start TIME",
            "ALTER TABLE schedules ADD COLUMN IF NOT EXISTS break_end TIME",
            "ALTER TABLE schedules ADD COLUMN IF NOT EXISTS lunch_start TIME",
            "ALTER TABLE schedules ADD COLUMN IF NOT EXISTS lunch_end TIME",
            "ALTER TABLE employees ADD COLUMN IF NOT EXISTS photo TEXT",
        ]:
            await conn.execute(text(sql))
