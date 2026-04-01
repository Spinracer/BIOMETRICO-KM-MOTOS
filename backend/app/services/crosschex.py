"""
Servicio de integración con CrossChex Cloud API (Anviz/Enviz)
API Base: https://api.us.crosschexcloud.com/
Protocolo: JSON-RPC over HTTPS con autenticación por token JWT
"""
import httpx
import uuid
from datetime import datetime, timezone
from typing import Optional
import logging
from app.core.config import settings

logger = logging.getLogger(__name__)

CROSSCHEX_API_URL = settings.CROSSCHEX_API_URL.rstrip("/") + "/"

# Token en memoria (se renueva automáticamente)
_token_cache: dict = {"token": None, "expires": None}


def _make_header(namespace: str, action: str) -> dict:
    return {
        "nameSpace": namespace,
        "nameAction": action,
        "version": "1.0",
        "requestId": str(uuid.uuid4()),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


async def get_token() -> Optional[str]:
    """Obtiene y cachea el token de autenticación CrossChex."""
    now = datetime.now(timezone.utc)

    # Retornar token en cache si aún no expiró
    if _token_cache["token"] and _token_cache["expires"]:
        expires = datetime.fromisoformat(_token_cache["expires"])
        if expires > now:
            return _token_cache["token"]

    if not settings.CROSSCHEX_API_KEY or not settings.CROSSCHEX_API_SECRET:
        logger.warning("CrossChex API Key/Secret no configurados en .env")
        return None

    payload = {
        "header": _make_header("authorize.token", "token"),
        "payload": {
            "api_key": settings.CROSSCHEX_API_KEY,
            "api_secret": settings.CROSSCHEX_API_SECRET,
        },
    }

    async with httpx.AsyncClient(timeout=15) as client:
        try:
            resp = await client.post(CROSSCHEX_API_URL, json=payload)
            resp.raise_for_status()
            data = resp.json()

            payload = data.get("payload", {})
            token = payload.get("token")
            expires = payload.get("expires")
            if token:
                _token_cache["token"] = token
                _token_cache["expires"] = expires
                logger.info("Token CrossChex obtenido exitosamente")
                return token
            else:
                logger.error(f"Error obteniendo token: {data}")
                return None
        except Exception as e:
            logger.error(f"Excepción al obtener token CrossChex: {e}")
            return None


async def get_attendance_records(
    begin_time: str,
    end_time: str,
    workno: Optional[str] = None,
    page: int = 1,
    per_page: int = 1000,
) -> Optional[dict]:
    """
    Obtiene registros de asistencia desde CrossChex Cloud.
    begin_time / end_time: ISO 8601 format e.g. '2024-01-01T00:00:00+00:00'
    """
    token = await get_token()
    if not token:
        return None

    payload_data = {
        "begin_time": begin_time,
        "end_time": end_time,
        "page": page,
        "per_page": per_page,
        "order": "asc",
    }
    if workno:
        payload_data["workno"] = workno

    body = {
        "header": _make_header("attendance.record", "getrecord"),
        "authorize": {"type": "token", "token": token},
        "payload": payload_data,
    }

    async with httpx.AsyncClient(timeout=30) as client:
        try:
            resp = await client.post(CROSSCHEX_API_URL, json=body)
            resp.raise_for_status()
            data = resp.json()

            payload = data.get("payload")
            if payload is not None:
                return payload
            else:
                logger.error(f"Error obteniendo registros: {data}")
                return None
        except Exception as e:
            logger.error(f"Excepción al obtener registros: {e}")
            return None


async def get_all_records_paginated(
    begin_time: str, end_time: str, workno: Optional[str] = None
) -> list:
    """Itera todas las páginas y retorna lista completa de registros."""
    all_records = []
    page = 1
    per_page = 1000

    while True:
        result = await get_attendance_records(
            begin_time=begin_time,
            end_time=end_time,
            workno=workno,
            page=page,
            per_page=per_page,
        )
        if not result:
            break

        records = result.get("list", [])
        all_records.extend(records)

        total_pages = result.get("pageCount", 1)
        if page >= total_pages:
            break
        page += 1

    return all_records


async def get_employees_from_records(begin_time: str, end_time: str) -> list:
    """
    Extrae empleados únicos de los registros de asistencia.
    (CrossChex Cloud API no tiene un endpoint directo de empleados en la versión pública)
    """
    records = await get_all_records_paginated(begin_time, end_time)
    seen = {}
    for r in records:
        emp = r.get("employee", {})
        workno = emp.get("workno")
        if workno and workno not in seen:
            seen[workno] = {
                "workno": workno,
                "first_name": emp.get("first_name", ""),
                "last_name": emp.get("last_name", ""),
            }
    return list(seen.values())
