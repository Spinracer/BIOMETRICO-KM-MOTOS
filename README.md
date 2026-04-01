# 🖐 Sistema de Control de Asistencia Biométrica
### Integración con Anviz / Enviz CrossChex Cloud

Sistema completo de gestión de entradas y salidas con lector biométrico Anviz,
usando la API REST de CrossChex Cloud (`https://api.us.crosschexcloud.com/`).

---

## 🏗 Stack Tecnológico

| Capa       | Tecnología                          |
|------------|-------------------------------------|
| Backend    | Python 3.12 + FastAPI + SQLAlchemy  |
| Base datos | PostgreSQL 16                       |
| Frontend   | React 18 + Vite + TailwindCSS       |
| Deploy     | Docker Compose                      |
| API Cloud  | Anviz CrossChex Cloud (REST/JSON)   |

---

## 📁 Estructura del Proyecto

```
biometric-system/
├── backend/
│   ├── app/
│   │   ├── api/routes.py          # Todos los endpoints REST
│   │   ├── core/
│   │   │   ├── config.py          # Configuración (settings)
│   │   │   ├── database.py        # Conexión PostgreSQL async
│   │   │   └── auth.py            # JWT + hashing
│   │   ├── models/                # Tablas SQLAlchemy
│   │   │   ├── employee.py
│   │   │   ├── attendance.py
│   │   │   ├── schedule.py
│   │   │   ├── alert.py
│   │   │   └── user.py
│   │   ├── services/
│   │   │   ├── crosschex.py       # Cliente CrossChex Cloud API
│   │   │   └── sync.py            # Sincronización + alertas
│   │   └── main.py                # App FastAPI + scheduler
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── pages/                 # Dashboard, Asistencia, Empleados, etc.
│   │   ├── components/layout/     # Sidebar + Layout
│   │   ├── services/api.js        # Cliente HTTP (axios)
│   │   └── store/AuthContext.jsx  # Autenticación React
│   ├── package.json
│   └── Dockerfile
├── docker/init.sql
├── docker-compose.yml
├── .env.example
└── scripts/install.sh
```

---

## ⚙️ Configuración Inicial

### 1. Obtener API Key de CrossChex Cloud

1. Ingresa a [us.crosschexcloud.com](https://us.crosschexcloud.com)
2. Ve a **Settings → Developer Mode**
   - Si no ves esta opción, debes solicitarlo al soporte de Anviz en la comunidad:
     https://community.anviz.com/t/726
   - Comparte tu **Company ID** (visible en tu perfil)
3. Una vez activo, copia tu `api_key` y `api_secret`

### 2. Configurar variables de entorno

```bash
cp .env.example .env
nano .env
```

Variables críticas a editar:

```env
# Tu credencial de CrossChex Cloud
CROSSCHEX_API_KEY=tu_api_key_aqui
CROSSCHEX_API_SECRET=tu_api_secret_aqui

# Base de datos (cambia la contraseña)
POSTGRES_PASSWORD=password_seguro_aqui

# Clave JWT (genera una con: openssl rand -hex 32)
SECRET_KEY=genera_una_clave_segura
```

---

## 🚀 Instalación en Ubuntu Server

### Opción A: Script automático
```bash
chmod +x scripts/install.sh
./scripts/install.sh
```

### Opción B: Manual
```bash
# 1. Copiar y editar configuración
cp .env.example .env
nano .env

# 2. Construir y arrancar
docker compose build
docker compose up -d

# 3. Ver logs
docker compose logs -f backend
```

### Acceso al sistema
| Servicio  | URL                           |
|-----------|-------------------------------|
| Frontend  | http://tu-servidor:3000       |
| API REST  | http://tu-servidor:8000       |
| Swagger   | http://tu-servidor:8000/docs  |

**Credenciales por defecto:**
- Usuario: `admin`
- Contraseña: `admin123` ← **Cambia esto después de ingresar**

---

## 🔄 Cómo funciona la sincronización

```
CrossChex Cloud API
        │
        │  POST https://api.us.crosschexcloud.com/
        │  (getrecord - paginado por 1000 registros)
        ▼
  Backend FastAPI
        │
        ├─ Guarda registros nuevos en PostgreSQL
        ├─ Crea empleados automáticamente si son nuevos
        ├─ Detecta tardanzas/ausencias según horarios
        └─ Genera alertas automáticamente
        │
        ▼
  Frontend React (Dashboard en tiempo real)
```

**Sincronización automática:** cada 5 minutos (configurable con `SYNC_INTERVAL_MINUTES`)

**Sincronización manual:** botón "Sincronizar ahora" en el sidebar, o:
```bash
curl -X POST http://localhost:8000/api/sync -H "Authorization: Bearer TOKEN"
```

---

## 📡 API Endpoints Principales

| Método | Endpoint                    | Descripción                    |
|--------|-----------------------------|--------------------------------|
| POST   | /api/auth/login             | Login, retorna JWT             |
| GET    | /api/dashboard/stats        | Estadísticas del día           |
| GET    | /api/employees              | Lista empleados                |
| POST   | /api/employees              | Crear empleado manualmente     |
| GET    | /api/attendance             | Registros con filtros/paginado |
| GET    | /api/attendance/daily-summary | Resumen del día              |
| GET    | /api/schedules              | Horarios configurados          |
| POST   | /api/schedules              | Crear horario                  |
| GET    | /api/alerts                 | Alertas (tardanzas/ausencias)  |
| PATCH  | /api/alerts/{id}/resolve    | Marcar alerta como resuelta    |
| POST   | /api/sync                   | Disparar sync manual           |
| GET    | /api/sync/status            | Estado de conexión CrossChex   |
| GET    | /api/reports/attendance     | Reporte JSON o Excel           |

Documentación interactiva completa en: `http://localhost:8000/docs`

---

## 🔧 Comandos Útiles

```bash
# Ver estado de contenedores
docker compose ps

# Logs en tiempo real
docker compose logs -f

# Logs solo del backend
docker compose logs -f backend

# Reiniciar solo el backend
docker compose restart backend

# Acceder a PostgreSQL
docker compose exec postgres psql -U biometric_user -d biometric_db

# Forzar sync de los últimos 30 días
curl -s -X POST "http://localhost:8000/api/sync?days_back=30" \
  -H "Authorization: Bearer TOKEN"

# Backup de base de datos
docker compose exec postgres pg_dump -U biometric_user biometric_db > backup.sql

# Restaurar backup
docker compose exec -T postgres psql -U biometric_user biometric_db < backup.sql

# Actualizar el sistema
git pull
docker compose build --no-cache
docker compose up -d
```

---

## 🐛 Solución de Problemas

### "Sin conexión a CrossChex Cloud"
- Verifica que `CROSSCHEX_API_KEY` y `CROSSCHEX_API_SECRET` estén correctos en `.env`
- Confirma que el **Developer Mode** está activo en tu cuenta CrossChex
- Prueba la conectividad: `curl http://localhost:8000/api/sync/status`

### No aparecen empleados en el sistema
- Los empleados se crean automáticamente al sincronizar
- Verifica que haya registros en CrossChex Cloud para el período sincronizado
- Revisa los logs: `docker compose logs backend | grep sync`

### Error de base de datos al iniciar
- Espera 10 segundos para que PostgreSQL termine de iniciar
- Verifica que `POSTGRES_PASSWORD` coincida en todas las variables

### Puerto 3000 o 8000 ocupado
Edita `docker-compose.yml` y cambia los puertos:
```yaml
ports:
  - "3001:80"   # Frontend en puerto 3001
  - "8001:8000" # Backend en puerto 8001
```

---

## 🔐 Seguridad en Producción

```bash
# 1. Cambiar contraseña del admin desde el frontend

# 2. Generar SECRET_KEY fuerte
openssl rand -hex 32

# 3. Usar HTTPS con nginx + certbot (para dominio propio)
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d tudominio.com

# 4. Firewall: solo exponer puertos necesarios
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw deny 8000/tcp  # No exponer API directamente
sudo ufw deny 5432/tcp  # No exponer PostgreSQL
```

---

## 📊 Módulos del Sistema

| Módulo       | Funcionalidad                                              |
|--------------|------------------------------------------------------------|
| Dashboard    | Presentes/ausentes hoy, alertas pendientes, registros     |
| Asistencia   | Todos los registros con filtros por empleado/fecha/tipo   |
| Empleados    | CRUD completo, sincronización automática desde CrossChex  |
| Horarios     | Asignar horario por empleado con días y tolerancia        |
| Alertas      | Tardanzas y ausencias detectadas automáticamente          |
| Reportes     | Exportación a Excel filtrada por período y empleado       |

---

Desarrollado para Ubuntu Server · Docker · CrossChex Cloud API v1.0
