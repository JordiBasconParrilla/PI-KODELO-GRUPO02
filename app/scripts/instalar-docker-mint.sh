#!/usr/bin/env bash
# Instala Docker Engine + Docker Compose en Linux Mint (basado en Ubuntu).
# Uso: bash scripts/instalar-docker-mint.sh
#
# Detalle importante: Linux Mint tiene su propio nombre de versión (p. ej. "zara"),
# pero el repositorio de Docker es el de Ubuntu. Por eso se usa UBUNTU_CODENAME
# (p. ej. "noble"); si se usa el nombre de Mint, apt falla.
set -euo pipefail

if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
  echo "✔ Docker ya está instalado: $(docker --version)"
  exit 0
fi

. /etc/os-release
CODENAME="${UBUNTU_CODENAME:-}"
if [ -z "$CODENAME" ]; then
  echo "✘ No se encontró UBUNTU_CODENAME en /etc/os-release. ¿Es Linux Mint/Ubuntu?" >&2
  exit 1
fi
echo "→ Linux Mint ${VERSION:-} basado en Ubuntu '${CODENAME}'"

# Quitar paquetes antiguos o no oficiales que entran en conflicto
for pkg in docker.io docker-doc docker-compose docker-compose-v2 podman-docker containerd runc; do
  sudo apt-get remove -y "$pkg" >/dev/null 2>&1 || true
done

sudo apt-get update
sudo apt-get install -y ca-certificates curl

sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc

echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${CODENAME} stable" \
  | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null

sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Usar docker sin sudo
sudo usermod -aG docker "$USER"
sudo systemctl enable --now docker

echo
echo "✔ Docker instalado: $(docker --version)"
echo "⚠ Cierra sesión y vuelve a entrar (o reinicia) para usar 'docker' sin sudo."
