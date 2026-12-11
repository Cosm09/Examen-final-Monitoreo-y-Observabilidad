# Plan de mejora de observabilidad · Andys Motors · INC-2026-1114

**Evaluación Final Transversal · ADY1103 Monitoreo y Observabilidad**
**Rol:** Ingeniero de Observabilidad e Infraestructura
**Estudiante:** José Osorio
**Fecha:** diciembre de 2026

---

## Declaración de uso de Inteligencia Artificial

## Declaración de uso de Inteligencia Artificial

En el desarrollo de esta Evaluación Final Transversal se utilizaron herramientas de Inteligencia Artificial generativa como apoyo técnico y de documentación, manteniendo la supervisión, validación y ejecución bajo responsabilidad del estudiante.

| Herramienta | Propósito de uso |
|---|---|
| Claude (Anthropic) | Apoyo en el análisis de los requerimientos de la rúbrica, estructuración de la arquitectura propuesta y asistencia en la redacción de archivos de configuración (`prometheus.yml`, reglas de alerta y grabación, `docker-compose.yml`, scripts de AWS CLI y generación de dashboards como código), además de la revisión de estilo del informe técnico y guion de presentación. |
| Asistente de navegación asistido por IA | Apoyo operativo durante el despliegue y validación de los componentes en el entorno de laboratorio de AWS Learner Lab (cuenta `5602-8255-8378`) y recopilación ordenada de evidencias visuales durante la simulación del incidente. |

**Ejemplos de instrucciones (prompts) empleadas como referencia:**

1. *"Analiza las instrucciones y la rúbrica de la Evaluación Final Transversal del caso Andys Motors (ADY1103) y propón una arquitectura de observabilidad que cubra métricas de infraestructura, negocio y costos."*
2. *"Asiste en la configuración de los recursos en AWS CloudWatch (Log Group, filtros métricos, alarmas y SNS) y en la captura de evidencias durante la ejecución del simulador de incidentes."*
3. *"Configura la suscripción de notificaciones de soporte en Amazon SNS utilizando el correo institucional jos.osoriog@duocuc.cl."*

**Validación y autoría del estudiante:** La definición de criterios de arquitectura, confirmación de suscripciones en SNS, verificación de los tiempos de detección, revisión integral de las evidencias obtenidas en mi cuenta de AWS Learner Lab (10 de diciembre de 2026) y la preparación de la defensa ejecutiva fueron realizadas y validadas directamente por **José Osorio**[cite: 2].

---

## Índice

1. [Introducción](#1-introducción)
2. [Planteamiento del problema](#2-planteamiento-del-problema)
3. [Objetivos de la observabilidad](#3-objetivos-de-la-observabilidad)
4. [Desarrollo de la solución](#4-desarrollo-de-la-solución)
   - 4.1 [Arquitectura y justificación](#41-arquitectura-y-justificación)
   - 4.2 [Métricas de infraestructura: exporters y PromQL](#42-métricas-de-infraestructura-exporters-y-promql)
   - 4.3 [Instrumentación y logs](#43-instrumentación-y-logs)
   - 4.4 [Umbrales, alarmas y notificaciones](#44-umbrales-alarmas-y-notificaciones)
   - 4.5 [Los tres dashboards de Grafana](#45-los-tres-dashboards-de-grafana)
   - 4.6 [Dashboard unificado en CloudWatch](#46-dashboard-unificado-en-cloudwatch)
   - 4.7 [Trazabilidad de la métrica personalizada](#47-trazabilidad-de-la-métrica-personalizada)
   - 4.8 [Estrategia FinOps](#48-estrategia-finops)
   - 4.9 [Evidencias dinámicas](#49-evidencias-dinámicas)
   - 4.10 [Tiempos de detección logrados](#410-tiempos-de-detección-logrados)
5. [Conclusiones](#5-conclusiones)
6. [Estructura del repositorio y cómo reproducir](#6-estructura-del-repositorio-y-cómo-reproducir)

---

## 1. Introducción

**Andys Motors** comercializa vehículos nuevos y usados en cinco sucursales: Santiago Centro, Providencia, Maipú, Concepción y Viña del Mar. Su modelo de negocio es **presencial**. El sitio web no vende, sino que **genera la visita**: el cliente consulta el catálogo y el stock, deja sus datos y **agenda una visita**. En la sucursal un ejecutivo gestiona la oportunidad en el **CRM**, y la reserva o el pie se cobra en la **plataforma de Pagos**, que autoriza cada transacción con un **proveedor externo**.

Por eso la cadena de valor depende de que tres eventos ocurran de verdad y no solo "respondan bien":

```
Visita agendada  ──►  Oportunidad en el CRM con su cliente  ──►  Reserva pagada  ──►  Venta
   (21 % convierte)          (14 % convierte)                       (85 % convierte)
```

La plataforma corre en AWS: aplicaciones en **EC2**, base de datos central en **RDS**, archivos en **S3**, DNS en **Route 53** y un balanceador **HAProxy** como entrada. Opera 24 horas, pero la criticidad se concentra en el **horario comercial de 09:00 a 19:00**. Las ventanas de 02:00 a 06:00 se usan para mantenimiento.

Cada venta deja un margen bruto de **CLP 1.332.000** (9 % de un ticket promedio de CLP 14,8 millones). Por eso un minuto de falla en horario comercial se mide en cientos de miles de pesos. Este informe propone e implementa la observabilidad que le faltó a la empresa el 14 de noviembre de 2026.

---

## 2. Planteamiento del problema

### 2.1 Qué pasó: INC-2026-1114, "Sábado de agendas fantasma"

Durante la **Feria de Usados Certificados**, la campaña más importante del semestre, se encadenaron cuatro fallas entre las **10:12 y las 14:50**:

| Hora | Falla (escenario del simulador) | Efecto en el negocio | ¿Qué mostraba la infraestructura? |
|---|---|---|---|
| 10:12 | **Agenda 2.3.0** responde `201` sin guardar (`agenda_silenciosa`) | 486 clientes con una visita confirmada que no existía | Nada: `201` en ~30 ms, sin errores |
| 11:05 | Reporte de Marketing sin índice en la BD **primaria** (`db_lenta`) | +300 a 900 ms en cada consulta de todas las plataformas | CPU de RDS al 71 %, sin alarma |
| 11:40 | Proveedor externo de pagos saturado (`gateway_lento`) | Autorizaciones de 3 a 8 s | CPU EC2 46 %: "sano" |
| 12:10 | Se apaga la vinculación del CRM para "aliviar" la BD (`crm_huerfano`) | 163 oportunidades sin cliente | Nada |
| 12:30 | El antifraude del proveedor rechaza ~45 % (`gateway_rechazos`) | 229 de 412 pagos fallidos (55,6 %) | Nada: el `402` no es un error 5xx |

**Nadie lo detectó con monitoreo.** Lo detectó la **sucursal Maipú a las 13:20**, cuando nueve clientes llegaron con su confirmación en el teléfono. Cero alertas en 4 h 38 min.

| Indicador de respuesta | Valor |
|---|---|
| MTTD (desde 10:12) | **3 h 08 min** |
| MTTA | 15 min |
| MTTR | **4 h 38 min** |
| Alertas automáticas | **0** |
| Impacto económico directo | **CLP 154.843.440** (≈ USD 163.000) más 38 reseñas de una estrella |

### 2.2 Acuerdos (SLA) e indicadores (SLI/SLO) de servicio afectados

Niveles de servicio corporativos (post-mortem, sección 2.3), medidos en horario comercial:

| SLI | Definición | SLO | SLA | Observado 10:00-15:00 | Resultado |
|---|---|---|---|---|---|
| Disponibilidad técnica | respuestas no-5xx / totales | ≥ 99,5 % | ≥ 99,0 % | 98,6 % global · **Pagos 85,9 %** | **SLO y SLA incumplidos** |
| Latencia p95, Sitio web | p95 del tiempo de respuesta | ≤ 2 s | ≤ 3 s | 1,9 s | Al límite (cumple) |
| Latencia p95, Pagos | p95 del tiempo de respuesta | ≤ 2 s | ≤ 3 s | **7,4 s** | **SLO y SLA incumplidos** |
| Éxito de negocio, Agenda | confirmados en BD / solicitados | ≥ 99 % | ≥ 98 % | **0 %** entre 10:12 y 14:50 | **SLO y SLA incumplidos** |

El **presupuesto de error mensual de los tres SLO se consumió en un solo día** y se congelaron los despliegues hasta fin de mes.

Una observación sobre el SLI de disponibilidad: no detecta la peor falla del día. Agenda tuvo **100 % de disponibilidad técnica** mientras su éxito de negocio era 0 %. Por eso el plan pone el **SLI de éxito de negocio** al mismo nivel que los SLI técnicos.

### 2.3 Por qué no se vio: diagnóstico de la "ceguera técnica"

| Lo que se miraba | Lo que mostraba | Lo que pasaba | Brecha de observabilidad |
|---|---|---|---|
| CPU EC2 / RDS | 46 % / 71 % | La carga no era el problema | Se monitoreaba el **recurso**, no el **resultado** |
| `/health` | `200` en las seis plataformas | El proceso vivía, el negocio no | Health check de proceso, no de negocio |
| HAProxy | Backends en verde | Agenda respondía `201` sin guardar | Sin métricas de aplicación |
| `agendamientos_confirmados_total` | **Nadie la recolectaba** | Plana desde 10:12 | Métricas expuestas en `/metrics` y **no scrapeadas** |
| Logs JSON de Agenda | Cientos de `agendamiento descartado sin persistir` | Nadie los leía | Logs en archivos locales, **sin centralizar** |
| Latencia del proveedor | Existía en `dependencia_request_duration_seconds` | El tercero era el cuello de botella | Sin medición propia de dependencias |
| Pérdida en pesos | Nadie podía calcularla | El ticket de pagos quedó como P3 una hora | Sin traducción a dinero: **no se escaló** |

**Causa raíz** (5 porqués del post-mortem): la observabilidad de Andys Motors se diseñó **desde la infraestructura** (CPU, memoria, proceso vivo) y **no desde los resultados del negocio**. Las fallas técnicas eran inevitables. Que duraran casi cinco horas, no.

### 2.4 Comportamiento anómalo reproducido con el script

El script `simular_incidente.py` del docente reproduce la misma línea de tiempo con el reloj acelerado (x6: unos 62 minutos reales). Estas son las firmas que debe captar la solución:

| Escenario | Firma técnica | Firma de negocio | Firma en logs |
|---|---|---|---|
| `agenda_silenciosa` | **Ninguna** (201, rápido) | `agendamientos_confirmados_total` plano, `solicitados` sube | `warn` "agendamiento descartado sin persistir" con sucursal |
| `db_lenta` | p95 de stock, agenda, CRM y pagos sube | Menos operaciones por minuto | `peticion atendida` con `duracion_ms` alto |
| `gateway_lento` | Sube `dependencia_request_duration_seconds{destino="gateway-externo"}`. La CPU no cambia | Menos pagos por minuto | `timeout llamando a una dependencia` |
| `crm_huerfano` | **Ninguna** | `oportunidades_vinculadas_total` deja de seguir a `creadas` | `warn` "oportunidad creada sin cliente asociado" |
| `gateway_rechazos` | Más `402` en pagos | `pagos_total{resultado="rechazado"}` se dispara | `status: 402` en pagos |

Dos de las cinco fallas **no tienen ninguna firma técnica**. Solo las detectan las métricas de negocio y los logs. Ese es el argumento central de este plan.

---

## 3. Objetivos de la observabilidad

**Objetivo general:** que si INC-2026-1114 se repite, **se detecte en minutos, se aísle la causa y se sepa cuánto dinero se está perdiendo**, para escalar con el lenguaje correcto.

| # | Objetivo específico | Meta medible | Acción del post-mortem |
|---|---|---|---|
| O1 | Detectar fallas de negocio silenciosas | MTTD de `agenda_silenciosa` **≤ 3 min** (vs. 188 min) | AC-2, AC-5 |
| O2 | Aislar la causa técnica (BD, proveedor o aplicación) | Saber en un solo panel si la latencia viene de nuestra plataforma o del tercero | AC-1 |
| O3 | Centralizar los logs de las 6 plataformas | 100 % de los logs en un Log Group con retención definida y consultable por `request_id` | AC-4 |
| O4 | Notificar automáticamente a soporte | Correo SNS en ≤ 3 min desde el primer evento, sin intervención humana | AC-5 |
| O5 | Traducir la falla a pesos en tiempo real | Pérdida en CLP/min visible y comparable con el costo de observar | AC-3 |
| O6 | Atribuir y justificar el gasto de observabilidad | 100 % de los recursos con taxonomía de tags y ROI calculado | AC-6, AC-7 |

---

## 4. Desarrollo de la solución

### 4.1 Arquitectura y justificación

La solución integra los **tres tipos de monitoreo** que pide el plan de mejora, cada uno con su herramienta:

| Tipo de monitoreo | Qué responde | Herramienta | Dashboard |
|---|---|---|---|
| **Infraestructura** | ¿La EC2 y las plataformas están sanas? ¿Qué componente se degradó? | node_exporter + métricas RED + Prometheus | 1 · Infraestructura |
| **Aplicación y negocio** | ¿Se concretan visitas, oportunidades y pagos? | Métricas de negocio (Prometheus) + logs (CloudWatch Logs) | 2 · Negocio y CloudWatch unificado |
| **Costos** | ¿Cuánto perdemos ahora? ¿Cuánto cuesta observar? | Reglas de pérdida en CLP + `AWS/Logs` + proyección FinOps | 3 · Costos y Pérdidas |

```
                         EC2 t3.medium · Amazon Linux 2023 · LabInstanceProfile
                  +-------------------------------------------------------------------+
 Internet :80 --> | HAProxy :80 / :8404 (métricas del borde)                          |
                  |   web :8081 · stock :8082 · agenda :8083                          |
                  |   crm :8084 · pagos :8085 · gateway-externo :8086 · postgres      |
                  |        |  /metrics (RED + negocio)        |  /var/log/andysmotors/*.log
                  |        v       red Docker demo_andys       v                       |
                  |  Prometheus :9090  <-- node_exporter :9100 (red del host)         |
                  |   · scrape 15 s · 17 recording rules · 11 alertas · retención 15d |
                  |        |                           CloudWatch Agent --------------+--> CloudWatch Logs /andysmotors/plataformas
                  |        v                                                          |     (6 streams, retención 30 días)
                  |  Grafana :3000 (aprovisionado como código)                        |        | 6 filtros métricos
                  |   1 Infraestructura · 2 Negocio · 3 Costos y Pérdidas             |        v
                  +-------------------------------------------------------------------+   Namespace AndysMotors
                                                                                           |  4 alarmas (Metric Math)
                                                                                           v
                                                                         SNS andys-soporte-incidentes --> correo de soporte
                                                                         Dashboard CloudWatch unificado
```

**Por qué esta arquitectura** (y no otra):

| Alternativa | Por qué no / por qué sí |
|---|---|
| Solo CloudWatch (lo que había) | Ya falló: CPU y `/health` estaban verdes. Llevar todas las métricas de la aplicación a CloudWatch como métricas personalizadas costaría 0,30 USD por serie. Las métricas RED por ruta, código y sucursal son cientos de series. |
| Amazon Managed Prometheus + Managed Grafana | Es lo que se recomendaría en producción a escala, pero **no está disponible en el Learner Lab** (requiere crear roles de IAM). Además, cobra por muestra ingerida. |
| **Prometheus + Grafana en EC2 + CloudWatch para logs y alarmas (elegida)** | Prometheus recolecta **gratis** las métricas que las aplicaciones **ya exponían** (la causa raíz era que nadie las leía). CloudWatch hace lo que hace mejor: **centralizar logs, alarmar y notificar con SNS** en un servicio administrado que no depende de nuestra EC2. Cada herramienta cubre el punto ciego de la otra. |
| Monitoreo en otra instancia (Manual 2) | Es lo correcto en producción: si la EC2 de la aplicación cae, el monitoreo sigue vivo. Por eso **la proyección financiera ya incluye una t3.medium dedicada**. En el laboratorio se usa una sola instancia para no exceder el tope del Learner Lab. La alarma crítica vive en CloudWatch y funciona aunque la EC2 caiga. |

**Decisión de red** (la pide el encargo): Prometheus y Grafana se unen a la red Docker del caso (`demo_andys`) y alcanzan cada plataforma por **nombre de contenedor** (`agenda-api:8083`). Dentro de un contenedor, `localhost` es el propio contenedor. `node_exporter` corre con `network_mode: host` y `pid: host` para medir la **EC2 real** y no un contenedor. Prometheus lo alcanza por `host.docker.internal`. Los puertos 3000 y 9090 se abren en el Security Group **solo para mi IP**.

**Tamaño:** `t3.medium` (2 vCPU, 4 GiB). El caso son 8 contenedores. Con el stack son 11, y con `t3.small` la instancia se queda sin memoria durante la simulación.

### 4.2 Métricas de infraestructura: exporters y PromQL

**Archivos:** [`monitoreo/docker-compose.yml`](monitoreo/docker-compose.yml) · [`monitoreo/prometheus/prometheus.yml`](monitoreo/prometheus/prometheus.yml) (comentado línea a línea)

| Job | Targets | Qué aporta |
|---|---|---|
| `node` | `host.docker.internal:9100` | CPU, memoria, disco y red **de la EC2** |
| `andys-plataformas` | 6 targets `*-api:808x` con etiquetas `plataforma` y `criticidad` | RED + negocio + dependencias de cada plataforma |
| `haproxy` | `haproxy:8404` | La vista del balanceador (filtrada a 6 familias con `metric_relabel_configs`) |
| `prometheus` | `localhost:9090` | Auto-monitoreo |

**Configuración del servidor (IL 2.1):** scrape cada 15 s, evaluación de reglas cada 15 s, **rotación de datos** con `--storage.tsdb.retention.time=15d` y `--storage.tsdb.retention.size=5GB`. Para optimizar la cardinalidad se descartan con `metric_relabel_configs` las series del garbage collector de Node.js y las de HAProxy que no se usan.

**17 recording rules** ([`rules/recording.yml`](monitoreo/prometheus/rules/recording.yml)) precalculan los SLI y las pérdidas. Así los dashboards y las alertas usan **la misma fórmula** y las consultas son livianas.

#### Consultas PromQL orientadas a aislar fallas de infraestructura

**Q1. Latencia p95 por plataforma.** Detecta `db_lenta` (sube en todas las plataformas que usan la BD) y `gateway_lento` (sube solo en pagos).
```promql
histogram_quantile(0.95,
  sum by (servicio, le) (
    rate(http_request_duration_seconds_bucket{job="andys-plataformas", route!~"/metrics|/health"}[5m])
  )
)
```
*Optimización:* se agrega `by (servicio, le)` **antes** de `histogram_quantile`, que es la forma correcta de combinar los histogramas de varias rutas. Se excluyen `/metrics` y `/health` porque son peticiones de monitoreo: rápidas, "maquillarían" el p95. El umbral es SLO 2 s y SLA 3 s.

**Q2. Latencia p95 de las dependencias, vista desde quien llama.** **Aísla al proveedor externo.** Si esta sube y la CPU no, el problema es el tercero y no nuestra infraestructura: exactamente lo que no se supo el 14-nov (ticket P3 durante una hora).
```promql
histogram_quantile(0.95,
  sum by (destino, le) (rate(dependencia_request_duration_seconds_bucket[5m]))
)
```

**Q3. Disponibilidad técnica (SLI) por plataforma.** Detecta errores `5xx` y los timeouts del proveedor (`502`).
```promql
sum by (servicio) (rate(http_requests_total{job="andys-plataformas", route!~"/metrics|/health", status_code!~"5.."}[5m]))
/
sum by (servicio) (rate(http_requests_total{job="andys-plataformas", route!~"/metrics|/health"}[5m]))
```

**Q4. Predicción de disco lleno** (falla de infraestructura futura: logs y TSDB crecen).
```promql
predict_linear(node_filesystem_avail_bytes{mountpoint="/"}[1h], 24 * 3600) < 0
```

**Q5. CPU real de la EC2**, para **descartar** la hipótesis equivocada del 14-nov.
```promql
100 * (1 - avg(rate(node_cpu_seconds_total{mode="idle"}[5m])))
```

**Evidencias:**

| Consulta | Captura en Prometheus / Grafana durante la falla |
|---|---|
| Q1 durante `db_lenta` | ![Q1](evidencias/capturas/promql-q1-latencia-p95.jpg) |
| Q2 durante `gateway_lento` | ![Q2](evidencias/capturas/promql-q2-dependencias.jpg) |
| Q3 durante `gateway_rechazos` | ![Q3](evidencias/capturas/promql-q3-disponibilidad.jpg) |
| Targets `UP` en *Status > Targets* | ![Targets](evidencias/capturas/prometheus-targets-up.jpg) |

### 4.3 Instrumentación y logs

**Métricas de negocio.** Las plataformas ya exponían en `/metrics` las métricas de negocio (`agendamientos_solicitados_total`, `agendamientos_confirmados_total`, `oportunidades_creadas_total`, `oportunidades_vinculadas_total`, `pagos_total{resultado}`, `monto_transado_clp_total`) con la etiqueta `servicio`. La instrumentación consiste en **recolectarlas** (job `andys-plataformas`) y **convertirlas en SLI** con reglas de grabación:

| Regla | Fórmula | Uso |
|---|---|---|
| `andys:agenda_exito:ratio_rate5m` | confirmados / solicitados | SLI de éxito de negocio (SLO 99 %, SLA 98 %) |
| `andys:crm_vinculacion:ratio_rate5m` | vinculadas / creadas | Detecta `crm_huerfano` |
| `andys:pagos_fallidos:ratio_rate5m` | no aprobados / total | Detecta `gateway_rechazos` |
| `andys:perdida_*_clp:rate1m` | brecha × valor esperado (post-mortem 4.2) | Pérdida en CLP por minuto |

**Logs centralizados (AC-4).** El **CloudWatch Agent** ([`cloudwatch/amazon-cloudwatch-agent.jsonc`](cloudwatch/amazon-cloudwatch-agent.jsonc), comentado) envía los seis archivos `/var/log/andysmotors/*.log` a **un Log Group** `/andysmotors/plataformas` con **un Log Stream por plataforma** y **retención de 30 días**. El Log Group se crea antes con sus tags ([`01-log-group.sh`](cloudwatch/01-log-group.sh)). Si lo creara el agente, nacería sin etiquetas. El agente además envía RAM y disco (`CWAgent`), que EC2 no entrega por defecto.

**Métricas personalizadas a partir de logs (IL 3.2).** Hay [6 filtros métricos](cloudwatch/02-filtros-metricos.sh) en el namespace `AndysMotors`:

| Métrica | Patrón JSON | Valor |
|---|---|---|
| `AgendamientosDescartados` | `{ $.mensaje = "agendamiento descartado sin persistir" }` | 1 (default 0) |
| `OportunidadesSinCliente` | `{ $.mensaje = "oportunidad creada sin cliente asociado" }` | 1 (default 0) |
| `PagosIntentados` | `{ $.servicio = "pagos" && $.mensaje = "peticion atendida" && $.metodo = "POST" && $.ruta = "/api/pagos" }` | 1 |
| `PagosFallidos` | lo anterior `&& $.status >= 400` | 1 |
| `LatenciaPagosMs` | igual que `PagosIntentados` | `$.duracion_ms` |
| `ErroresAplicacion` | `{ $.nivel = "error" }` | 1 |

Ninguna se basa en el evento `escenario de falla modificado`, que es una señal del laboratorio y no existe en un incidente real. `defaultValue=0` hace que, en minutos sin eventos, la métrica valga 0 y no "sin datos", y así la alarma vuelve a `OK` sola.

Las [consultas de Logs Insights](cloudwatch/consultas-logs-insights.md) permiten investigar: descartados por sucursal, percentiles reales de latencia de pagos y **trazabilidad de una petición por `request_id`** entre plataformas.

### 4.4 Umbrales, alarmas y notificaciones

Cada umbral sale de un **SLA/SLO del post-mortem** o de un **parámetro del rubro**. La ventana (`for` en Prometheus, períodos en CloudWatch) es la **tolerancia a fallas**: cuánto debe sostenerse la condición antes de avisar.

| Señal | Umbral | Ventana | Fundamento (SLA / rubro) | Prometheus | CloudWatch → SNS |
|---|---|---|---|---|---|
| Éxito de negocio Agenda | **< 98 %** | 2 min | SLA ≥ 98 % (SLO 99 %). Normal: 100 % | `AgendaNoPersisteAgendamientos` | **≥ 1 descartado/min, 2 de 2 min** |
| Oportunidades vinculadas | < 95 % | 3 min | Normal: 100 %. El CRM tiene menos volumen | `CRMOportunidadesSinCliente` | ≥ 1/min, 3 de 3 min |
| Pagos fallidos | **> 10 %** | 3 min | Rechazo normal del rubro 4 % (+1 % error del proveedor). 10 % = 2,5 veces lo normal | `PagosFallidosSobreNormal` | Metric Math `100*m1/m2 > 10` en períodos de 5 min, 2 de 2 |
| Latencia p95 por plataforma | > 2 s | 3 min | SLO p95 ≤ 2 s. Sobre 3 s se rompe el SLA | `LatenciaP95SobreSLO` | Promedio pagos > 2.000 ms, 3 de 3 |
| p95 del proveedor externo | > 1,5 s | 2 min | Normal 80-400 ms. Sobre 1,5 s el pago no cabe en el SLO de 2 s | `ProveedorPagosLento` | (cubierto por latencia de pagos) |
| Disponibilidad (web, stock, agenda, CRM) | < 99,5 % | 5 min | SLO ≥ 99,5 % (SLA 99 %). Pagos se cubre con la alerta de pagos fallidos (ver nota) | `DisponibilidadBajoSLO` | — |
| Pérdida estimada | > CLP 100.000/min | 2 min | ≈ 1 visita perdida cada 3 min. Escala a gerencia | `PerdidaEstimadaAlta` | — |
| CPU EC2 | > 85 % | 10 min | Se **baja de prioridad** (aviso): el 14-nov no fue el problema | `CPUAltaEC2` | — |

**Hallazgo en la línea base:** el proveedor externo devuelve ~1 % de errores `502` incluso en operación normal. Con el volumen de pagos, eso deja la disponibilidad de Pagos bajo el SLO de 99,5 % casi todo el tiempo. Por eso la alerta de disponibilidad excluye Pagos y Gateway (sonaría todo el día y se ignoraría) y Pagos se vigila con la tasa de pagos fallidos frente a la línea base del rubro. Recomendación a la gerencia: **el proveedor, por sí solo, consume el presupuesto de error de Pagos, y su SLA debe renegociarse**.

**Por qué ≥ 1 agendamiento descartado y no un porcentaje en CloudWatch:** en operación normal el valor es **exactamente 0**. No hay ruido que filtrar. Con el volumen de la campaña (unos 2 agendamientos por minuto), un solo descartado por minuto ya deja el éxito bajo el SLA de 98 %. Los 2 minutos consecutivos evitan alertar por un evento aislado y mantienen la detección en ~2-3 minutos. Con este umbral, el 14-nov se habrían perdido unos 4 agendamientos (≈ CLP 1,1 millones) en vez de 486.

**Por qué 5 minutos en la alarma de pagos:** hay unos 9 pagos por minuto. En un período de 1 minuto, un solo rechazo normal ya sería un 11 % y gatillaría falsas alarmas. En 5 minutos hay unos 45 pagos y el 4 % normal queda lejos del 10 %. Es la misma ventana que usa Prometheus (`rate[5m]`), así que los dos sistemas miden igual.

**Notificación (AC-5):** [`03-sns-y-alarmas.sh`](cloudwatch/03-sns-y-alarmas.sh) crea el tópico `andys-soporte-incidentes` con suscripción por correo y las 4 alarmas, que notifican al entrar en `ALARM` **y** al volver a `OK` (cierre del ciclo). `treat-missing-data notBreaching` evita falsas alarmas de madrugada, sin tráfico. La descripción de cada alarma incluye el **runbook** (por ejemplo, "rollback de Agenda").

**Evidencias:**

| Evidencia | Captura |
|---|---|
| Alarma de Agenda en estado `ALARM` | ![alarma](evidencias/capturas/cw-alarma-agenda-ALARM.jpg) |
| Las 4 alarmas en `ALARM` durante el incidente | ![alarmas](evidencias/capturas/cw-alarmas-en-alarma.jpg) |
| **Correo de SNS recibido por soporte** | ![correo](evidencias/capturas/sns-correo-alarma.png) |
| Alertas `firing` en Prometheus | ![alerts](evidencias/capturas/prometheus-alerts-firing.jpg) |

### 4.5 Los tres dashboards de Grafana

Los dashboards se **aprovisionan como código**: [`monitoreo/grafana/dashboards/*.json`](monitoreo/grafana/dashboards), generados por [`generar_dashboards.py`](monitoreo/grafana/generar_dashboards.py) para que los tres compartan colores, unidades y umbrales. Al levantar Grafana ya están cargados. En todos, una **anotación roja** marca el momento en que se dispara cada alerta, así se ven la falla y la detección en la misma línea de tiempo.

| Requisito mínimo | 1 · Infraestructura | 2 · Negocio | 3 · Costos y Pérdidas |
|---|---|---|---|
| ≥ 3 paneles | 13 paneles | 9 paneles | 10 paneles |
| Distintos tipos de visualización | gauge, stat, time series, bar gauge, state timeline | stat, time series, bar gauge, gauge, pie chart | stat, time series, bar gauge, text, panel de CloudWatch |
| Lenguaje | **Técnico**: p95, RED, req/s, 5xx, `up` | **Ejecutivo**: "¿Se están guardando las visitas que agendan los clientes?" | **Ejecutivo/financiero**: "Pérdida estimada AHORA (CLP por minuto)" |
| Títulos, ejes y unidades | Unidad en el título y eje rotulado ("Segundos (p95)", "Peticiones por segundo") | "Visitas por minuto", "%", "CLP por minuto" | Unidad `CLP` en todos los valores monetarios |
| **Semaforización por SLO** | Latencia: verde < 2 s, amarillo 2-3 s, rojo > 3 s. Disponibilidad: rojo < 99 %, amarillo < 99,5 % | Éxito de agenda: rojo < 98 %, amarillo < 99 %. Pagos fallidos: amarillo > 6 %, rojo > 10 % | Pérdida/min: amarillo > CLP 20.000, rojo > CLP 100.000 |

**1 · Infraestructura** (equipo técnico). Responde *¿está sana la plataforma y qué componente se degradó?* Muestra el host EC2 (CPU, RAM, disco, red, targets UP, alertas activas), los SLI RED por plataforma (Q1, Q2, Q3), errores 4xx/5xx por código, la vista de HAProxy y el estado de scrape.

**2 · Negocio** (gerencia comercial). Responde *¿se concretan visitas, oportunidades y pagos?* El panel central, "Visitas pedidas vs. visitas registradas", hace visible en segundos la falla que tardó 3 horas en descubrirse. También muestra las visitas no registradas **por sucursal**, las oportunidades con cliente asignado, el resultado de los pagos y el dinero cobrado por minuto.

**3 · Costos y Pérdidas** (gerencia general y finanzas). Responde *¿cuánto perdemos ahora y cuánto cuesta evitarlo?* Muestra la pérdida en CLP/min y la acumulada, la pérdida por causa apilada **junto a la línea del costo de observar** (≈ CLP 1/min), el costo mensual, "minutos de falla que pagan un año de observabilidad", la ingesta real de logs desde CloudWatch y la tabla comparativa con el post-mortem.

Fórmulas de valorización (post-mortem 4.2):
- Agenda: (solicitados − confirmados) × **CLP 279.720**
- CRM: (creadas − vinculadas) × **CLP 186.480**
- Pagos: (fallidos − 4 % del total) × 22 % de abandono × **CLP 1.132.200**

### 4.6 Dashboard unificado en CloudWatch

[`cloudwatch/dashboard-unificado.json`](cloudwatch/dashboard-unificado.json), publicado con [`04-dashboard.sh`](cloudwatch/04-dashboard.sh), centraliza en una pantalla:

1. **Estado de las 4 alarmas** de negocio.
2. **Métricas personalizadas desde logs**: agendamientos no guardados, % de pagos fallidos (Metric Math) y oportunidades sin cliente, con la línea del umbral dibujada.
3. Latencia de pagos con líneas SLO y SLA, y errores de aplicación de las 6 plataformas.
4. **"Lo que se miraba el 14-nov"**: CPU y RAM de la EC2 con la línea de la antigua alarma de CPU al 80 %. Muestra en la misma pantalla que la infraestructura seguía "verde" mientras el negocio caía.
5. **Costo de ingesta de logs** (Metric Math sobre `AWS/Logs IncomingBytes` × 0,50 USD/GB).
6. **Tres widgets de Logs Insights**: eventos warn/error por plataforma y minuto, descartados por sucursal y últimos eventos críticos con `request_id`.

![Dashboard unificado CloudWatch](evidencias/capturas/cw-dashboard-unificado.jpg)

### 4.7 Trazabilidad de la métrica personalizada

Este es el flujo completo de la métrica `AgendamientosDescartados`, desde el log hasta el correo:

```
1. Cliente agenda en el sitio ──► web ──► agenda (escenario agenda_silenciosa)
2. agenda responde 201 y escribe en /var/log/andysmotors/agenda.log:
   {"ts":"...","nivel":"warn","servicio":"agenda","mensaje":"agendamiento descartado sin persistir","sucursal":"Maipu","request_id":"..."}
3. CloudWatch Agent ──► Log Group /andysmotors/plataformas, stream "agenda"   (segundos)
4. Filtro métrico "agenda-descartados" ──► AndysMotors/AgendamientosDescartados = 1   (≤ 1 min)
5. Alarma: Sum ≥ 1 en 2 de 2 períodos de 60 s ──► estado ALARM   (~2 min)
6. Acción ──► SNS andys-soporte-incidentes ──► correo a soporte   (segundos)
```

| Paso | Evidencia |
|---|---|
| 1-2. Línea del log en la EC2 (`tail -f agenda.log`) | ![paso2](evidencias/capturas/traza-1-log-local.png) |
| 3. El mismo evento en CloudWatch Logs (stream `agenda`) | ![paso3](evidencias/capturas/traza-2-cloudwatch-logs.jpg) |
| 4. La métrica en *Metrics > AndysMotors* | ![paso4](evidencias/capturas/traza-3-metrica.jpg) |
| 5. Historial de la alarma (`OK → ALARM` con hora) | ![paso5](evidencias/capturas/traza-4-historial-alarma.jpg) |
| 6. Correo SNS | ![paso6](evidencias/capturas/sns-correo-alarma.png) |

El historial completo de transiciones está resumido en `evidencias/aws/alarmas_historial_resumen.json` ([`06-recolectar-evidencias.sh`](cloudwatch/06-recolectar-evidencias.sh)).

### 4.8 Estrategia FinOps

**Etiquetado (AC-6).** La taxonomía está en [`finops/etiquetado.md`](finops/etiquetado.md): `Proyecto`, `Ambiente`, `CentroCosto`, `Componente`, `Criticidad`, `Responsable` y `Evaluacion`, con las **mismas claves en todos los recursos**. Se etiquetan la instancia **y sus recursos secundarios** (volúmenes EBS, ENI, Security Group), el Log Group, el tópico SNS y las alarmas. Los recursos secundarios son los que suelen quedar "sin dueño" en la factura.

![Tags](evidencias/capturas/tags-recursos.jpg)

**Optimizaciones de costo aplicadas:**
- Retención de 30 días en CloudWatch Logs (no almacenamiento infinito) y de 15 días / 5 GB en Prometheus.
- Las métricas de la aplicación van a **Prometheus (sin costo por serie)**. A CloudWatch solo van **8 métricas personalizadas** que alimentan alarmas. Llevar las cientos de series RED a CloudWatch costaría 0,30 USD cada una.
- Solo 2 métricas del agente (RAM y disco). CPU y red ya vienen gratis en `AWS/EC2`.
- Resolución estándar de 60 s en CloudWatch (la alta resolución cuesta más y no mejora una detección de minutos).
- `metric_relabel_configs` reduce la cardinalidad de HAProxy y Node.js.

**Proyección financiera (AC-7)** con [`finops/proyeccion_financiera.py`](finops/proyeccion_financiera.py) (resultado completo en [`finops/proyeccion_resultado.md`](finops/proyeccion_resultado.md)). Precios on-demand públicos de AWS en us-east-1, 1 USD = CLP 950.

| Componente (producción, mensual) | USD/mes |
|---|---:|
| EC2 t3.medium **dedicada** al monitoreo (0,0416 USD/h × 730 h) | 30,37 |
| EBS gp3 30 GiB | 2,40 |
| CloudWatch Logs: ingesta de 20 GB × 0,50 USD | 10,00 |
| CloudWatch Logs: almacenamiento con retención de 30 días | 0,60 |
| 8 métricas personalizadas × 0,30 USD | 2,40 |
| 4 alarmas (5 métricas evaluadas) × 0,10 USD | 0,50 |
| 1 dashboard de CloudWatch | 3,00 |
| Logs Insights (10 GB escaneados) | 0,05 |
| SNS por correo (capa gratuita) | 0,00 |
| **Total AWS** | **49,32 USD ≈ CLP 46.854/mes** |

| Costo total | CLP |
|---|---:|
| AWS anual | 562.225 |
| Mantención (4 h/mes × CLP 25.000) | 1.200.000 |
| Implementación, una vez (40 h × CLP 25.000) | 1.000.000 |
| **Total año 1** | **CLP 2.762.225** |

**Pérdidas evitables si el incidente se repite.** La nueva ventana de impacto es detección + reconocimiento + mitigación. Se escala la pérdida real de cada proceso según cuánto se acorta su duración:

| Escenario | Ventana de impacto | Pérdida con observabilidad | **Pérdida evitada** | ROI neto año 1 |
|---|---:|---:|---:|---:|
| Optimista (3 + 5 + 15 min) | 23 min | CLP 16.977.507 | **CLP 137.865.933** | 49 veces |
| **Esperado** (3 + 15 + 30 min) | **48 min** | **CLP 35.431.319** | **CLP 119.412.121** | **42 veces** |
| Conservador (10 + 30 + 60 min) | 100 min | CLP 73.815.248 | **CLP 81.028.192** | 28 veces |

- **Punto de equilibrio:** el costo del año 1 se paga evitando **10 agendamientos perdidos en todo el año** (o 2,4 reservas pagadas).
- **Por minuto:** durante el incidente, solo la Agenda perdía **CLP 273.683 por minuto**. La observabilidad cuesta **CLP 1,07 por minuto** en AWS.
- Incluso en el escenario conservador, un solo incidente al año devuelve 28 veces la inversión.

*Supuesto a validar:* el volumen de logs (20 GB/mes). En el laboratorio se mide con `AWS/Logs IncomingBytes` (panel en Grafana y en CloudWatch). Aunque el volumen fuera 5 veces mayor (+40 USD/mes), el ROI sigue por encima de 25 veces.

![Dashboard de costos](evidencias/capturas/grafana-costos.jpg)

### 4.9 Evidencias dinámicas

Cada GIF se armó con capturas tomadas **mientras corría la simulación** (refresco de 10 s), con la hora y la falla activa en la franja superior: verde = antes/después, rojo = durante. Cada uno muestra el dashboard **antes, durante y después** de las fallas. Las capturas en tamaño completo están en [`evidencias/capturas/`](evidencias/capturas).

| Dashboard | Qué se ve | Evidencia |
|---|---|---|
| 1 · Infraestructura | p95 de stock, agenda, CRM y pagos pasa a amarillo/rojo con `db_lenta`. El p95 del proveedor se dispara con `gateway_lento` **mientras la CPU sigue verde** | ![infra](evidencias/gifs/01-infraestructura.gif) |
| 2 · Negocio | Con `agenda_silenciosa` las líneas "pedidas" y "registradas" se separan y el indicador pasa a rojo. Con `crm_huerfano` cae la vinculación. Con `gateway_rechazos` crece la porción "rechazado" | ![negocio](evidencias/gifs/02-negocio.gif) |
| 3 · Costos y Pérdidas | La pérdida/min pasa de CLP 0 a rojo. Las áreas por causa crecen frente a la línea plana del costo de observar | ![costos](evidencias/gifs/03-costos-perdidas.gif) |
| CloudWatch unificado | Métrica personalizada cruzando el umbral y alarma en rojo | ![cw](evidencias/gifs/04-cloudwatch.gif) |

Capturas fijas "antes / durante / después":

| Dashboard | Antes | Durante | Después |
|---|---|---|---|
| Infraestructura | ![](evidencias/capturas/grafana-infraestructura-antes.jpg) | ![](evidencias/capturas/grafana-infraestructura-durante.jpg) | ![](evidencias/capturas/grafana-infraestructura-despues.jpg) |
| Negocio | ![](evidencias/capturas/grafana-negocio-antes.jpg) | ![](evidencias/capturas/grafana-negocio-todas-las-fallas.jpg) | ![](evidencias/capturas/grafana-negocio-despues.jpg) |
| Costos y Pérdidas | ![](evidencias/capturas/grafana-costos-antes.jpg) | ![](evidencias/capturas/grafana-costos-durante.jpg) | ![](evidencias/capturas/grafana-costos-despues.jpg) |

Bitácora de la simulación: [`evidencias/bitacora_incidente.csv`](evidencias/bitacora_incidente.csv)

### 4.10 Tiempos de detección logrados

Calculados con [`scripts/tiempos_deteccion.py`](scripts/tiempos_deteccion.py), que cruza la bitácora con las alertas de Prometheus y el historial de alarmas de CloudWatch.

> **Nota sobre la velocidad x6:** el simulador comprime el tiempo del incidente, pero las alarmas evalúan en **tiempo real** (ventanas de 1-5 min reales). El tiempo de detección **real** de la tabla es lo que tardaría la solución en un incidente verdadero.

Simulación ejecutada en AWS el 10-12-2026 entre las 22:04 y las 23:06 UTC (19:04-20:06 en Chile). Fuente: [`evidencias/tiempos_deteccion.md`](evidencias/tiempos_deteccion.md), calculado desde la [bitácora](evidencias/bitacora_incidente.csv), la API de Prometheus y el historial de alarmas ([resumen](evidencias/aws/alarmas_historial_resumen.json)).

| Falla | Encendida (UTC) | Detección Prometheus | Detección CloudWatch + SNS | Post-mortem |
|---|---|---|---|---|
| `agenda_silenciosa` | 22:16:03 | **2 min 45 s** | **1 min 59 s** | 3 h 08 min, por reclamo de una sucursal |
| `db_lenta` | 22:24:53 | **6 min 00 s** | no aplica (cubierta por Prometheus) | nunca alertó (CPU RDS 71 %) |
| `gateway_lento` | 22:30:43 | **3 min 00 s** | **3 min 28 s** | ticket P3 manual, sin escalar |
| `crm_huerfano` | 22:35:43 | **4 min 00 s** | **2 min 51 s** | nunca alertó |
| `gateway_rechazos` | 22:39:03 | **4 min 30 s** | **7 min 56 s** | nunca alertó |

**Lectura de los resultados:**
- Las **5 fallas fueron detectadas automáticamente**. La más grave (`agenda_silenciosa`), en **1 min 59 s** con CloudWatch: unas **95 veces más rápido** que las 3 h 08 min del post-mortem.
- La alarma de pagos es la más lenta (7 min 56 s) **por diseño**: usa ventanas de 5 minutos para no dar falsas alarmas con pocos pagos por minuto (sección 4.4). Aun así, Prometheus la detectó en 4 min 30 s.
- `db_lenta` (6 min) sólo la detecta Prometheus por latencia p95. Es la falla con menor impacto directo en dinero.
- **Vuelta a OK automática:** cada alarma volvió a `OK` sola al apagarse su falla (CRM 23:01, pagos 23:02, agenda 23:04 UTC), cerrando el ciclo para soporte.
- **Prueba de notificación SNS:** la suscripción por correo se confirmó durante la simulación. Para obtener el correo de `ALARM` se repitió `agenda_silenciosa` 4 minutos (23:07:29 UTC): la alarma pasó a `ALARM` en **1 min 33 s** y llegó el correo ([detalle](evidencias/prueba_sns.txt)).

**Volumen de la simulación:** el generador produce más tráfico que el día real (~60 visitas pedidas por minuto en la campaña), así que las pérdidas en pesos del dashboard (CLP 1.000 millones en una hora) son mayores que las del post-mortem. **El patrón es el mismo**; la proyección financiera usa las cifras del post-mortem, no las de la simulación.

**Ingesta de logs medida:** en el pico de la simulación, CloudWatch recibió ~2,6 MiB cada 5 minutos (panel "Ingesta de logs" del dashboard de Costos), unos 0,75 GB/día. Es consistente con el supuesto de 20 GB/mes de la proyección.

---

## 5. Conclusiones

1. **El problema de Andys Motors no era la falta de datos, sino la falta de observación.** Las aplicaciones ya emitían las métricas de negocio y los logs que delataban la falla desde las 10:12. Bastó con recolectarlas (Prometheus), centralizarlas (CloudWatch Logs) y ponerles un umbral con dueño (alarma + SNS) para pasar de cero alertas a 11 reglas de alerta en Prometheus y 4 alarmas de CloudWatch que notifican solas.

2. **Monitorear la infraestructura es necesario pero no suficiente.** Dos de las cinco fallas (`agenda_silenciosa` y `crm_huerfano`) **no tienen ninguna firma técnica**: CPU, latencia y códigos HTTP siguen perfectos. Solo las detecta un SLI de **éxito de negocio**. Por eso el modelo correlaciona los tres tipos de monitoreo: el dashboard de Negocio dice **que algo está mal**, el de Infraestructura dice **dónde** (BD, proveedor o aplicación) y el de Costos dice **cuánto importa**, que es lo que permite escalar a tiempo. El 14-nov el ticket de pagos quedó como P3 durante una hora porque nadie podía decir "estamos perdiendo CLP 300.000 por minuto".

3. **Detección temprana, medida.** En la simulación en AWS, la falla de Agenda se detectó en **1 min 59 s** en lugar de 3 h 08 min (unas 95 veces más rápido), y las cinco fallas del incidente se detectaron solas en menos de 8 minutos. La alarma vive en un servicio administrado (CloudWatch + SNS) que notifica aunque nadie esté mirando un dashboard.

4. **La observabilidad es una inversión, no un gasto.** Cuesta unos **CLP 2,8 millones el primer año** y en el escenario esperado evita **CLP 119 millones** en un solo incidente: 42 veces su costo. Se paga sola evitando 10 visitas perdidas en un año. El etiquetado FinOps permite demostrar mes a mes cuánto cuesta y cargarlo al centro de costo correcto.

5. **Límites y próximos pasos.** Las acciones de proceso (AC-8 no desplegar en campaña, AC-9 réplica de lectura para reportes, AC-10 pruebas que verifiquen la persistencia) siguen siendo necesarias: la observabilidad **acorta** los incidentes, no los evita. En producción, el monitoreo debe ir en una instancia separada (ya costeada) o en servicios administrados. Además conviene sumar Alertmanager para enrutar las alertas de Prometheus por severidad y un **synthetic check** que agende una visita de prueba y verifique que exista en la BD.

---

## 6. Estructura del repositorio y cómo reproducir

```
.
├── README.md                          ← este informe
├── GUIA-EJECUCION.md                  ← paso a paso en AWS Learner Lab
├── monitoreo/
│   ├── docker-compose.yml             ← Prometheus + Grafana + node_exporter (comentado)
│   ├── .env.example                   ← contraseña de Grafana (el .env real no se sube)
│   ├── prometheus/
│   │   ├── prometheus.yml             ← targets y jobs (comentado línea a línea)
│   │   └── rules/
│   │       ├── recording.yml          ← 17 reglas: SLI, pérdidas en CLP, costo
│   │       └── alertas.yml            ← 11 alertas con umbrales fundamentados
│   └── grafana/
│       ├── generar_dashboards.py      ← dashboards como código
│       ├── dashboards/                ← 01-infraestructura, 02-negocio, 03-costos-perdidas
│       └── provisioning/              ← datasources (Prometheus, CloudWatch) y dashboards
├── cloudwatch/
│   ├── amazon-cloudwatch-agent.jsonc  ← agente comentado (6 streams, retención 30 d)
│   ├── 00-variables.sh … 06-recolectar-evidencias.sh
│   ├── dashboard-unificado.json
│   └── consultas-logs-insights.md
├── finops/
│   ├── etiquetado.md                  ← taxonomía de tags
│   ├── proyeccion_financiera.py       ← cálculo costo vs. pérdidas
│   └── proyeccion_resultado.md
├── scripts/tiempos_deteccion.py       ← MTTD por falla desde la bitácora
├── evidencias/                        ← capturas, GIF, bitácora y JSON de AWS
└── presentacion/                      ← PowerPoint y guion de la defensa
```

Las instrucciones completas para levantar todo están en **[GUIA-EJECUCION.md](GUIA-EJECUCION.md)**.

**Sin credenciales en el repositorio:** AWS se usa con el rol de la instancia (`LabInstanceProfile`), la contraseña de Grafana va en un `.env` excluido por `.gitignore` y el correo de soporte se pasa como variable de entorno.
