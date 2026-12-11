#!/usr/bin/env bash
# Instala y arranca el CloudWatch Agent en la EC2 (Amazon Linux 2023).
# Requiere el perfil de instancia LabInstanceProfile (rol con permisos de logs).
set -euo pipefail
cd "$(dirname "$0")"

sudo dnf install -y amazon-cloudwatch-agent

# Quita los comentarios del .jsonc y genera el JSON real que lee el agente
python3 - <<'PY' | sudo tee /opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json >/dev/null
import json
lineas = open("amazon-cloudwatch-agent.jsonc", encoding="utf-8").read().splitlines()
limpio = "\n".join(l for l in lineas if not l.strip().startswith("//"))
print(json.dumps(json.loads(limpio), indent=2))
PY

# fetch-config valida el JSON, lo traduce a TOML y (re)inicia el agente
sudo /opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl \
  -a fetch-config -m ec2 -s \
  -c file:/opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json

sudo /opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl -a status
echo "Log del agente: sudo tail -f /opt/aws/amazon-cloudwatch-agent/logs/amazon-cloudwatch-agent.log"
