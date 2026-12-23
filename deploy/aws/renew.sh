#!/usr/bin/env bash
set -euo pipefail
[[ ${RENEWED_LINEAGE:-} == /etc/letsencrypt/live/rescuegrid ]] || exit 0
install -m 644 -o root -g root "$RENEWED_LINEAGE/fullchain.pem" /etc/rescuegrid/tls/server.crt
install -m 640 -o root -g ubuntu "$RENEWED_LINEAGE/privkey.pem" /etc/rescuegrid/tls/server.key
if [[ $(docker inspect -f '{{.State.Running}}' rescuegrid-production-proxy-1 2>/dev/null || true) == true ]]; then
  docker exec rescuegrid-production-proxy-1 nginx -t
  docker exec rescuegrid-production-proxy-1 nginx -s reload
fi
