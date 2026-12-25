#!/usr/bin/env bash
# Run manually as ubuntu in the verified deployment directory after approval.
set -euo pipefail
umask 077
[[ $PWD == /opt/rescuegrid && $(id -un) == ubuntu && $(id -u) == 1000 ]]
[[ $(uname -m) == x86_64 && -s .local/routing/city.osrm.hsgr ]]
[[ $# == 6 ]] || { echo "Expected host IPv4 region account bucket graph-hash"; exit 2; }
[[ $3 =~ ^[a-z]{2}-[a-z]+-[0-9]$ && $4 =~ ^[0-9]{12}$ && $5 =~ ^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$ && $6 =~ ^[a-f0-9]{64}$ ]]
command -v aws >/dev/null
systemctl is-active --quiet amazon-ssm-agent || systemctl is-active --quiet snap.amazon-ssm-agent.amazon-ssm-agent.service
[[ $(aws sts get-caller-identity --region "$3" --query Account --output text) == "$4" ]]
bash deployment/aws/setup.sh "$1" "$2"
node="$HOME/.local/bin/node"
[[ $("$node" deployment/scripts/graph.js) == "$6" ]]
private=.local/production
write_once(){
 if [[ -f $1 ]]; then cmp -s "$1" -; else (set -C; cat > "$1"); fi
}
printf '%s\n' "$6" | write_once "$private/graph.sha256"
printf 'AWS_REGION=%s\nRG_ACCOUNT=%s\nRG_BUCKET=%s\n' "$3" "$4" "$5" | write_once "$private/aws.env"
[[ -f $private/presentation ]] || "$node" deployment/scripts/presentation.js
"$node" deployment/aws/ec2-preflight.mjs
sudo install -m 644 deployment/aws/rescuegrid-{monitor,backup}.{timer,service} /etc/systemd/system/
sudo systemctl daemon-reload
echo "Ready for approved first release. Activate timers after backup verification."
