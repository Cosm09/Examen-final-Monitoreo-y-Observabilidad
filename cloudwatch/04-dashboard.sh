#!/usr/bin/env bash
# Publica el dashboard unificado de CloudWatch (AC-4) reemplazando las
# variables ${AWS_REGION}, ${ACCOUNT_ID} e ${INSTANCE_ID} del JSON.
# Uso: INSTANCE_ID=i-0abc... ./04-dashboard.sh   (o se detecta en la EC2)
set -euo pipefail
cd "$(dirname "$0")" && source ./00-variables.sh

if [[ -z "${INSTANCE_ID:-}" ]]; then
  # Detección automática con IMDSv2 si se ejecuta dentro de la EC2
  TOKEN=$(curl -s -X PUT http://169.254.169.254/latest/api/token -H "X-aws-ec2-metadata-token-ttl-seconds: 60")
  INSTANCE_ID=$(curl -s -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/instance-id)
fi
export INSTANCE_ID

# Reemplaza solo las 3 variables (python3 existe en EC2 y en CloudShell;
# envsubst no viene instalado en CloudShell)
CUERPO=$(python3 -c 'import os;s=open("dashboard-unificado.json").read()
for k in ("AWS_REGION","ACCOUNT_ID","INSTANCE_ID"): s=s.replace("${"+k+"}",os.environ[k])
print(s)')
aws cloudwatch put-dashboard --dashboard-name "$CW_DASHBOARD" --dashboard-body "$CUERPO"

# Etiquetas del dashboard: si la API no lo admite en tu cuenta, se informa y
# el costo del dashboard se atribuye por su nombre (prefijo AndysMotors-).
aws cloudwatch tag-resource \
  --resource-arn "arn:aws:cloudwatch::${ACCOUNT_ID}:dashboard/${CW_DASHBOARD}" \
  --tags $(tags_kv dashboards media) 2>/dev/null \
  && echo "Dashboard etiquetado" \
  || echo "AVISO: la API no permitió etiquetar el dashboard; se atribuye por nombre."

echo "https://${AWS_REGION}.console.aws.amazon.com/cloudwatch/home?region=${AWS_REGION}#dashboards/dashboard/${CW_DASHBOARD}"
