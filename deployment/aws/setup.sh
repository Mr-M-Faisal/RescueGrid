#!/usr/bin/env bash
# Run as ubuntu on a fresh Ubuntu 24.04 host, after DNS resolves.
set -euo pipefail
umask 077
domain=${1:?Supply a DNS hostname}
address=${2:?Supply the DnsARecord IPv4 address from CloudFormation}
[[ $(id -un) == ubuntu && $(id -u) == 1000 && $(uname -m) == x86_64 ]]
[[ -f deployment/docker/docker-compose.prod.yml && -s .local/routing/city.osrm.hsgr ]]
[[ $domain =~ ^([a-z0-9][a-z0-9-]*\.)+[a-z]{2,63}$ ]]
[[ $address =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]]
check_dns() {
  local answers
  answers=$(getent ahostsv4 "$domain" | awk '{print $1}' | sort -u) || return 1
  if [[ "$answers" != "$address" ]]; then
    echo "Expected a single IPv4 address matching the reserved IPv4." >&2
    return 1
  fi
}
check_dns
[[ $(. /etc/os-release; echo "$ID:$VERSION_ID") == ubuntu:24.04 ]]
sudo apt-get update
sudo apt-get install -y docker.io docker-compose-v2 certbot libatomic1 ca-certificates dnsutils
sudo systemctl enable --now docker
sudo usermod -aG docker ubuntu
if ! id -nG | grep -qw docker; then
  echo "Reconnect to the operator session and run this command again to activate Docker membership."
  exit 2
fi
docker compose version
mkdir -p "$HOME/.local/bin"
if [[ ! -x "$HOME/.local/bin/node" ]]; then
  binary=$(mktemp "$HOME/.local/bin/node.XXXXXXXX")
  docker run --rm --network none node:24-bookworm-slim cat /usr/local/bin/node > "$binary"
  chmod 700 "$binary"
  "$binary" --version
  mv -n "$binary" "$HOME/.local/bin/node"
fi
"$HOME/.local/bin/node" --input-type=module -e 'import {parseEnv} from "node:util"; if(Number(process.versions.node.split(".")[0])<22) process.exit(1)'
if [[ ! -e .local/production/settings.env ]]; then
  "$HOME/.local/bin/node" deployment/scripts/deploy.js init "$domain"
fi
grep -Fxq "RG_HOST=$domain" .local/production/settings.env
if [[ ! -e .local/tls && ! -L .local/tls ]]; then
  ln -s /etc/rescuegrid/tls .local/tls
fi
[[ $(readlink .local/tls) == /etc/rescuegrid/tls ]]
sudo install -d -m 750 -o root -g ubuntu /etc/rescuegrid /etc/rescuegrid/tls
sudo install -m 755 -o root -g root deployment/aws/renew.sh /etc/rescuegrid/renew.sh
check_dns
[[ $(dig +short A "$domain" | sort -u) == "$address" ]] || { echo "Check the unproxied DNS A record."; exit 1; }
[[ -z $(dig +short AAAA "$domain") ]] || { echo "Unexpected IPv6 DNS response. Review DNS before issuance."; exit 1; }
sudo certbot certonly --standalone --preferred-challenges http --cert-name rescuegrid -d "$domain" --deploy-hook /etc/rescuegrid/renew.sh
sudo env RENEWED_LINEAGE=/etc/letsencrypt/live/rescuegrid /etc/rescuegrid/renew.sh
sudo systemctl enable --now certbot.timer
echo "Host prepared. Check the firewall before running the release command."
