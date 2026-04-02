from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    # Database
    DATABASE_URL: str = "postgresql+asyncpg://biometric_user:biometric_pass@localhost:5432/biometric_db"

    # Security
    SECRET_KEY: str = "supersecretkey"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480  # 8 horas

    # CrossChex Cloud API (Anviz / Enviz)
    CROSSCHEX_API_URL: str = "https://api.us.crosschexcloud.com/"
    CROSSCHEX_API_KEY: str = "17f9ea4610ab4197fd04e9d285c45a15"
    CROSSCHEX_API_SECRET: str = "ae02e99c670192287bb90d7b85216399"

    # CORS
    FRONTEND_URL: str = "http://localhost:3000"
    ALLOW_ORIGINS: str = "*"  # Comma-separated allowed origins; use '*' para testing

    # Sync schedule (minutos entre sincronizaciones automáticas)
    SYNC_INTERVAL_MINUTES: int = 5

    # Alertas: minutos de tolerancia para tardanza
    LATE_TOLERANCE_MINUTES: int = 10

    class Config:
        env_file = ".env"


settings = Settings()
