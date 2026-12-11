# Guion de la defensa (12-14 minutos)

Modalidad: reunión ejecutiva, **sin consola en vivo**. Hablo como consultor ante la gerencia de Andys Motors. Los tiempos entre paréntesis suman unos 14 minutos: si voy atrasado, acorto las diapositivas 6 y 14.

**Antes de presentar:** los GIF reales ya están en las diapositivas 7, 8 y 9 (se animan en modo presentación). Solo falta pegar tu captura del correo de SNS en el recuadro punteado de la diapositiva 10.

## 1. De 3 horas a 3 minutos

(30 s) Buenos días. Vengo como consultor de observabilidad. En los próximos 12 minutos les voy a mostrar por qué el 14 de noviembre perdimos más de 154 millones de pesos sin que sonara una sola alarma, qué implementé para que no vuelva a pasar y por qué cuesta menos que 10 visitas perdidas al año. La decisión que les pido al final es aprobar esta plataforma para producción.

## 2. El 14 de noviembre perdimos CLP 154 M sin una sola alarma

(1 min) El sábado 14, en plena Feria de Usados Certificados, se encadenaron cuatro fallas: Agenda dejó de guardar visitas pero seguía diciendo 'confirmado', la base de datos se puso lenta por un reporte de Marketing, el proveedor de pagos se saturó y empezó a rechazar casi la mitad de los pagos, y el CRM dejó las oportunidades sin cliente. Lo detectó un cliente en el mesón de Maipú, 3 horas y 8 minutos después. El impacto directo fue de 154,8 millones de pesos.

## 3. Todo estaba en verde: mirábamos el servidor, no el negocio

(1 min) Este es el hallazgo central. Todo lo que mirábamos estaba sano: CPU al 46 %, health checks en 200, balanceador en verde. Pero el health check dice que el proceso vive, no que el negocio funcione. Las señales sí existían: las aplicaciones ya exponían cuántos agendamientos se confirmaban, y los logs registraban cada visita descartada. Nadie las recolectaba ni las leía. Dos de las cinco fallas, Agenda y CRM, no tienen ninguna firma técnica: solo se ven si medimos el resultado del negocio.

## 4. Se rompieron 3 de los 4 compromisos de servicio en un solo día

(45 s) Contra los niveles de servicio corporativos: se incumplieron disponibilidad, latencia de pagos y éxito de negocio. El dato clave: Agenda tuvo 100 % de disponibilidad técnica mientras su éxito de negocio era 0 %. Si solo medimos disponibilidad, esta falla es invisible. Todos mis umbrales de alerta salen de esta tabla.

## 5. Arquitectura: cada herramienta cubre el punto ciego de la otra

(1 min 30 s) La arquitectura tiene dos mitades. A la izquierda, dentro de la EC2: Prometheus recolecta cada 15 segundos las métricas que las plataformas ya exponían, más node_exporter para la máquina. Grafana las muestra en tres tableros. A la derecha, en servicios administrados de AWS: el CloudWatch Agent centraliza los logs de las seis plataformas, seis filtros convierten eventos como 'agendamiento descartado' en métricas, y las alarmas avisan por correo con SNS. Decisión de red: Prometheus se une a la red Docker del caso y llega a cada plataforma por su nombre de contenedor; node_exporter usa la red del host para medir la EC2 real.

## 6. Por qué Prometheus + Grafana + CloudWatch y no otra opción

(1 min) ¿Por qué esta combinación? Solo CloudWatch fue lo que falló, y llevar todas las métricas de aplicación allí sale caro: 0,30 dólares por serie. Los servicios administrados de AWS serían el paso siguiente a gran escala, pero no están en el Learner Lab. La opción elegida aprovecha que las métricas ya existían: Prometheus las lee sin costo por serie, y dejamos en CloudWatch solo lo crítico: logs, 8 métricas y las alarmas, que funcionan aunque nuestra EC2 se caiga. En producción, el monitoreo va en su propia instancia, y eso ya está en el presupuesto.

## 7. Infraestructura: aísla dónde está la falla

(1 min) Dashboard técnico. Aquí ven cuando se enciende db_lenta: el p95 de stock, agenda, CRM y pagos pasa a amarillo y rojo. Después, con gateway_lento, solo se dispara la latencia del proveedor externo, y la CPU sigue verde. Este panel, la consulta PromQL número 2, es la que el 14 de noviembre habría evitado tratar los pagos como un ticket P3: dice en segundos que el problema es el tercero y no nuestra infraestructura.

## 8. Negocio: la falla de 3 horas, visible en 2 minutos

(1 min 15 s) Este es el tablero para la gerencia comercial, sin jerga. Miren el panel central: visitas pedidas en azul, registradas en verde. Cuando se activa la falla de Agenda, la verde cae a cero y la azul sigue. El indicador grande pasa de verde a rojo. Eso que tardamos 3 horas en descubrir, aquí se ve en el primer refresco. A la derecha, las visitas perdidas por sucursal: exactamente la lista que habríamos necesitado para recontactar clientes.

## 9. Costos y pérdidas: cuánto perdemos por minuto

(1 min) El tablero para finanzas. Traduce cada visita perdida a 279.720 pesos, cada oportunidad huérfana a 186.480 y cada pago fallido sobre lo normal a su valor esperado. Durante la simulación la pérdida pasa de cero a rojo. La línea azul punteada abajo es lo que cuesta la observabilidad por minuto: un peso. Esta pantalla es la que permite escalar con argumentos: 'estamos perdiendo 300 mil pesos por minuto' se escala; 'los pagos están lentos' quedó como P3.

## 10. Trazabilidad: del log al correo de soporte en ~3 minutos

(2 min) Esta es la parte más importante: la trazabilidad de la métrica personalizada. Uno: cuando Agenda descarta un agendamiento, escribe una línea JSON con la sucursal. Dos: el CloudWatch Agent la envía al Log Group centralizado, stream agenda. Tres: un filtro métrico convierte cada línea en un punto de la métrica AgendamientosDescartados. Cuatro: la alarma exige al menos uno por minuto durante dos minutos seguidos; en operación normal el valor es exactamente cero, y un solo descartado por minuto ya rompe el SLA de 98 %. Cinco: SNS manda el correo a soporte. Aquí ven la métrica cruzando el umbral, la alarma en rojo y el correo que recibí, con su hora. Además la alarma avisa cuando vuelve a OK.

## 11. Cada alerta nace de un SLA o de un dato del rubro

(1 min 15 s) ¿Por qué estos umbrales y no otros? Cada uno sale de un SLA o del rubro. La alerta de Agenda usa el SLA de éxito de 98 %, y como lo normal es cero descartes, no hay ruido que filtrar. Pagos usa la tasa normal de rechazo del rubro, 4 %; alerto al 10 %, dos veces y media lo normal, con ventanas de 5 minutos porque en un minuto hay muy pocos pagos y un rechazo normal ya parecería 11 %. La latencia usa el SLO de 2 segundos. La tolerancia, de 2 a 3 minutos, evita alertar por un pico aislado sin perder la detección temprana. Y la CPU, la única alarma que teníamos, la bajo a aviso.

## 12. Resultado: detección en minutos, no en horas

(45 s) El post-mortem tardó 188 minutos en detectar la falla de Agenda, y no por una alerta. En mi simulación en AWS la alarma de CloudWatch se disparó en 1 minuto 59 segundos y SNS avisó a soporte: unas 95 veces más rápido. Las cinco fallas se detectaron solas en menos de 8 minutos; la de pagos es la más lenta a propósito, porque usa ventanas de 5 minutos para no dar falsas alarmas. Un detalle técnico: el simulador acelera el reloj, pero las alarmas evalúan en tiempo real, así que estos minutos son los que tardaría en un incidente verdadero.

## 13. CLP 2,8 M al año para evitar CLP 119 M en un solo incidente

(1 min 30 s) Ahora la decisión de inversión. La plataforma cuesta 49 dólares al mes en AWS, unos 47 mil pesos, incluyendo una instancia dedicada al monitoreo. Sumando implementación y mantención, el primer año son 2,76 millones de pesos. Si el incidente del 14 de noviembre se repite, con detección en 3 minutos, 15 para reaccionar y 30 para mitigar, la ventana baja de casi 5 horas a 48 minutos y la pérdida cae de 154,8 a 35,4 millones. Son 119 millones evitados: 42 veces el costo. Incluso en el escenario conservador, con 100 minutos de respuesta, se evitan 81 millones. Y el punto de equilibrio: basta con no perder 10 visitas en todo el año.

## 14. Cada peso de observabilidad tiene dueño y está optimizado

(1 min) Para que este gasto sea gobernable, todos los recursos llevan la misma taxonomía de etiquetas: proyecto, ambiente, centro de costo, componente, criticidad y responsable. Incluye los recursos secundarios, volúmenes y tarjetas de red, que son los que suelen quedar sin dueño en la factura. Así Finanzas puede ver mes a mes cuánto cuesta la observabilidad y cargarla a TI-Observabilidad. Y está optimizada: lo masivo va a Prometheus, a CloudWatch solo lo crítico, con retención definida.

## 15. Recomendación: aprobar la plataforma para producción

(45 s) Para cerrar: el problema no era la falta de datos, era la falta de observación. Esta plataforma detecta en unos 3 minutos lo que tardamos 3 horas en ver, dice dónde está la falla y cuánto dinero perdemos, y cuesta alrededor de un peso por minuto. Recomiendo aprobarla para producción, en una instancia dedicada, junto con las acciones de proceso del post-mortem, porque la observabilidad acorta los incidentes pero no los evita. Quedo atento a sus preguntas.

## Preguntas probables y cómo responderlas

- **¿Por qué no usar solo CloudWatch?** Ya lo teníamos y estaba en verde. Además, cada serie personalizada cuesta 0,30 USD; las métricas de aplicación van a Prometheus sin costo por serie y a CloudWatch solo las 8 que necesitan alarma.
- **¿Qué pasa si se cae la EC2 donde corre Prometheus?** Por eso la alarma crítica está en CloudWatch, que es administrado y notifica aunque la EC2 caiga. En producción el monitoreo va en una instancia dedicada, ya incluida en el costo.
- **¿Por qué el umbral de Agenda es ≥ 1 y no un porcentaje?** Porque en operación normal el valor es exactamente 0: no hay ruido que filtrar, y un descartado por minuto ya rompe el SLA de 98 %. Los 2 minutos consecutivos evitan alertar por un evento aislado.
- **¿Por qué 5 minutos en la alarma de pagos?** Con ~9 pagos por minuto, un rechazo normal ya sería 11 % en 1 minuto. En 5 minutos el 4 % normal queda lejos del 10 %. Es la misma ventana que Prometheus (rate 5m).
- **¿De dónde salen los valores en pesos?** De la sección 4.2 del post-mortem: margen de CLP 1.332.000 por la conversión de cada evento (21 %, 14 % y 85 %).
- **¿Y si el volumen de logs es mayor que 20 GB?** Lo mido en vivo con AWS/Logs IncomingBytes. Aunque fuera 5 veces mayor (+40 USD/mes), el ROI sigue sobre 25 veces.
- **¿La observabilidad evita el incidente?** No, lo acorta. Por eso recomiendo además AC-8, AC-9 y AC-10 (proceso y desarrollo).
- **¿Por qué la disponibilidad de Pagos no alerta?** Porque el proveedor tiene ~1 % de errores normales y la alerta sonaría todo el día. Pagos se vigila con la tasa de fallidos contra la línea base del rubro. Hallazgo: hay que renegociar el SLA del proveedor.
