#!/usr/bin/env bash
# Guarda en evidencias/aws/ el estado y el HISTORIAL de las alarmas (con la hora
# exacta de cada paso a ALARM) y el inventario de tags. Ejecutar al terminar la
# simulación: estos JSON son la prueba de la trazabilidad log -> métrica ->
# alarma -> SNS y alimentan scripts/tiempos_deteccion.py.
set -euo pipefail
cd "$(dirname "$0")" && source ./00-variables.sh
OUT=../evidencias/aws; mkdir -p "$OUT"

aws cloudwatch describe-alarms --alarm-name-prefix AndysMotors > "$OUT/alarmas_estado.json"
# describe-alarm-history no acepta prefijo: se trae el historial de la cuenta
# y se filtra por nombre (todas las alarmas del caso empiezan con AndysMotors)
aws cloudwatch describe-alarm-history --history-item-type StateUpdate --max-records 100 \
  --query '{AlarmHistoryItems: AlarmHistoryItems[?starts_with(AlarmName, `AndysMotors`)]}' \
  > "$OUT/alarmas_historial.json"
aws logs describe-metric-filters --log-group-name "$LOG_GROUP" > "$OUT/filtros_metricos.json"
aws resourcegroupstaggingapi get-resources \
  --tag-filters Key=Proyecto,Values="$TAG_PROYECTO" > "$OUT/recursos_etiquetados.json"

echo "Transiciones de estado registradas:"
aws cloudwatch describe-alarm-history --history-item-type StateUpdate --max-records 100 \
  --query 'AlarmHistoryItems[?starts_with(AlarmName, `AndysMotors`)].[Timestamp,AlarmName,HistorySummary]' --output table
