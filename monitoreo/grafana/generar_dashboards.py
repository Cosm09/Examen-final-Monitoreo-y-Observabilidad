#!/usr/bin/env python3
"""
Genera los 3 dashboards de Grafana de Andys Motors como JSON (dashboards como
código). Ejecutar desde la raíz del repo:

    python3 monitoreo/grafana/generar_dashboards.py

Escribe en monitoreo/grafana/dashboards/. Se versiona el generador Y los JSON:
el generador garantiza que los 3 tableros compartan colores, unidades y
umbrales derivados de los mismos SLO.
"""
import json
import pathlib

SALIDA = pathlib.Path(__file__).parent / "dashboards"
PROM = {"type": "prometheus", "uid": "prometheus"}
CW = {"type": "cloudwatch", "uid": "cloudwatch"}

# Paleta de semáforo común a los 3 dashboards
VERDE, AMARILLO, ROJO, AZUL = "green", "#EAB839", "red", "blue"
CLP = "currency:CLP "        # unidad de Grafana: "CLP 274K", "CLP 2.1B" (escala automática)


def umbrales(*pasos):
    """pasos = (color, valor), el primero con valor None (base)."""
    return {"mode": "absolute",
            "steps": [{"color": c, "value": v} for c, v in pasos]}


def t(expr, leyenda="", ref="A", instant=False):
    return {"refId": ref, "datasource": PROM, "expr": expr,
            "legendFormat": leyenda, "instant": instant, "range": not instant}


_id = [0]


def panel(tipo, titulo, desc, pos, targets, unidad=None, thr=None,
          minimo=None, maximo=None, decimales=None, custom=None,
          opciones=None, overrides=None, color_mode=None, ds=PROM):
    _id[0] += 1
    defaults = {"color": {"mode": color_mode or ("thresholds" if thr else "palette-classic")}}
    if unidad: defaults["unit"] = unidad
    if thr: defaults["thresholds"] = thr
    if minimo is not None: defaults["min"] = minimo
    if maximo is not None: defaults["max"] = maximo
    if decimales is not None: defaults["decimals"] = decimales
    if custom: defaults["custom"] = custom
    return {"id": _id[0], "type": tipo, "title": titulo, "description": desc,
            "datasource": ds,
            "gridPos": dict(zip(("x", "y", "w", "h"), pos)),
            "targets": targets,
            "fieldConfig": {"defaults": defaults, "overrides": overrides or []},
            "options": opciones or {}}


def serie_tiempo(titulo, desc, pos, targets, unidad, eje, thr=None,
                 estilo_umbral="line+area", apilado=False, **kw):
    custom = {"axisLabel": eje, "drawStyle": "line", "lineWidth": 2,
              "fillOpacity": 15 if apilado else 8, "showPoints": "never",
              "spanNulls": True,
              "stacking": {"mode": "normal" if apilado else "none"},
              "thresholdsStyle": {"mode": estilo_umbral if thr else "off"}}
    op = {"legend": {"displayMode": "table", "placement": "bottom",
                     "calcs": ["lastNotNull", "max"]},
          "tooltip": {"mode": "multi", "sort": "desc"}}
    return panel("timeseries", titulo, desc, pos, targets, unidad, thr,
                 custom=custom, opciones=op, color_mode="palette-classic", **kw)


def stat(titulo, desc, pos, targets, unidad, thr, texto="value_and_name", **kw):
    op = {"reduceOptions": {"calcs": ["lastNotNull"], "fields": "", "values": False},
          "colorMode": "background", "graphMode": "area", "justifyMode": "center",
          "textMode": texto, "orientation": "auto"}
    return panel("stat", titulo, desc, pos, targets, unidad, thr, opciones=op, **kw)


def gauge(titulo, desc, pos, targets, unidad, thr, minimo, maximo, **kw):
    op = {"reduceOptions": {"calcs": ["lastNotNull"], "fields": "", "values": False},
          "showThresholdMarkers": True, "showThresholdLabels": True}
    return panel("gauge", titulo, desc, pos, targets, unidad, thr,
                 minimo=minimo, maximo=maximo, opciones=op, **kw)


def bargauge(titulo, desc, pos, targets, unidad, thr, minimo=None, maximo=None, **kw):
    op = {"reduceOptions": {"calcs": ["lastNotNull"], "fields": "", "values": False},
          "orientation": "horizontal", "displayMode": "basic",
          "showUnfilled": True, "valueMode": "color", "namePlacement": "top"}
    return panel("bargauge", titulo, desc, pos, targets, unidad, thr,
                 minimo=minimo, maximo=maximo, opciones=op, **kw)


def fila(titulo, y):
    _id[0] += 1
    return {"id": _id[0], "type": "row", "title": titulo, "collapsed": False,
            "gridPos": {"x": 0, "y": y, "w": 24, "h": 1}, "panels": []}


def dashboard(uid, titulo, desc, tags, paneles, refresco="10s"):
    return {
        "uid": uid, "title": titulo, "description": desc, "tags": tags,
        "timezone": "America/Santiago", "editable": True,
        "graphTooltip": 1,                     # cursor compartido entre paneles
        "refresh": refresco,
        "time": {"from": "now-1h", "to": "now"},
        "timepicker": {"refresh_intervals": ["5s", "10s", "30s", "1m", "5m"]},
        "schemaVersion": 39, "version": 1,
        "annotations": {"list": [{
            # Marca en TODOS los gráficos el momento en que una alerta se
            # dispara: se ve la falla y la detección en la misma línea de tiempo.
            "name": "Alertas disparadas", "enable": False, "iconColor": "red",
            "datasource": PROM,
            "expr": 'ALERTS{alertstate="firing", severidad=~"critica|alta"}',
            "step": "15s", "titleFormat": "{{alertname}}",
            "textFormat": "{{servicio}}{{plataforma}}", "useValueForTime": False}]},
        "templating": {"list": []},
        "panels": paneles,
    }


# =============================================================================
# 1. INFRAESTRUCTURA  (audiencia técnica: jerga SRE, unidades técnicas)
# =============================================================================
def infraestructura():
    _id[0] = 0
    slo_lat = umbrales((VERDE, None), (AMARILLO, 2), (ROJO, 3))      # SLO 2 s / SLA 3 s
    slo_disp = umbrales((ROJO, None), (AMARILLO, 0.99), (VERDE, 0.995))
    cpu = umbrales((VERDE, None), (AMARILLO, 70), (ROJO, 85))
    p = []
    p.append(fila("Host EC2 (node_exporter)", 0))
    p.append(gauge("CPU EC2 (%)", "Uso de CPU de la instancia = 100 - % idle promedio de todos los núcleos. Aviso 70 %, crítico 85 %.",
                   (0, 1, 4, 6), [t('100 * (1 - avg(rate(node_cpu_seconds_total{mode="idle"}[$__rate_interval])))', "CPU")],
                   "percent", cpu, 0, 100, decimales=1))
    p.append(gauge("Memoria usada EC2 (%)", "1 - MemAvailable/MemTotal. Con 11 contenedores en 4 GiB, sobre 90 % hay riesgo de OOM.",
                   (4, 1, 4, 6), [t("100 * (1 - node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)", "RAM")],
                   "percent", umbrales((VERDE, None), (AMARILLO, 80), (ROJO, 90)), 0, 100, decimales=1))
    p.append(gauge("Disco raíz usado (%)", "Uso del volumen EBS raíz. Logs + TSDB de Prometheus crecen con el tiempo.",
                   (8, 1, 4, 6), [t('100 * (1 - node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"})', "Disco")],
                   "percent", umbrales((VERDE, None), (AMARILLO, 75), (ROJO, 90)), 0, 100, decimales=1))
    p.append(stat("Targets UP", "Cantidad de endpoints /metrics que Prometheus logra leer (up == 1) sobre el total.",
                  (12, 1, 4, 6), [t("count(up == 1)", "UP", instant=True), t("count(up)", "Total", "B", instant=True)],
                  "none", umbrales((ROJO, None), (VERDE, 9))))
    p.append(stat("Alertas activas", "Alertas de Prometheus en estado firing (críticas y altas).",
                  (16, 1, 4, 6), [t('count(ALERTS{alertstate="firing", severidad=~"critica|alta"}) or vector(0)', "Alertas", instant=True)],
                  "none", umbrales((VERDE, None), (AMARILLO, 1), (ROJO, 2)), texto="value"))
    p.append(serie_tiempo("Red EC2 (bytes/s)", "Tráfico de red de la interfaz principal de la EC2, entrada y salida.",
                          (20, 1, 4, 6),
                          [t('sum(rate(node_network_receive_bytes_total{device!~"lo|veth.*|docker.*|br-.*"}[$__rate_interval]))', "RX"),
                           t('-sum(rate(node_network_transmit_bytes_total{device!~"lo|veth.*|docker.*|br-.*"}[$__rate_interval]))', "TX", "B")],
                          "Bps", "Bytes por segundo"))

    p.append(fila("SLI técnicos por plataforma (RED)", 7))
    p.append(serie_tiempo("Latencia p95 por plataforma (s)  -  SLO 2 s / SLA 3 s",
                          "PromQL #1: histogram_quantile(0.95, sum by (servicio, le)(rate(http_request_duration_seconds_bucket[5m]))). Amarillo = sobre SLO, rojo = sobre SLA. Detecta db_lenta y gateway_lento.",
                          (0, 8, 12, 9), [t("andys:latencia_p95:segundos5m", "{{servicio}}")],
                          "s", "Segundos (p95)", slo_lat, minimo=0))
    p.append(bargauge("Disponibilidad por plataforma (no-5xx)  -  SLO 99,5 %",
                      "PromQL #2: respuestas no-5xx / totales en 5 min, por plataforma. Rojo bajo 99 % (SLA), amarillo bajo 99,5 % (SLO).",
                      (12, 8, 12, 9), [t("andys:disponibilidad:ratio_rate5m", "{{servicio}}", instant=True)],
                      "percentunit", slo_disp, 0.9, 1, decimales=2))
    p.append(serie_tiempo("Latencia p95 de dependencias (s)",
                          "PromQL #3: p95 de las llamadas SALIENTES por destino. Aísla al proveedor externo de pagos: si sube aquí y la CPU no, el problema es el tercero.",
                          (0, 17, 12, 8), [t("andys:dependencia_latencia_p95:segundos5m", "{{destino}}")],
                          "s", "Segundos (p95)", umbrales((VERDE, None), (AMARILLO, 1.5), (ROJO, 3)), minimo=0))
    p.append(serie_tiempo("Respuestas de error por plataforma (req/s)",
                          "Tasa de respuestas 4xx y 5xx por plataforma y código. El 402 de Pagos son rechazos del proveedor.",
                          (12, 17, 12, 8),
                          [t('sum by (servicio, status_code) (rate(http_requests_total{job="andys-plataformas", status_code=~"4..|5..", route!~"/metrics|/health"}[$__rate_interval]))', "{{servicio}} {{status_code}}")],
                          "reqps", "Peticiones por segundo", apilado=True))

    p.append(fila("Tráfico, borde y estado de scrape", 25))
    p.append(serie_tiempo("Tasa de peticiones por plataforma (req/s)", "Throughput de clientes (sin /metrics ni /health).",
                          (0, 26, 8, 8), [t("andys:http_peticiones:rate5m", "{{servicio}}")], "reqps", "Peticiones por segundo"))
    p.append(serie_tiempo("HAProxy: respuestas por backend y clase", "Vista del balanceador. Durante el incidente estaba 'en verde': compararla con el dashboard de Negocio.",
                          (8, 26, 8, 8), [t('sum by (proxy, code) (rate(haproxy_backend_http_responses_total{code=~"2xx|4xx|5xx"}[$__rate_interval]))', "{{proxy}} {{code}}")],
                          "reqps", "Respuestas por segundo"))
    p.append(panel("state-timeline", "Estado de scrape por target (up)",
                   "1 = Prometheus lee el /metrics del target; 0 = caído. Útil para descartar que la 'falla' sea del monitoreo.",
                   (16, 26, 8, 8), [t("up", "{{job}} {{instance}}")], None,
                   umbrales((ROJO, None), (VERDE, 1)),
                   opciones={"showValue": "never", "mergeValues": True, "rowHeight": 0.8,
                             "legend": {"showLegend": False}},
                   custom={"fillOpacity": 80, "lineWidth": 0},
                   overrides=[]) | {"fieldConfig": {"defaults": {
                       "color": {"mode": "thresholds"}, "thresholds": umbrales((ROJO, None), (VERDE, 1)),
                       "mappings": [{"type": "value", "options": {"0": {"text": "CAÍDO"}, "1": {"text": "UP"}}}]},
                       "overrides": []}})
    return dashboard("andys-infra", "Andys Motors · 1 · Infraestructura",
                     "Salud técnica de la EC2 y SLI RED por plataforma. Audiencia: equipo técnico / SRE.",
                     ["andys-motors", "infraestructura", "eft"], p)


# =============================================================================
# 2. NEGOCIO  (audiencia gerencia comercial: lenguaje ejecutivo, sin jerga)
# =============================================================================
def negocio():
    _id[0] = 0
    exito = umbrales((ROJO, None), (AMARILLO, 0.98), (VERDE, 0.99))   # SLA 98 / SLO 99
    p = []
    p.append(fila("Visitas agendadas por clientes en el sitio web", 0))
    p.append(stat("¿Se están guardando las visitas que agendan los clientes?",
                  "Porcentaje de visitas agendadas que quedaron realmente registradas. Meta 99 % o más. Bajo 98 % se incumple el compromiso con los clientes.",
                  (0, 1, 6, 8), [t("andys:agenda_exito:ratio_rate5m", "Visitas registradas")],
                  "percentunit", exito, texto="value", decimales=1))
    p.append(serie_tiempo("Visitas pedidas vs. visitas registradas (por minuto)",
                          "Si las dos líneas se separan, hay clientes que creen tener una visita que la sucursal no ve. Esa brecha es la falla del 14 de noviembre.",
                          (6, 1, 12, 8),
                          [t("andys:agendamientos_solicitados:rate5m * 60", "Pedidas por los clientes"),
                           t("andys:agendamientos_confirmados:rate5m * 60", "Registradas en el sistema", "B")],
                          "short", "Visitas por minuto", minimo=0,
                          overrides=[{"matcher": {"id": "byName", "options": "Registradas en el sistema"},
                                      "properties": [{"id": "color", "value": {"mode": "fixed", "fixedColor": "green"}}]},
                                     {"matcher": {"id": "byName", "options": "Pedidas por los clientes"},
                                      "properties": [{"id": "color", "value": {"mode": "fixed", "fixedColor": "blue"}}]}]))
    p.append(bargauge("Visitas NO registradas por sucursal (período)",
                      "Clientes que recibieron confirmación pero no existen en la agenda de la sucursal, en el rango de tiempo elegido.",
                      (18, 1, 6, 8),
                      [t("clamp_min(sum by (sucursal) (increase(agendamientos_solicitados_total[$__range])) - "
                         "(sum by (sucursal) (increase(agendamientos_confirmados_total[$__range])) or "
                         "0 * sum by (sucursal) (increase(agendamientos_solicitados_total[$__range]))), 0)",
                         "{{sucursal}}", instant=True)],
                      "short", umbrales((VERDE, None), (AMARILLO, 1), (ROJO, 5)), minimo=0, decimales=0))

    p.append(fila("Oportunidades comerciales (CRM)", 9))
    p.append(gauge("Oportunidades con cliente asignado (%)",
                   "Porcentaje de oportunidades que el vendedor sí puede ver asociadas a su cliente. Debe ser 100 %.",
                   (0, 10, 6, 8), [t("andys:crm_vinculacion:ratio_rate5m", "Con cliente")],
                   "percentunit", umbrales((ROJO, None), (AMARILLO, 0.95), (VERDE, 0.99)), 0, 1, decimales=1))
    p.append(serie_tiempo("Oportunidades creadas vs. con cliente (por minuto)",
                          "Cuando la línea verde cae y la azul sigue, los vendedores dejan de ver a sus clientes.",
                          (6, 10, 18, 8),
                          [t("sum(rate(oportunidades_creadas_total[$__rate_interval])) * 60", "Creadas"),
                           t("(sum(rate(oportunidades_vinculadas_total[$__rate_interval])) or vector(0)) * 60", "Con cliente asignado", "B")],
                          "short", "Oportunidades por minuto", minimo=0,
                          overrides=[{"matcher": {"id": "byName", "options": "Con cliente asignado"},
                                      "properties": [{"id": "color", "value": {"mode": "fixed", "fixedColor": "green"}}]},
                                     {"matcher": {"id": "byName", "options": "Creadas"},
                                      "properties": [{"id": "color", "value": {"mode": "fixed", "fixedColor": "blue"}}]}]))

    p.append(fila("Pagos de reservas y pies", 18))
    p.append(stat("Pagos rechazados o con error (%)",
                  "Lo normal del rubro es 4 %. Sobre 6 % hay que mirar; sobre 10 % el proveedor está fallando y se pierden reservas.",
                  (0, 19, 6, 8), [t("andys:pagos_fallidos:ratio_rate5m", "Pagos fallidos")],
                  "percentunit", umbrales((VERDE, None), (AMARILLO, 0.06), (ROJO, 0.10)), texto="value", decimales=1))
    p.append(panel("piechart", "Resultado de los pagos en el período",
                   "Distribución de los pagos intentados: aprobados, rechazados por el proveedor y con error técnico.",
                   (6, 19, 6, 8), [t("sum by (resultado) (increase(pagos_total[$__range]))", "{{resultado}}", instant=True)],
                   "short", decimales=0,
                   opciones={"reduceOptions": {"calcs": ["lastNotNull"], "fields": "", "values": False},
                             "pieType": "donut", "displayLabels": ["percent"],
                             "legend": {"displayMode": "table", "placement": "right", "values": ["value", "percent"]}},
                   overrides=[{"matcher": {"id": "byName", "options": n},
                               "properties": [{"id": "color", "value": {"mode": "fixed", "fixedColor": c}}]}
                              for n, c in (("aprobado", "green"), ("rechazado", "orange"), ("error", "red"))]))
    p.append(serie_tiempo("Dinero cobrado por minuto (CLP)",
                          "Monto de pagos aprobados por minuto. Una caída aquí, sin caída de clientes, indica problemas en el cobro.",
                          (12, 19, 8, 8), [t("andys:monto_aprobado_clp:rate1m", "Monto aprobado")],
                          CLP, "CLP por minuto", minimo=0))
    p.append(stat("Cobrado en el período", "Suma del monto aprobado en el rango de tiempo seleccionado.",
                  (20, 19, 4, 8), [t("sum(increase(monto_transado_clp_total[$__range]))", "Cobrado", instant=True)],
                  CLP, umbrales((AZUL, None)), texto="value", decimales=0))
    return dashboard("andys-negocio", "Andys Motors · 2 · Negocio",
                     "¿Se están concretando visitas, oportunidades y pagos? Audiencia: gerencia comercial.",
                     ["andys-motors", "negocio", "eft"], p)


# =============================================================================
# 3. COSTOS Y PÉRDIDAS  (audiencia gerencia general y finanzas)
# =============================================================================
AGENDA_ACUM = ("clamp_min(sum(increase(agendamientos_solicitados_total[$__range])) - "
               "(sum(increase(agendamientos_confirmados_total[$__range])) or vector(0)), 0) * 279720")
CRM_ACUM = ("clamp_min(sum(increase(oportunidades_creadas_total[$__range])) - "
            "(sum(increase(oportunidades_vinculadas_total[$__range])) or vector(0)), 0) * 186480")
PAGOS_ACUM = ("clamp_min((sum(increase(pagos_total{resultado!=\"aprobado\"}[$__range])) or vector(0)) - "
              "0.04 * sum(increase(pagos_total[$__range])), 0) * 0.22 * 1132200")


def costos():
    _id[0] = 0
    perdida_min = umbrales((VERDE, None), (AMARILLO, 20000), (ROJO, 100000))
    p = []
    p.append(fila("¿Cuánto dinero estamos perdiendo ahora?", 0))
    p.append(stat("Pérdida estimada AHORA (CLP por minuto)",
                  "Ventas esperadas que se pierden cada minuto por visitas no registradas, oportunidades sin cliente y pagos fallidos sobre lo normal. Valores del post-mortem (sección 4.2).",
                  (0, 1, 8, 8), [t("andys:perdida_total_clp:rate1m", "Pérdida por minuto")],
                  CLP, perdida_min, texto="value", decimales=0))
    p.append(stat("Pérdida acumulada en el período (CLP)",
                  "Total perdido en el rango de tiempo elegido (arriba a la derecha).",
                  (8, 1, 8, 8), [t(f"({AGENDA_ACUM}) + ({CRM_ACUM}) + ({PAGOS_ACUM})", "Pérdida acumulada", instant=True)],
                  CLP, umbrales((VERDE, None), (AMARILLO, 1000000), (ROJO, 5000000)), texto="value", decimales=0))
    p.append(stat("Costo de observar (AWS, CLP por minuto)",
                  "Costo proyectado de la plataforma de observabilidad en AWS: 49,32 USD/mes = CLP 46.854/mes = ~CLP 1/min. Fuente: finops/proyeccion_financiera.py.",
                  (16, 1, 8, 8), [t("andys:costo_observabilidad_aws_clp:rate1m", "Costo por minuto")],
                  CLP, umbrales((AZUL, None)), texto="value", decimales=2))

    p.append(fila("¿Dónde se pierde y cuánto cuesta evitarlo?", 9))
    p.append(serie_tiempo("Pérdida por minuto según causa vs. costo de observar (CLP/min)",
                          "Áreas apiladas = pérdida por causa. Línea punteada = lo que cuesta la observabilidad por minuto. La diferencia de escala es el argumento de inversión.",
                          (0, 10, 16, 10),
                          [t("andys:perdida_agenda_clp:rate1m", "Visitas no registradas"),
                           t("andys:perdida_crm_clp:rate1m", "Oportunidades sin cliente", "B"),
                           t("andys:perdida_pagos_clp:rate1m", "Pagos fallidos sobre lo normal", "C"),
                           t("andys:costo_observabilidad_aws_clp:rate1m", "Costo de observabilidad (AWS)", "D")],
                          CLP, "CLP por minuto", perdida_min, estilo_umbral="dashed", apilado=True, minimo=0,
                          overrides=[{"matcher": {"id": "byName", "options": "Costo de observabilidad (AWS)"},
                                      "properties": [{"id": "custom.stacking", "value": {"mode": "none"}},
                                                     {"id": "custom.lineStyle", "value": {"fill": "dash", "dash": [10, 10]}},
                                                     {"id": "custom.fillOpacity", "value": 0},
                                                     {"id": "color", "value": {"mode": "fixed", "fixedColor": "blue"}}]}]))
    p.append(bargauge("Pérdida acumulada por causa (CLP)",
                      "En qué proceso de negocio se concentró la pérdida en el período elegido.",
                      (16, 10, 8, 10),
                      [t(AGENDA_ACUM, "Visitas no registradas", instant=True),
                       t(CRM_ACUM, "Oportunidades sin cliente", "B", instant=True),
                       t(PAGOS_ACUM, "Pagos fallidos", "C", instant=True)],
                      CLP, umbrales((VERDE, None), (AMARILLO, 500000), (ROJO, 2000000)), minimo=0, decimales=0))

    p.append(fila("La inversión frente al incidente del 14 de noviembre", 20))
    p.append(stat("Costo mensual AWS de la observabilidad", "49,32 USD/mes proyectados (EC2, EBS, CloudWatch Logs, métricas, alarmas, dashboard).",
                  (0, 21, 6, 6), [t("andys:costo_observabilidad_aws_clp:mensual", "AWS/mes")],
                  CLP, umbrales((AZUL, None)), texto="value", decimales=0))
    p.append(stat("Costo total mensual (año 1)", "AWS + mantención (4 h/mes) + implementación (40 h) prorrateada en 12 meses.",
                  (6, 21, 6, 6), [t("andys:costo_observabilidad_total_clp:mensual", "Total/mes")],
                  CLP, umbrales((AZUL, None)), texto="value", decimales=0))
    p.append(stat("Minutos de falla que pagan 1 año de observabilidad",
                  "Costo total del año 1 / pérdida por minuto actual. Si es menor que 60, una hora de incidente ya pagó la plataforma completa del año.",
                  (12, 21, 6, 6),
                  [t("(andys:costo_observabilidad_total_clp:mensual * 12) / (andys:perdida_total_clp:rate1m > 0)", "Minutos")],
                  "m", umbrales((ROJO, None), (AMARILLO, 60), (VERDE, 600)), texto="value", decimales=1))
    _id[0] += 1
    p.append({"id": _id[0], "type": "timeseries", "title": "Ingesta de logs a CloudWatch (bytes) - motor del costo variable",
              "description": "Métrica AWS/Logs IncomingBytes del Log Group /andysmotors/plataformas. Cada GB ingerido cuesta 0,50 USD: es el componente que más crece con el tráfico.",
              "datasource": CW, "gridPos": {"x": 18, "y": 21, "w": 6, "h": 6},
              "targets": [{"refId": "A", "datasource": CW, "region": "default", "namespace": "AWS/Logs",
                           "metricName": "IncomingBytes", "dimensions": {"LogGroupName": "/andysmotors/plataformas"},
                           "statistic": "Sum", "period": "300", "matchExact": True,
                           "metricQueryType": 0, "metricEditorMode": 0, "queryMode": "Metrics", "id": "", "expression": "",
                           "label": "Bytes ingeridos (5 min)"}],
              "fieldConfig": {"defaults": {"unit": "bytes", "color": {"mode": "palette-classic"},
                                           "custom": {"axisLabel": "Bytes por 5 min", "drawStyle": "bars",
                                                      "fillOpacity": 60, "thresholdsStyle": {"mode": "off"}}},
                              "overrides": []},
              "options": {"legend": {"displayMode": "list", "placement": "bottom"}}})
    _id[0] += 1
    p.append({"id": _id[0], "type": "text", "title": "Referencia: impacto real del INC-2026-1114 (post-mortem)",
              "gridPos": {"x": 0, "y": 27, "w": 24, "h": 6},
              "options": {"mode": "markdown", "content":
                  "| Concepto | Sin observabilidad (real) | Con esta plataforma (escenario esperado, 48 min) |\n"
                  "|---|---:|---:|\n"
                  "| Detección | 3 h 08 min, por reclamo de una sucursal | ~3 min, por alarma automática |\n"
                  "| Impacto económico directo | **CLP 154.843.440** | **CLP 35.431.319** |\n"
                  "| Pérdida evitada | — | **CLP 119.412.121** |\n"
                  "| Costo de la observabilidad, año 1 | — | CLP 2.762.225 (AWS + personas) |\n\n"
                  "Punto de equilibrio: evitar **10 visitas perdidas en un año** paga la plataforma completa."}})
    return dashboard("andys-costos", "Andys Motors · 3 · Costos y Pérdidas",
                     "Pérdida en pesos en tiempo real y costo de la observabilidad. Audiencia: gerencia general y finanzas.",
                     ["andys-motors", "costos", "finops", "eft"], p)


if __name__ == "__main__":
    SALIDA.mkdir(exist_ok=True)
    for nombre, fn in (("01-infraestructura.json", infraestructura),
                       ("02-negocio.json", negocio),
                       ("03-costos-perdidas.json", costos)):
        (SALIDA / nombre).write_text(json.dumps(fn(), ensure_ascii=False, indent=2), encoding="utf-8")
        print("escrito", SALIDA / nombre)
