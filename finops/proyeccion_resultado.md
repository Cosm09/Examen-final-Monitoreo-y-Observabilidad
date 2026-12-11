### Costo de la plataforma de observabilidad (producción)

| Componente | USD/mes |
|---|---:|
| EC2 t3.medium monitoreo (0,0416 USD/h x 730 h) | 30,37 |
| EBS gp3 30 GiB (0,08 USD/GB-mes) | 2,40 |
| CloudWatch Logs ingesta (20 GB x 0,50 USD) | 10,00 |
| CloudWatch Logs almacenamiento (20 GB x 0,03 USD) | 0,60 |
| Métricas personalizadas (8 x 0,30 USD) | 2,40 |
| Alarmas CloudWatch (5 métricas x 0,10 USD) | 0,50 |
| Dashboard CloudWatch unificado (1 x 3 USD) | 3,00 |
| Logs Insights (10 GB escaneados x 0,005 USD) | 0,05 |
| Amazon SNS correo (capa gratuita) | 0,00 |
| **Total AWS** | **49,32** |

| Concepto | CLP |
|---|---:|
| AWS anual (49,32 USD x 12 x 950) | CLP 562.225 |
| Mantención anual (4 h/mes x 12 x CLP 25.000) | CLP 1.200.000 |
| Implementación, una vez (40 h x CLP 25.000) | CLP 1.000.000 |
| **Costo total año 1** | **CLP 2.762.225** |
| Costo AWS por minuto | CLP 1,07 |

### Pérdidas si INC-2026-1114 se repite

Impacto real sin observabilidad: **CLP 154.843.440**.

| Escenario | Ventana de impacto | Pérdida con observabilidad | Pérdida evitada | ROI neto año 1 |
|---|---:|---:|---:|---:|
| Esperado | 48 min | CLP 35.431.319 | **CLP 119.412.121** | 42 veces |
| Conservador | 100 min | CLP 73.815.248 | **CLP 81.028.192** | 28 veces |
| Optimista | 23 min | CLP 16.977.507 | **CLP 137.865.933** | 49 veces |

**Punto de equilibrio:** el costo del año 1 se paga con evitar **10 agendamientos perdidos** en todo el año (o 2,4 reservas pagadas).

**Comparación por minuto:** durante el incidente solo la Agenda perdía CLP 273.683/min; la observabilidad cuesta CLP 1,07/min en AWS.
