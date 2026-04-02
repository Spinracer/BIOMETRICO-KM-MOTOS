# Despliegue Docker de BIOMETRICO-KM-MOTOS

## Requisitos

- Ubuntu 20.04+ o similar
- Docker y Docker Compose v2 instalados
- Clonar repositorio:
  ```bash
  git clone <repo_url> biometric-km-motos
  cd biometric-km-motos
  ```

## Estructura prevista

- `backend/` (FastAPI)
- `frontend/` (Vite + React + nginx)
- `docker-compose.yml`
- `.env` variables de entorno

## Configuración .env (base)

Asegúrate de editar `.env` con valores seguros antes de producción:

```ini
POSTGRES_DB=biometric_db
POSTGRES_USER=biometric_user
POSTGRES_PASSWORD=biometric_pass
DATABASE_URL=postgresql+asyncpg://biometric_user:biometric_pass@postgres:5432/biometric_db
SECRET_KEY=<clave-secreta-larga>
FRONTEND_URL=http://localhost:7810
SYNC_INTERVAL_MINUTES=5
CROSSCHEX_API_KEY=<tu-api-key>
CROSSCHEX_API_SECRET=<tu-api-secret>
VITE_API_URL=/api
```

## Despliegue local (desarrollo)

1. Construir y levantar todos los servicios:
   ```bash
   docker compose up --build -d
   ```

2. Verificar contenedores:
   ```bash
   docker compose ps
   docker compose logs --tail 30
   ```

3. Acceder:
   - Frontend: `http://localhost:7810` (no conflict con 80/8080)
   - API root: `http://localhost:8210/api` (no conflict con 8000)
   - Health: `http://localhost:8210/health`

4. Parar:
   ```bash
   docker compose down -v
   ```

## Despliegue servidor Ubuntu (producción)

- Copiar código al servidor y crear `.env` con valores de producción.
- Habilitar `ufw` (puertos 7810, 8210, 5433 o los que uses). Evitar 22,53,80,3307,8080,20241,45213,58963 si ya están ocupados.
- Ejecutar:
  ```bash
  docker compose pull
  docker compose up -d --build
  ```
- Confirmar:
  - `docker compose ps`
  - `docker compose logs --tail 50`

## Notas

- El ambiente de backend usa `app/core/config.py` con `BaseSettings` y `.env`.
- El frontend consume `VITE_API_URL` y el host expuesto se mapea a `7810`.
- Cambia credenciales por defecto (admin/admin123) en primer acceso.
