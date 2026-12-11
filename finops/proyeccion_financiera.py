#!/usr/bin/env python3
"""
Proyección financiera de la observabilidad de Andys Motors (AC-7, EFT ADY1103).

Compara el COSTO anual de la plataforma de observabilidad propuesta con las
PÉRDIDAS EVITABLES si el incidente INC-2026-1114 se repitiera, usando los
parámetros económicos de la sección 4 del post-mortem.

Uso:
    python3 finops/proyeccion_financiera.py            # imprime el informe
    python3 finops/proyeccion_financiera.py --md out.md # además lo guarda en Markdown

Todos los supuestos están en las constantes de abajo: cambiar un número y volver
a ejecutar recalcula todo (por ejemplo, el volumen real de logs que muestre la
métrica AWS/Logs IncomingBytes del Learner Lab).
"""
import argparse

# ---------------------------------------------------------------------------
# 1. Parámetros del post-mortem (sección 4.2 y 4.3)
# ---------------------------------------------------------------------------
USD_CLP = 950
MARGEN = 1_332_000                       # 9% de CLP 14.800.000
VALOR_AGENDA = round(MARGEN * 0.21)      # 279.720
VALOR_OPORTUNIDAD = round(MARGEN * 0.14) # 186.480
VALOR_RESERVA = round(MARGEN * 0.85)     # 1.132.200

# Pérdidas reales del incidente (sección 4.3) y la duración de cada falla (min)
PERDIDA_AGENDA = 272 * VALOR_AGENDA            # 76.083.840  (10:12-14:50)
PERDIDA_CRM = 65 * VALOR_OPORTUNIDAD           # 12.121.200  (12:10-14:35)
PERDIDA_PAGOS = 47 * VALOR_RESERVA             # 53.213.400  (11:40-14:20)
DURACION = {"agenda": 278, "crm": 145, "pagos": 160}

SALA_CRISIS = 825_000
RECONTACTO_CALLCENTER = 1_900_000
COMPENSACIONES = 214 * 50_000                  # 10.700.000
IMPACTO_TOTAL_REAL = (PERDIDA_AGENDA + PERDIDA_CRM + PERDIDA_PAGOS
                      + SALA_CRISIS + RECONTACTO_CALLCENTER + COMPENSACIONES)

# ---------------------------------------------------------------------------
# 2. Costo mensual de la observabilidad en producción (USD, us-east-1,
#    precios on-demand públicos de AWS, dic-2026)
# ---------------------------------------------------------------------------
HORAS_MES = 730
COSTOS_AWS_USD = {
    # Instancia DEDICADA al monitoreo en producción (Prometheus + Grafana):
    # separa el dominio de falla (si la app cae, el monitoreo sigue vivo).
    "EC2 t3.medium monitoreo (0,0416 USD/h x 730 h)": 0.0416 * HORAS_MES,
    "EBS gp3 30 GiB (0,08 USD/GB-mes)": 30 * 0.08,
    # Supuesto: 20 GB/mes de logs JSON de las 6 plataformas. Ajustar con
    # AWS/Logs IncomingBytes. Tarifa de ingesta Standard: 0,50 USD/GB.
    "CloudWatch Logs ingesta (20 GB x 0,50 USD)": 20 * 0.50,
    # Retención de 30 días => se almacenan ~20 GB en régimen (0,03 USD/GB-mes)
    "CloudWatch Logs almacenamiento (20 GB x 0,03 USD)": 20 * 0.03,
    # 8 métricas personalizadas: 6 de filtros métricos (namespace AndysMotors)
    # + 2 del CloudWatch Agent (RAM y disco). 0,30 USD c/u al mes
    "Métricas personalizadas (8 x 0,30 USD)": 8 * 0.30,
    # 4 alarmas estándar que evalúan 5 métricas (la de pagos usa 2 en
    # Metric Math). 0,10 USD por métrica evaluada
    "Alarmas CloudWatch (5 métricas x 0,10 USD)": 5 * 0.10,
    "Dashboard CloudWatch unificado (1 x 3 USD)": 3.00,
    # Logs Insights: ~10 GB escaneados al mes en investigaciones (0,005 USD/GB)
    "Logs Insights (10 GB escaneados x 0,005 USD)": 10 * 0.005,
    # SNS: las primeras 1.000 notificaciones por correo al mes son gratuitas
    "Amazon SNS correo (capa gratuita)": 0.00,
}

# Costo humano (tarifa de referencia del post-mortem: CLP 25.000/h)
TARIFA_HORA = 25_000
HORAS_IMPLEMENTACION = 40      # una vez
HORAS_MANTENCION_MES = 4       # revisar umbrales, dashboards, parches

# ---------------------------------------------------------------------------
# 3. Escenarios de detección si el incidente se repite
#    ventana nueva = detección (alarma) + reconocimiento + mitigación
# ---------------------------------------------------------------------------
ESCENARIOS = {
    # MTTD por alarma de negocio ~3 min; MTTA 15 min (igual al post-mortem);
    # mitigación 30 min (rollback de Agenda, cancelar reporte, etc.)
    "Esperado": 3 + 15 + 30,
    # Peor caso: nadie mira el correo de inmediato y la mitigación es lenta
    "Conservador": 10 + 30 + 60,
    # Respuesta ágil con runbook preparado
    "Optimista": 3 + 5 + 15,
}


def clp(x: float, dec: int = 0) -> str:
    t = f"{x:,.{dec}f}".replace(",", "_").replace(".", ",").replace("_", ".")
    return "CLP " + t


def usd(x: float) -> str:
    return f"{x:,.2f}".replace(",", "_").replace(".", ",").replace("_", ".")


def calcular():
    aws_mes_usd = sum(COSTOS_AWS_USD.values())
    aws_anual_clp = aws_mes_usd * 12 * USD_CLP
    humano_anual = HORAS_MANTENCION_MES * 12 * TARIFA_HORA
    implementacion = HORAS_IMPLEMENTACION * TARIFA_HORA
    costo_anio1 = aws_anual_clp + humano_anual + implementacion

    resultados = {}
    for nombre, ventana in ESCENARIOS.items():
        f = {k: min(ventana, d) / d for k, d in DURACION.items()}
        ventas = (PERDIDA_AGENDA * f["agenda"] + PERDIDA_CRM * f["crm"]
                  + PERDIDA_PAGOS * f["pagos"])
        # Compensaciones y call center escalan con los agendamientos afectados;
        # la sala de crisis escala con la duración total del incidente.
        operativos = ((COMPENSACIONES + RECONTACTO_CALLCENTER) * f["agenda"]
                      + SALA_CRISIS * min(ventana, 278) / 278)
        total = ventas + operativos
        evitado = IMPACTO_TOTAL_REAL - total
        resultados[nombre] = {
            "ventana_min": ventana, "factores": f, "perdida": total,
            "evitado": evitado, "roi": (evitado - costo_anio1) / costo_anio1,
        }
    return aws_mes_usd, aws_anual_clp, humano_anual, implementacion, costo_anio1, resultados


def informe() -> str:
    aws_mes_usd, aws_anual_clp, humano, impl, anio1, res = calcular()
    l = []
    l.append("### Costo de la plataforma de observabilidad (producción)\n")
    l.append("| Componente | USD/mes |")
    l.append("|---|---:|")
    for k, v in COSTOS_AWS_USD.items():
        l.append(f"| {k} | {usd(v)} |")
    l.append(f"| **Total AWS** | **{usd(aws_mes_usd)}** |\n")
    l.append("| Concepto | CLP |")
    l.append("|---|---:|")
    l.append(f"| AWS anual ({usd(aws_mes_usd)} USD x 12 x {USD_CLP}) | {clp(aws_anual_clp)} |")
    l.append(f"| Mantención anual ({HORAS_MANTENCION_MES} h/mes x 12 x {clp(TARIFA_HORA)}) | {clp(humano)} |")
    l.append(f"| Implementación, una vez ({HORAS_IMPLEMENTACION} h x {clp(TARIFA_HORA)}) | {clp(impl)} |")
    l.append(f"| **Costo total año 1** | **{clp(anio1)}** |")
    l.append(f"| Costo AWS por minuto | {clp(aws_anual_clp / (365*24*60), 2)} |\n")
    l.append("### Pérdidas si INC-2026-1114 se repite\n")
    l.append(f"Impacto real sin observabilidad: **{clp(IMPACTO_TOTAL_REAL)}**.\n")
    l.append("| Escenario | Ventana de impacto | Pérdida con observabilidad | Pérdida evitada | ROI neto año 1 |")
    l.append("|---|---:|---:|---:|---:|")
    for n, r in res.items():
        l.append(f"| {n} | {r['ventana_min']} min | {clp(r['perdida'])} | "
                 f"**{clp(r['evitado'])}** | {r['roi']:.0f} veces |")
    pe = anio1 / VALOR_AGENDA
    l.append(f"\n**Punto de equilibrio:** el costo del año 1 se paga con evitar "
             f"**{pe:.0f} agendamientos perdidos** en todo el año "
             f"(o {str(round(anio1 / VALOR_RESERVA, 1)).replace(".", ",")} reservas pagadas).")
    perdida_min = PERDIDA_AGENDA / DURACION["agenda"]
    l.append(f"\n**Comparación por minuto:** durante el incidente solo la Agenda "
             f"perdía {clp(perdida_min)}/min; la observabilidad cuesta "
             f"{clp(aws_anual_clp / (365*24*60), 2)}/min en AWS.")
    return "\n".join(l)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--md", help="Ruta para guardar el informe en Markdown")
    a = p.parse_args()
    txt = informe()
    print(txt)
    if a.md:
        with open(a.md, "w", encoding="utf-8") as f:
            f.write(txt + "\n")
