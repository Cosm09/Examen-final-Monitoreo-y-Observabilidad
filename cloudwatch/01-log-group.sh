#!/usr/bin/env bash
# Crea el Log Group centralizado CON etiquetas y retención ANTES de que el
# agente lo cree solo (si lo crea el agente, nace sin tags).
set -euo pipefail
cd "$(dirname "$0")" && source ./00-variables.sh

aws logs create-log-group --log-group-name "$LOG_GROUP" \
  --tags "$(tags_map logs alta)" 2>/dev/null \
  || echo "El Log Group ya existe: se actualizan tags y retención"

# Retención 30 días (criterio FinOps: no pagar almacenamiento infinito)
aws logs put-retention-policy --log-group-name "$LOG_GROUP" --retention-in-days 30

# Por si ya existía: aplica las etiquetas igual
aws logs tag-resource \
  --resource-arn "arn:aws:logs:${AWS_REGION}:${ACCOUNT_ID}:log-group:${LOG_GROUP}" \
  --tags "$(tags_map logs alta)"

aws logs describe-log-groups --log-group-name-prefix "$LOG_GROUP" \
  --query 'logGroups[].{grupo:logGroupName,retencion:retentionInDays}' --output table
