#!/usr/bin/env bash
# =============================================================================
#  AC-5: tópico SNS de soporte + alarmas sobre las métricas personalizadas.
#  Después de ejecutarlo, CONFIRMA la suscripción desde el correo recibido
#  ("Confirm subscription") ANTES de simular el incidente.
# =============================================================================
set -euo pipefail
cd "$(dirname "$0")" && source ./00-variables.sh

# --- Tópico SNS (idempotente: si existe, devuelve el mismo ARN) -------------
TOPIC_ARN=$(aws sns create-topic --name "$SNS_TOPIC_NAME" \
  --tags $(tags_kv notificaciones critica) --query TopicArn --output text)
echo "Tópico: $TOPIC_ARN"
aws sns subscribe --topic-arn "$TOPIC_ARN" --protocol email \
  --notification-endpoint "$EMAIL_SOPORTE" >/dev/null
echo ">> Revisa $EMAIL_SOPORTE y confirma la suscripción."

# Parámetros comunes: avisa al entrar en ALARM y al volver a OK (cierre del
# ciclo para soporte). Sin datos = no es falla (notBreaching): de madrugada
# no hay tráfico y no debe sonar.
COMUNES=(--namespace "$NS" --treat-missing-data notBreaching
         --alarm-actions "$TOPIC_ARN" --ok-actions "$TOPIC_ARN")

# --- 1) CRÍTICA: Agenda confirma sin guardar --------------------------------
# Umbral >= 1 descartado/min durante 2 min seguidos.
# Fundamento: en operación normal el valor es exactamente 0. Con el volumen de
# la campaña, un solo agendamiento descartado por minuto ya deja el éxito de
# negocio bajo el SLA de 98 %. 2 de 2 períodos evita alertar por un evento
# aislado y mantiene la detección en ~2-3 minutos (vs. 3 h 08 min reales).
aws cloudwatch put-metric-alarm "${COMUNES[@]}" \
  --alarm-name "AndysMotors-CRITICA-Agenda-AgendamientosNoGuardados" \
  --alarm-description "AC-5. Agenda responde 201 pero no guarda. Runbook: rollback de Agenda a la versión anterior. SLO éxito >= 99 %, SLA >= 98 %." \
  --metric-name AgendamientosDescartados --statistic Sum --period 60 \
  --evaluation-periods 2 --datapoints-to-alarm 2 \
  --threshold 1 --comparison-operator GreaterThanOrEqualToThreshold \
  --tags $(tags_kv alarmas critica)

# --- 2) CRÍTICA: oportunidades sin cliente ----------------------------------
# Normal = 0. 3 de 3 minutos: el CRM tiene menos volumen y un proceso de
# vinculación apagado se sostiene en el tiempo.
aws cloudwatch put-metric-alarm "${COMUNES[@]}" \
  --alarm-name "AndysMotors-CRITICA-CRM-OportunidadesSinCliente" \
  --alarm-description "Oportunidades creadas sin cliente: los vendedores no ven a sus clientes. Runbook: reactivar el proceso de vinculación." \
  --metric-name OportunidadesSinCliente --statistic Sum --period 60 \
  --evaluation-periods 3 --datapoints-to-alarm 3 \
  --threshold 1 --comparison-operator GreaterThanOrEqualToThreshold \
  --tags $(tags_kv alarmas critica)

# --- 3) CRÍTICA: % de pagos fallidos (Metric Math) ---------------------------
# Normal del rubro: 4 % de rechazo. Umbral 10 % = 2,5 veces lo normal.
# Se calcula como porcentaje (no conteo) para que no dependa del volumen.
# Período de 5 min (igual a la ventana rate5m de Prometheus): con ~9 pagos por
# minuto, un período de 1 min tendría muy pocos pagos y UN rechazo normal ya
# sería 11 % (falsa alarma). En 5 min hay ~45 pagos y el 4 % normal no cruza
# el 10 %. 2 de 2 períodos => detección en <= 10 min.
# IF(m2>0,...) evita dividir por cero fuera del horario comercial.
aws cloudwatch put-metric-alarm \
  --alarm-name "AndysMotors-CRITICA-Pagos-TasaFallidos" \
  --alarm-description "Pagos rechazados o con error sobre 10 % (normal 4 %). Escalar al proveedor externo de inmediato." \
  --evaluation-periods 2 --datapoints-to-alarm 2 \
  --threshold 10 --comparison-operator GreaterThanThreshold \
  --treat-missing-data notBreaching \
  --alarm-actions "$TOPIC_ARN" --ok-actions "$TOPIC_ARN" \
  --metrics '[
    {"Id":"m1","MetricStat":{"Metric":{"Namespace":"'"$NS"'","MetricName":"PagosFallidos"},"Period":300,"Stat":"Sum"},"ReturnData":false},
    {"Id":"m2","MetricStat":{"Metric":{"Namespace":"'"$NS"'","MetricName":"PagosIntentados"},"Period":300,"Stat":"Sum"},"ReturnData":false},
    {"Id":"e1","Expression":"IF(m2 > 0, 100 * m1 / m2, 0)","Label":"% pagos fallidos","ReturnData":true}
  ]' \
  --tags $(tags_kv alarmas critica)

# --- 4) ALTA: latencia de pagos ---------------------------------------------
# SLO p95 <= 2 s. Se alarma si el PROMEDIO supera 2.000 ms: si el promedio ya
# pasa 2 s, el p95 está muy por encima. 3 de 3 minutos.
aws cloudwatch put-metric-alarm "${COMUNES[@]}" \
  --alarm-name "AndysMotors-ALTA-Pagos-LatenciaSobreSLO" \
  --alarm-description "Latencia promedio de pagos sobre 2 s (SLO p95 2 s, SLA 3 s). Revisar proveedor externo y base de datos." \
  --metric-name LatenciaPagosMs --statistic Average --period 60 \
  --evaluation-periods 3 --datapoints-to-alarm 3 \
  --threshold 2000 --comparison-operator GreaterThanThreshold \
  --tags $(tags_kv alarmas alta)

aws cloudwatch describe-alarms --alarm-name-prefix AndysMotors \
  --query 'MetricAlarms[].{alarma:AlarmName,estado:StateValue,umbral:Threshold}' --output table
