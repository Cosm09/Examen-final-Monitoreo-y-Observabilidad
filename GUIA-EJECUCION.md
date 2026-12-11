# Guía de ejecución en AWS Learner Lab

Paso a paso para levantar la solución, simular el incidente y **obtener todas las evidencias** que pide la pauta. Tiempo estimado: 2 a 3 horas (la simulación dura 62 min).

> El Learner Lab apaga la instancia cuando se cierra la sesión. Haz todo en **una sola sesión** y graba las evidencias **mientras corre la simulación**.

## 0. Checklist de evidencias que vas a capturar

Guárdalas con estos nombres en `evidencias/` (el README ya las enlaza):

| Archivo | Qué es | Paso |
|---|---|---|
| `capturas/prometheus-targets-up.png` | Status > Targets con los 9 en UP | 3 |
| `capturas/promql-q1-latencia-p95.png` | Consulta Q1 durante `db_lenta` | 7 |
| `capturas/promql-q2-dependencias.png` | Consulta Q2 durante `gateway_lento` | 7 |
| `capturas/promql-q3-disponibilidad.png` | Consulta Q3 durante `gateway_rechazos` | 7 |
| `capturas/prometheus-alerts-firing.png` | Pestaña Alerts con alertas en rojo | 7 |
| `gifs/01-infraestructura.gif` | Dashboard 1 reaccionando | 7 |
| `gifs/02-negocio.gif` | Dashboard 2 reaccionando | 7 |
| `gifs/03-costos-perdidas.gif` | Dashboard 3 reaccionando | 7 |
| `gifs/04-cloudwatch.gif` | Dashboard unificado de CloudWatch | 7 |
| `capturas/traza-1-log-local.png` | `tail -f /var/log/andysmotors/agenda.log` con "descartado" | 7 |
| `capturas/traza-2-cloudwatch-logs.png` | El mismo evento en el stream `agenda` | 7 |
| `capturas/traza-3-metrica.png` | Metrics > AndysMotors > AgendamientosDescartados | 7 |
| `capturas/cw-alarma-agenda-ALARM.png` | Alarma de Agenda en rojo (ALARM) | 7 |
| `capturas/cw-alarma-agenda-grafico.png` | Gráfico de la alarma cruzando el umbral | 7 |
| `capturas/traza-4-historial-alarma.png` | Pestaña History de la alarma | 8 |
| `capturas/sns-correo-alarma.png` | **Correo de SNS recibido** | 7 |
| `capturas/sns-correo-ok.png` | Correo de vuelta a OK | 8 |
| `capturas/cw-dashboard-unificado.png` | Dashboard unificado completo | 8 |
| `capturas/grafana-costos.png` | Dashboard 3 al final de la simulación | 8 |
| `capturas/tags-recursos.png` | Tags de la EC2 o salida de `get-resources` | 8 |
| `bitacora_incidente.csv` | Bitácora del simulador | 8 |
| `aws/*.json` | Historial de alarmas, filtros y recursos etiquetados | 8 |
| `tiempos_deteccion.md` | Tabla de tiempos de detección | 8 |

Para los GIF: [ScreenToGif](https://www.screentogif.com/) en Windows. Graba 20-40 s por dashboard, **antes, durante y después** de una falla.

---

## 1. Crear la instancia

Sigue el [Manual 1 del docente](https://github.com/asanchezo-duoc/ADY1103-Activities/blob/main/Casos/AndysMotors/manuales/01-un-servidor.md) hasta el paso 8, con estas diferencias:

- **Tipo:** `t3.medium` · **Disco:** 30 GiB · **Perfil IAM:** `LabInstanceProfile`.
- **Security Group:** además de 22, 80, 8404, agrega **3000 y 9090 con origen "Mi IP"**.

Al terminar debes tener los 8 contenedores del caso en `running`:

```bash
cd ~/ADY1103-Activities/Casos/AndysMotors/demo
docker compose --profile todo ps
docker network ls | grep andys     # debe aparecer: demo_andys
```

## 2. Clonar este repositorio en la instancia

```bash
cd ~
git clone https://github.com/<TU-USUARIO>/<TU-REPO>.git eft
cd ~/eft
```

## 3. Levantar Prometheus, Grafana y node_exporter

```bash
cd ~/eft/monitoreo
cp .env.example .env
nano .env                              # cambia GRAFANA_ADMIN_PASSWORD
docker compose up -d
docker compose ps                      # 3 contenedores running
```

- Prometheus: `http://<IP_PUBLICA>:9090` > **Status > Targets**: los 9 deben estar **UP**. 📸 `prometheus-targets-up.png`
- Grafana: `http://<IP_PUBLICA>:3000` (admin / tu contraseña) > **Dashboards > Andys Motors - EFT**: deben aparecer los 3.

Si `node` aparece DOWN: `curl localhost:9100/metrics | head` en la EC2. Si responde, revisa que el compose tenga `extra_hosts: host.docker.internal:host-gateway`.

## 4. CloudWatch: Log Group, agente y filtros

Usa la terminal de la EC2 (tiene el rol del Learner Lab):

```bash
cd ~/eft/cloudwatch
export EMAIL_SOPORTE="tu-correo@duocuc.cl"      # el correo que recibirá las alarmas
export TAG_RESPONSABLE="hernan.torres"
chmod +x *.sh

./01-log-group.sh            # Log Group con tags y retención de 30 días
./instalar-agente.sh         # instala el CloudWatch Agent y empieza a enviar logs
./02-filtros-metricos.sh     # 6 filtros => métricas AndysMotors/*
```

Verifica en la consola: **CloudWatch > Log groups > /andysmotors/plataformas** con 6 streams (web, stock, agenda, crm, pagos, gateway).

## 5. SNS y alarmas

```bash
./03-sns-y-alarmas.sh
```

**Abre tu correo y haz clic en "Confirm subscription".** Sin esto, no llega ninguna notificación.

## 6. Dashboard unificado y etiquetas

```bash
./04-dashboard.sh            # publica el dashboard de CloudWatch y muestra la URL
./05-etiquetar-ec2.sh        # etiqueta EC2, EBS, ENI y Security Group
```

Espera unos 5 minutos con tráfico normal para tener una línea base.

## 7. Simular el incidente y grabar

Abre **dos conexiones** a la instancia.

**Terminal 1: simulación** (62 min):
```bash
cd ~/ADY1103-Activities/Casos/AndysMotors/eft
export ANDYS_ADMIN_TOKEN=andys-lab
mkdir -p ~/eft/evidencias
python3 scripts/simular_incidente.py --salida ~/eft/evidencias/
```

**Terminal 2: traza del log** (para la captura `traza-1`):
```bash
tail -f /var/log/andysmotors/agenda.log | grep --line-buffered descartado
```

En el navegador, Grafana con rango **"Last 1 hour"** y refresco **10s**.

| Minuto real | Qué pasa | Qué grabar o capturar |
|---|---|---|
| 0-11 | Normal | GIF de los 3 dashboards en verde (la parte "antes") |
| **12** | `agenda_silenciosa` ON | Terminal 2 muestra "descartado" 📸 `traza-1`. **Graba el GIF de Negocio**: las líneas se separan |
| ~14-15 | Alarma de Agenda en ALARM | 📸 `cw-alarma-agenda-ALARM`, `cw-alarma-agenda-grafico`, **el correo de SNS** 📸 `sns-correo-alarma`, Logs 📸 `traza-2`, Metrics 📸 `traza-3` |
| 15-21 | Más tráfico | GIF de Costos: la pérdida/min sube |
| **21** | `db_lenta` ON | **GIF de Infraestructura**: el p95 pasa a amarillo o rojo. 📸 Q1 en Prometheus |
| **27** | `gateway_lento` ON | 📸 Q2: el p95 del gateway-externo se dispara y la CPU sigue verde |
| **32** | `crm_huerfano` ON | GIF de Negocio: cae "Oportunidades con cliente" |
| **35** | `gateway_rechazos` ON | 📸 Q3 y el donut de pagos. GIF del dashboard de CloudWatch |
| ~40 | Varias alertas | 📸 Prometheus > Alerts `prometheus-alerts-firing` |
| 48-58 | Las fallas se apagan | Termina los GIF (la parte "después") |

Las consultas Q1, Q2 y Q3 están en el README (sección 4.2). Pégalas en Prometheus > Graph o en Grafana > Explore.

## 8. Recolectar evidencias al terminar

```bash
cd ~/eft
cp evidencias/bitacora_incidente_*.csv evidencias/bitacora_incidente.csv
./cloudwatch/06-recolectar-evidencias.sh
python3 scripts/tiempos_deteccion.py evidencias/bitacora_incidente.csv \
   --prometheus http://localhost:9090 \
   --cloudwatch evidencias/aws/alarmas_historial.json \
   --md evidencias/tiempos_deteccion.md
cat evidencias/tiempos_deteccion.md
```

1. Copia la tabla de `tiempos_deteccion.md` en la sección **4.10** del README (reemplaza la tabla con *(completar)*).
2. Capturas finales: 📸 dashboard de CloudWatch, dashboard de Costos, historial de la alarma, correo de OK y tags (EC2 > Instancia > Tags).
3. Sube todo a GitHub **desde tu PC** (descarga los archivos con `scp` o súbelos por la web de GitHub):

```bash
# desde la EC2, si configuraste git con un token personal:
git add evidencias README.md && git commit -m "Evidencias de la simulación" && git push
```

## 9. Revisión final antes de entregar

- [ ] El repositorio es **público** y el enlace abre desde una ventana de incógnito.
- [ ] Todas las imágenes del README se ven (sin íconos rotos).
- [ ] La tabla 4.10 tiene tus tiempos reales.
- [ ] No hay contraseñas, correo personal ni archivo `.env` en el repositorio.
- [ ] Si usaste más prompts de IA, agrégalos a la declaración.

## 10. Limpieza

```bash
cd ~/ADY1103-Activities/Casos/AndysMotors/demo && ./scripts/escenario.sh apagar-todo
cd ~/eft/monitoreo && docker compose down
```

Luego elimina las alarmas y el dashboard de CloudWatch y **termina** la instancia: el Learner Lab cuenta también las instancias detenidas.
