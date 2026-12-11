| Falla | Encendida (UTC) | Hora del incidente | Detección Prometheus | Detección CloudWatch + SNS | Post-mortem |
|---|---|---|---|---|---|
| `agenda_silenciosa` | 2026-12-10 22:16:03 | 10:12 | AgendaNoPersisteAgendamientos: **2 min 45 s** | AndysMotors-CRITICA-Agenda-AgendamientosNoGuardados: **1 min 59 s** | 3 h 08 min, por reclamo de una sucursal |
| `db_lenta` | 2026-12-10 22:24:53 | 11:05 | LatenciaP95SobreSLO: **6 min 00 s** | no aplica (cubierta por Prometheus) | nunca alertó (CPU RDS 71 %) |
| `gateway_lento` | 2026-12-10 22:30:43 | 11:40 | ProveedorPagosLento: **3 min 00 s** | AndysMotors-ALTA-Pagos-LatenciaSobreSLO: **3 min 28 s** | ticket P3 manual, sin escalar |
| `crm_huerfano` | 2026-12-10 22:35:43 | 12:10 | CRMOportunidadesSinCliente: **4 min 00 s** | AndysMotors-CRITICA-CRM-OportunidadesSinCliente: **2 min 51 s** | nunca alertó |
| `gateway_rechazos` | 2026-12-10 22:39:03 | 12:30 | PagosFallidosSobreNormal: **4 min 30 s** | AndysMotors-CRITICA-Pagos-TasaFallidos: **7 min 56 s** | nunca alertó |
