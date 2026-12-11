# Evidencias

Obtenidas en la cuenta de AWS Learner Lab 5602-8255-8378 el 10-12-2026, durante la ejecución de `simular_incidente.py` (22:04-23:06 UTC = 19:04-20:06 en Chile) y una prueba adicional de SNS (23:07-23:11 UTC).

| Archivo | Qué demuestra |
|---|---|
| `gifs/01-infraestructura.gif` | Dashboard técnico antes, durante (`db_lenta`, `gateway_lento`) y después |
| `gifs/02-negocio.gif` | Dashboard de negocio: visitas, oportunidades y pagos cayendo y recuperándose |
| `gifs/03-costos-perdidas.gif` | Pérdida en CLP por minuto frente al costo de observar |
| `gifs/04-cloudwatch.gif` | Dashboard unificado de CloudWatch con las alarmas disparadas |
| `capturas/prometheus-targets-up.jpg` | Los 9 targets de Prometheus en UP |
| `capturas/promql-q1..q3-*.jpg` | Las 3 consultas PromQL ejecutándose durante las fallas |
| `capturas/prometheus-alerts-firing.jpg` | Alertas de Prometheus en firing |
| `capturas/grafana-*-antes / durante / despues.jpg` | Los 3 dashboards en cada etapa |
| `capturas/traza-1..4-*.jpg/png` | Trazabilidad: log local → CloudWatch Logs → métrica → historial de la alarma |
| `capturas/cw-alarma-agenda-ALARM.jpg`, `cw-alarmas-en-alarma.jpg` | Alarmas de CloudWatch en ALARM |
| `capturas/cw-dashboard-unificado*.jpg` | Dashboard unificado de CloudWatch |
| `capturas/tags-recursos.jpg` | Etiquetas FinOps de la instancia EC2 |
| `capturas/sns-correo-alarma.png` | Correo de notificación SNS recibido (captura propia) |
| `bitacora_incidente.csv` | Bitácora del simulador con la hora de cada falla |
| `tiempos_deteccion.md` | Tiempo de detección por falla (Prometheus y CloudWatch) |
| `prueba_sns.txt` | Prueba de notificación SNS tras confirmar la suscripción |
| `aws/alarmas_historial_resumen.json` | Transiciones OK → ALARM → OK de las 4 alarmas |
| `aws/recursos_etiquetados.json` | Recursos de AWS con la etiqueta `Proyecto=andys-motors` |
