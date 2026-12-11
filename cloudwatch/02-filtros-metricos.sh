#!/usr/bin/env bash
# =============================================================================
#  Filtros métricos: convierten eventos de los logs JSON en MÉTRICAS
#  PERSONALIZADAS del namespace AndysMotors (IL 3.2).
#  IMPORTANTE: un filtro solo cuenta eventos que llegan DESPUÉS de crearlo.
#  Ejecutar ANTES de lanzar simular_incidente.py.
# =============================================================================
set -euo pipefail
cd "$(dirname "$0")" && source ./00-variables.sh

filtro() {  # $1 nombre  $2 patrón  $3 métrica  $4 valor  $5 unidad  $6 defaultValue(opcional)
  local t="metricName=$3,metricNamespace=$NS,metricValue=$4,unit=$5"
  [[ -n "${6:-}" ]] && t="$t,defaultValue=$6"
  aws logs put-metric-filter --log-group-name "$LOG_GROUP" \
    --filter-name "$1" --filter-pattern "$2" --metric-transformations "$t"
  echo "  filtro $1 -> $NS/$3"
}

# 1) AC-5: la señal que nadie leía el 14-nov. Cada agendamiento respondido con
#    201 pero NO guardado. defaultValue=0 => en minutos sin eventos la métrica
#    vale 0 (y no "sin datos"), así la alarma vuelve a OK sola.
filtro "agenda-descartados" \
  '{ $.mensaje = "agendamiento descartado sin persistir" }' \
  "AgendamientosDescartados" 1 Count 0

# 2) Oportunidades del CRM creadas sin cliente (escenario crm_huerfano)
filtro "crm-oportunidades-sin-cliente" \
  '{ $.mensaje = "oportunidad creada sin cliente asociado" }' \
  "OportunidadesSinCliente" 1 Count 0

# 3) Denominador: todos los pagos intentados (POST /api/pagos atendidos)
filtro "pagos-intentados" \
  '{ $.servicio = "pagos" && $.mensaje = "peticion atendida" && $.metodo = "POST" && $.ruta = "/api/pagos" }' \
  "PagosIntentados" 1 Count 0

# 4) Numerador: pagos con respuesta >= 400 (402 rechazado, 502 error)
filtro "pagos-fallidos" \
  '{ $.servicio = "pagos" && $.mensaje = "peticion atendida" && $.metodo = "POST" && $.ruta = "/api/pagos" && $.status >= 400 }' \
  "PagosFallidos" 1 Count 0

# 5) Latencia de cada pago en ms: el VALOR de la métrica es el campo duracion_ms
#    (sin defaultValue: un 0 falso bajaría el promedio)
filtro "pagos-latencia-ms" \
  '{ $.servicio = "pagos" && $.mensaje = "peticion atendida" && $.metodo = "POST" && $.ruta = "/api/pagos" }' \
  "LatenciaPagosMs" '$.duracion_ms' Milliseconds

# 6) Todos los errores de aplicación de las 6 plataformas (timeouts, proveedor,
#    fallas de BD). Termómetro general en el dashboard unificado.
filtro "errores-aplicacion" \
  '{ $.nivel = "error" }' \
  "ErroresAplicacion" 1 Count 0

aws logs describe-metric-filters --log-group-name "$LOG_GROUP" \
  --query 'metricFilters[].{filtro:filterName,metrica:metricTransformations[0].metricName}' --output table
