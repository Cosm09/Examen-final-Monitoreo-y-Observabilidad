# Taxonomía de etiquetado FinOps (AC-6)

Todas las etiquetas usan **las mismas claves, en PascalCase y sin tildes**, en todos los recursos. Así Cost Explorer y Resource Groups pueden agrupar el gasto por cualquiera de ellas sin limpiar datos a mano.

| Clave | Valores permitidos | Para qué sirve |
|---|---|---|
| `Proyecto` | `andys-motors` | Separa este caso de otros proyectos de la cuenta |
| `Ambiente` | `produccion`, `produccion-simulada`, `desarrollo` | No mezclar el gasto de pruebas con el productivo |
| `CentroCosto` | `TI-Observabilidad`, `TI-Plataformas`, `Comercial` | **A qué presupuesto se carga el gasto**. Es la que usa Finanzas |
| `Componente` | `logs`, `alarmas`, `notificaciones`, `dashboards`, `aplicacion-y-observabilidad`, `metricas` | Qué pieza de la arquitectura genera el costo |
| `Criticidad` | `critica`, `alta`, `media` | Prioriza qué no se puede apagar para ahorrar |
| `Responsable` | usuario del ingeniero | A quién preguntar por el recurso |
| `Evaluacion` | `EFT-ADY1103` | Trazabilidad académica (se omite en producción) |

## Recursos etiquetados y script que lo hace

| Recurso AWS | Componente | Criticidad | Script |
|---|---|---|---|
| Instancia EC2 `andys-motors-eft` | `aplicacion-y-observabilidad` | alta | `cloudwatch/05-etiquetar-ec2.sh` |
| Volumen(es) EBS de la instancia | `aplicacion-y-observabilidad` | alta | `cloudwatch/05-etiquetar-ec2.sh` |
| Interfaz de red (ENI) | `aplicacion-y-observabilidad` | alta | `cloudwatch/05-etiquetar-ec2.sh` |
| Grupo de seguridad | `aplicacion-y-observabilidad` | alta | `cloudwatch/05-etiquetar-ec2.sh` |
| Log Group `/andysmotors/plataformas` | `logs` | alta | `cloudwatch/01-log-group.sh` |
| Tópico SNS `andys-soporte-incidentes` | `notificaciones` | critica | `cloudwatch/03-sns-y-alarmas.sh` |
| 4 alarmas `AndysMotors-*` | `alarmas` | critica / alta | `cloudwatch/03-sns-y-alarmas.sh` |
| Dashboard `AndysMotors-Incidente-Unificado` | `dashboards` | media | `cloudwatch/04-dashboard.sh` (si la API lo permite) |
| Contenedores Prometheus / Grafana / node_exporter | `metricas`, `visualizacion`, `exporter` | — | Etiquetas Docker `cc.*` en `monitoreo/docker-compose.yml` |

Las etiquetas de contenedor (`cc.proyecto`, `cc.componente`) no aparecen en la factura de AWS, pero mantienen la misma taxonomía dentro de la instancia: si mañana el monitoreo se mueve a su propia EC2 o a ECS, las etiquetas ya están definidas.

## Cómo se verifica

```bash
aws resourcegroupstaggingapi get-resources --tag-filters Key=Proyecto,Values=andys-motors \
  --query 'ResourceTagMappingList[].ResourceARN' --output table
```

El script `cloudwatch/06-recolectar-evidencias.sh` guarda esta salida en `evidencias/aws/recursos_etiquetados.json`.

## Limitación del Learner Lab

Para que las etiquetas aparezcan como filtro en Cost Explorer hay que **activarlas como etiquetas de asignación de costos** en *Billing > Cost allocation tags*. El Learner Lab no da acceso a Billing, así que la activación se documenta como paso de producción. En la cuenta de la empresa se activan `Proyecto`, `CentroCosto` y `Componente`.
