#!/bin/bash
# ============================================================
# Script de instalación - Sistema Biométrico
# Compatible con Ubuntu Server 22.04 / 24.04
# ============================================================
set -e
GREEN='\033[0;32m'; YELLOW='\033[1;33m'; RED='\033[0;31m'; NC='\033[0m'
info()    { echo -e "${GREEN}[OK]${NC} $1"; }
warn()    { echo -e "${YELLOW}[!]${NC} $1"; }
error()   { echo -e "${RED}[ERROR]${NC} $1"; exit 1; }

echo ""
echo "=========================================="
echo "  Sistema Control de Asistencia Biométrica"
echo "  Anviz / Enviz CrossChex Cloud"
echo "=========================================="
echo ""

# 1. Verificar Docker
if ! command -v docker &>/dev/null; then
  warn "Docker no encontrado. Instalando..."
  curl -fsSL https://get.docker.com | sh
  sudo usermod -aG docker $USER
  info "Docker instalado"
else
  info "Docker $(docker --version | cut -d' ' -f3 | tr -d ',')"
fi

if ! command -v docker-compose &>/dev/null && ! docker compose version &>/dev/null 2>&1; then
  warn "Docker Compose no encontrado. Instalando..."
  sudo apt-get install -y docker-compose-plugin
fi

# 2. Crear .env si no existe
if [ ! -f .env ]; then
  cp .env.example .env
  warn "Archivo .env creado. EDITA los valores antes de continuar."
  warn "Especialmente: CROSSCHEX_API_KEY, CROSSCHEX_API_SECRET, POSTGRES_PASSWORD, SECRET_KEY"
  echo ""
  echo "  nano .env"
  echo ""
  read -p "¿Ya editaste el .env? (s/n): " yn
  [[ "$yn" != "s" ]] && warn "Edita el .env y vuelve a ejecutar este script." && exit 0
fi

# 3. Validar que hay API Key configurada
source .env
if [ -z "$CROSSCHEX_API_KEY" ] || [ "$CROSSCHEX_API_KEY" = "tu_api_key_aqui" ]; then
  error "CROSSCHEX_API_KEY no configurada en .env"
fi

# 4. Generar SECRET_KEY segura si es la por defecto
if grep -q "supersecretkey" .env; then
  NEW_KEY=$(openssl rand -hex 32)
  sed -i "s/supersecretkey_change_in_production/$NEW_KEY/" .env
  info "SECRET_KEY generada automáticamente"
fi

# 5. Build y arranque
info "Construyendo contenedores..."
docker compose build --no-cache

info "Iniciando servicios..."
docker compose up -d

# 6. Esperar backend
echo "Esperando que el backend esté listo..."
for i in {1..30}; do
  if curl -sf http://localhost:8000/health &>/dev/null; then
    info "Backend listo"
    break
  fi
  sleep 2
done

echo ""
echo "=========================================="
echo -e "${GREEN}  ✓ Sistema instalado correctamente${NC}"
echo "=========================================="
echo ""
echo "  Frontend:  http://localhost:3000"
echo "  Backend:   http://localhost:8000"
echo "  API Docs:  http://localhost:8000/docs"
echo ""
echo "  Usuario inicial: admin"
echo "  Contraseña:      admin123"
echo ""
echo -e "  ${YELLOW}IMPORTANTE: Cambia la contraseña después de ingresar${NC}"
echo ""
echo "  Logs:   docker compose logs -f"
echo "  Parar:  docker compose down"
echo "  Reset:  docker compose down -v && docker compose up -d"
echo ""
