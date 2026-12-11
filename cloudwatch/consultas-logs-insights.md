# Consultas de CloudWatch Logs Insights (IL 3.1 / 3.3)

Log Group: `/andysmotors/plataformas`. Las tres primeras están también en el dashboard unificado.

## 1. Advertencias y errores por plataforma, minuto a minuto

```
fields @timestamp, servicio, nivel
| filter nivel in ['warn', 'error'] and mensaje != 'escenario de falla modificado'
| stats count(*) as eventos by bin(1m), servicio
```

Se excluye `escenario de falla modificado` porque es una señal del laboratorio, no de un incidente real.

## 2. Agendamientos descartados por sucursal (el dato que tenía la sucursal Maipú)

```
filter mensaje = 'agendamiento descartado sin persistir'
| stats count(*) as descartados, min(@timestamp) as primero, max(@timestamp) as ultimo by sucursal
| sort descartados desc
```

## 3. Trazabilidad de una petición por `request_id`

```
fields @timestamp, servicio, nivel, mensaje, ruta, status, duracion_ms
| filter request_id = 'PEGAR-AQUI-EL-REQUEST-ID'
| sort @timestamp asc
```

Sigue una petición desde el sitio web hasta Agenda, CRM o Pagos: el `request_id` se propaga entre plataformas.

## 4. Latencia de pagos por intervalo (p50, p95, p99)

```
filter servicio = 'pagos' and mensaje = 'peticion atendida' and ruta = '/api/pagos'
| stats pct(duracion_ms, 50) as p50, pct(duracion_ms, 95) as p95, pct(duracion_ms, 99) as p99, count(*) as pagos by bin(2m)
```

Logs Insights sí calcula percentiles reales sobre los logs; la métrica `LatenciaPagosMs` usa el promedio para la alarma.

## 5. Pagos fallidos por código de respuesta e intervalo

```
filter servicio = 'pagos' and mensaje = 'peticion atendida' and ruta = '/api/pagos'
| stats count(*) as pagos by bin(2m), status
```

`402` = rechazado por el proveedor, `502` = error. El porcentaje exacto lo calcula la alarma con Metric Math.

## 6. ¿Qué dependencia falló? (timeouts y errores de red)

```
filter mensaje in ['timeout llamando a una dependencia', 'error de red llamando a una dependencia', 'el proveedor externo devolvio un error']
| stats count(*) as fallas by servicio, destino, mensaje
| sort fallas desc
```
