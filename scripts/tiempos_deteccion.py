#!/usr/bin/env python3
"""
Calcula cuánto tardó la solución en DETECTAR cada falla de la simulación,
cruzando la bitácora de simular_incidente.py con:
  - las alertas de Prometheus (serie ALERTS, vía API HTTP), y
  - el historial de alarmas de CloudWatch (evidencias/aws/alarmas_historial.json,
    generado por cloudwatch/06-recolectar-evidencias.sh).

Uso (en la EC2, al terminar la simulación):
    python3 scripts/tiempos_deteccion.py evidencias/bitacora_incidente_*.csv \
        --prometheus http://localhost:9090 \
        --cloudwatch evidencias/aws/alarmas_historial.json \
        --md evidencias/tiempos_deteccion.md

Compara contra el MTTD del post-mortem: 3 h 08 min (188 min) y 0 alertas.
"""
import argparse, csv, json, urllib.parse, urllib.request
from datetime import datetime, timedelta, timezone

# Falla -> (alerta de Prometheus, alarma de CloudWatch que debería detectarla)
MAPA = {
    "agenda_silenciosa": ("AgendaNoPersisteAgendamientos", "AndysMotors-CRITICA-Agenda-AgendamientosNoGuardados"),
    "db_lenta":          ("LatenciaP95SobreSLO", None),
    "gateway_lento":     ("ProveedorPagosLento", "AndysMotors-ALTA-Pagos-LatenciaSobreSLO"),
    "crm_huerfano":      ("CRMOportunidadesSinCliente", "AndysMotors-CRITICA-CRM-OportunidadesSinCliente"),
    "gateway_rechazos":  ("PagosFallidosSobreNormal", "AndysMotors-CRITICA-Pagos-TasaFallidos"),
}


# Cómo se detectó cada falla en el incidente real (post-mortem)
POSTMORTEM = {
    "agenda_silenciosa": "3 h 08 min, por reclamo de una sucursal",
    "db_lenta": "nunca alertó (CPU RDS 71 %)",
    "gateway_lento": "ticket P3 manual, sin escalar",
    "crm_huerfano": "nunca alertó",
    "gateway_rechazos": "nunca alertó",
}


def utc(s):
    return datetime.fromisoformat(s.replace("Z", "+00:00")).astimezone(timezone.utc)


def primer_disparo_prometheus(base, alerta, desde, hasta):
    """Primer instante >= desde en que la alerta está en firing. None si nunca."""
    q = f'max(ALERTS{{alertname="{alerta}", alertstate="firing"}})'
    params = urllib.parse.urlencode({"query": q, "start": desde.timestamp(),
                                     "end": hasta.timestamp(), "step": "15"})
    with urllib.request.urlopen(f"{base}/api/v1/query_range?{params}", timeout=30) as r:
        datos = json.load(r)["data"]["result"]
    if not datos:
        return None
    marcas = sorted(float(ts) for ts, v in datos[0]["values"] if float(v) > 0)
    return datetime.fromtimestamp(marcas[0], timezone.utc) if marcas else None


def primer_alarm_cloudwatch(historial, alarma, desde):
    tiempos = []
    for it in historial.get("AlarmHistoryItems", []):
        if it["AlarmName"] != alarma:
            continue
        datos = json.loads(it.get("HistoryData", "{}"))
        if datos.get("newState", {}).get("stateValue") == "ALARM":
            ts = utc(it["Timestamp"])
            if ts >= desde:
                tiempos.append(ts)
    return min(tiempos) if tiempos else None


def fmt(delta):
    if delta is None:
        return "no detectó"
    s = int(delta.total_seconds())
    return f"{s // 60} min {s % 60:02d} s"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("bitacora")
    ap.add_argument("--prometheus", default="http://localhost:9090")
    ap.add_argument("--cloudwatch", help="JSON de describe-alarm-history")
    ap.add_argument("--md", help="Guardar tabla en Markdown")
    a = ap.parse_args()

    filas = list(csv.DictReader(open(a.bitacora, encoding="utf-8")))
    eventos = [f for f in filas if f.get("tipo") == "escenario" and f.get("accion") == "ON"]
    historial = json.load(open(a.cloudwatch)) if a.cloudwatch else {}

    salida = ["| Falla | Encendida (hora local) | Hora del incidente | Detección Prometheus | Detección CloudWatch + SNS | Post-mortem |",
              "|---|---|---|---|---|---|"]
    for ev in eventos:
        esc = ev["escenario"]
        if esc not in MAPA:
            continue
        inicio = utc(ev["hora_real_utc"])
        prom_alerta, cw_alarma = MAPA[esc]
        try:
            tp = primer_disparo_prometheus(a.prometheus, prom_alerta, inicio, inicio + timedelta(hours=2))
            dp = fmt(tp - inicio) if tp else "no detectó"
            if tp and (tp - inicio).total_seconds() < 20:
                dp += " (ya activa por una falla previa)"
        except Exception as e:  # Prometheus no accesible
            dp = f"sin datos ({e.__class__.__name__})"
        if cw_alarma:
            tc = primer_alarm_cloudwatch(historial, cw_alarma, inicio) if historial else None
            dc = fmt(tc - inicio) if tc else ("no detectó" if historial else "sin historial")
        else:
            dc = "no aplica (cubierta por Prometheus)"
        salida.append(f"| `{esc}` | {ev['hora_real_local']} | {ev['hora_incidente']} | "
                      f"{prom_alerta}: **{dp}** | {cw_alarma or '-'}: **{dc}** | {POSTMORTEM[esc]} |")

    txt = "\n".join(salida)
    print(txt)
    if a.md:
        open(a.md, "w", encoding="utf-8").write(txt + "\n")


if __name__ == "__main__":
    main()
