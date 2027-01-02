#!/usr/bin/env bash
set -euo pipefail

# Run on the Oracle Cloud Ubuntu ARM64 instance, from this directory:
#   bash install.sh
# Optional: DOMAIN=browser.example.com bash install.sh
# Without DOMAIN, a dashed-IP sslip.io hostname is used for Let's Encrypt.
# Reserve the Oracle public IP first; if the IP changes, DOMAIN and the
# Vercel OBSCURA_CDP_URL must change too.

if [[ "$(uname -m)" != "aarch64" ]]; then
  echo "This bundle targets Oracle Ampere ARM64 (aarch64); found $(uname -m)." >&2
  exit 1
fi
if ! grep -qi '^ID=ubuntu' /etc/os-release; then
  echo "This installer expects Oracle's Canonical Ubuntu image." >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INSTALL_DIR="/opt/vyapaarsetu-obscura"

sudo apt-get update
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y \
  ca-certificates curl gnupg openssl iptables-persistent netfilter-persistent

if ! command -v docker >/dev/null 2>&1; then
  sudo install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
    | sudo gpg --dearmor --yes -o /etc/apt/keyrings/docker.gpg
  sudo chmod a+r /etc/apt/keyrings/docker.gpg
  codename="$(. /etc/os-release && echo "${VERSION_CODENAME}")"
  echo "deb [arch=arm64 signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu ${codename} stable" \
    | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
  sudo apt-get update
  sudo DEBIAN_FRONTEND=noninteractive apt-get install -y \
    docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
sudo systemctl enable --now docker

# Oracle has two firewalls. This opens the host layer; the OCI Security List
# or NSG must separately allow TCP 80 and TCP 443 (and optionally UDP 443).
# Never open 9222 publicly. Do not use UFW on OCI Ubuntu images.
for port in 80 443; do
  if ! sudo iptables -C INPUT -p tcp --dport "$port" -m conntrack --ctstate NEW -j ACCEPT 2>/dev/null; then
    sudo iptables -I INPUT 1 -p tcp --dport "$port" -m conntrack --ctstate NEW -j ACCEPT
  fi
done
sudo netfilter-persistent save

sudo install -d -m 0755 "$INSTALL_DIR"
sudo cp "$SCRIPT_DIR/Dockerfile" "$SCRIPT_DIR/compose.yaml" "$SCRIPT_DIR/Caddyfile" \
  "$SCRIPT_DIR/verify.sh" "$SCRIPT_DIR/README.md" "$INSTALL_DIR/"
sudo chmod +x "$INSTALL_DIR/verify.sh"

if [[ -f "$INSTALL_DIR/.env" ]]; then
  echo "Keeping existing $INSTALL_DIR/.env (token and domain preserved)."
else
  domain="${DOMAIN:-}"
  if [[ -z "$domain" ]]; then
    public_ip="$(curl -4fsS https://api.ipify.org)"
    if [[ ! "$public_ip" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
      echo "Could not determine a public IPv4 address; rerun with DOMAIN=..." >&2
      exit 1
    fi
    domain="${public_ip//./-}.sslip.io"
  fi
  token="$(openssl rand -hex 32)"
  umask 077
  printf 'DOMAIN=%s\nOBSCURA_CDP_TOKEN=%s\n' "$domain" "$token" \
    | sudo tee "$INSTALL_DIR/.env" >/dev/null
  sudo chmod 600 "$INSTALL_DIR/.env"
fi

cd "$INSTALL_DIR"
sudo docker compose --env-file .env config --quiet
sudo docker compose --env-file .env build --pull obscura
sudo docker compose --env-file .env up -d

# shellcheck disable=SC1091
domain="$(sudo sed -n 's/^DOMAIN=//p' .env | tail -1)"
echo "Waiting for https://${domain}/json/version (certificate issuance can take a minute)..."
for _ in $(seq 1 36); do
  if sudo bash ./verify.sh --quiet; then
    echo
    echo "Obscura is live behind TLS."
    echo "Set these in Vercel production, then redeploy VyapaarSetu:"
    echo "  OBSCURA_CDP_URL=wss://${domain}/devtools/browser"
    echo "  OBSCURA_CDP_TOKEN=<value in ${INSTALL_DIR}/.env; do not paste it into chat or Git>"
    exit 0
  fi
  sleep 5
done

echo "Stack started but public verification did not pass yet." >&2
echo "Check OCI Security List/NSG ingress for TCP 80/443, then run:" >&2
echo "  sudo bash ${INSTALL_DIR}/verify.sh" >&2
echo "  cd ${INSTALL_DIR} && sudo docker compose logs --tail=100 caddy obscura" >&2
exit 1
