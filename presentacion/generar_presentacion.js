// Genera presentacion/EFT_AndysMotors_Observabilidad.pptx
// Uso: node presentacion/generar_presentacion.js
const pptxgen = require("pptxgenjs");
const React = require("react");
const ReactDOMServer = require("react-dom/server");
const sharp = require("sharp");
const fa = require("react-icons/fa");
const path = require("path");
const { applyTheme } = require(process.env.APPLY_THEME);

const THEME = {
  name: "Andys Observabilidad",
  headFontFace: "Arial",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "1F2328", lt1: "FFFFFF", dk2: "2B3440", lt2: "F1F3F5",
    accent1: "D7263D", accent2: "E89B1C", accent3: "2E9E6B",
    accent4: "1B6CA8", accent5: "6C757D", accent6: "5B4B8A",
    hlink: "1B6CA8", folHlink: "5B4B8A",
  },
};
const H = THEME.colors;

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = "Plan de observabilidad Andys Motors";
pres.author = "Hernán Torres Mancilla";
const C = pres.SchemeColor;

// ---------- Layouts ----------
pres.defineSlideMaster({
  title: "PORTADA",
  background: { color: C.text1 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.8, y: 2.2, w: 11.7, h: 1.6, fontSize: 44, bold: true, color: C.background1, valign: "bottom", align: "left" }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: 0.8, y: 3.9, w: 11.7, h: 1.4, fontSize: 20, color: C.background2, valign: "top" }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "CONTENIDO",
  background: { color: C.background1 },
  margin: [0.5, 0.6, 0.6, 0.6],
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.35, w: 12.1, h: 0.9, fontSize: 28, bold: true, color: C.text1, valign: "middle", align: "left" }, text: "" } },
    { text: { text: "Andys Motors · Plan de observabilidad · EFT ADY1103", options: { x: 0.6, y: 7.0, w: 8, h: 0.3, fontSize: 10, color: C.accent5 } } },
  ],
  slideNumber: { x: 12.2, y: 7.0, w: 0.6, h: 0.3, fontSize: 10, color: C.accent5, align: "right" },
});

// ---------- Iconos ----------
async function icono(Comp, color) {
  const svg = ReactDOMServer.renderToStaticMarkup(React.createElement(Comp, { color: "#" + color, size: 256 }));
  const buf = await sharp(Buffer.from(svg)).png().toBuffer();
  return "image/png;base64," + buf.toString("base64");
}
function circuloIcono(slide, data, x, y, d, colorFondo, nombre) {
  slide.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: colorFondo }, line: { color: colorFondo }, objectName: nombre + "-circulo" });
  slide.addImage({ data, x: x + d * 0.25, y: y + d * 0.25, w: d * 0.5, h: d * 0.5, objectName: nombre + "-icono" });
}
function tx(slide, text, opts) { slide.addText(text, { isTextBox: true, ...opts }); }

const fs = require("fs");
const { imageSize } = (() => { try { return require("image-size"); } catch (e) { return {}; } })();
function placeholderEvidencia(slide, x, y, w, h, archivo, nombre) {
  const ruta = path.join(__dirname, "..", "evidencias", archivo.split(" + ")[0].replace(/^evidencias\//, ""));
  if (fs.existsSync(ruta)) {
    // Evidencia real: se inserta la imagen (o GIF animado) ajustada al recuadro
    const sharpMeta = require("child_process").execFileSync("python3", ["-c",
      "import sys;from PIL import Image;im=Image.open(sys.argv[1]);print(im.width,im.height)", ruta]).toString().trim().split(" ").map(Number);
    const [iw, ih] = sharpMeta; const r = Math.min(w / iw, h / ih);
    const ww = iw * r, hh = ih * r;
    slide.addImage({ path: ruta, x: x + (w - ww) / 2, y: y + (h - hh) / 2, w: ww, h: hh, objectName: nombre,
      altText: "Evidencia: " + archivo });
    return;
  }
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, {
    x, y, w, h, rectRadius: 0.08, fill: { color: C.background2 },
    line: { color: C.accent5, width: 1.5, dashType: "dash" }, objectName: nombre,
  });
  tx(slide, [
    { text: "Insertar aquí el GIF o la captura", options: { bold: true, fontSize: 16, color: C.text2, breakLine: true } },
    { text: archivo, options: { fontSize: 14, color: C.accent4, fontFace: "Courier New" } },
  ], { x, y, w, h, align: "center", valign: "middle", objectName: nombre + "-texto" });
}

(async () => {
  const I = {
    alarma: await icono(fa.FaBell, "FFFFFF"),
    reloj: await icono(fa.FaClock, "FFFFFF"),
    dinero: await icono(fa.FaDollarSign, "FFFFFF"),
    calendario: await icono(fa.FaCalendarTimes, "FFFFFF"),
    servidor: await icono(fa.FaServer, "FFFFFF"),
    grafico: await icono(fa.FaChartLine, "FFFFFF"),
    nube: await icono(fa.FaCloud, "FFFFFF"),
    etiqueta: await icono(fa.FaTags, "FFFFFF"),
    ojo: await icono(fa.FaEyeSlash, "FFFFFF"),
    check: await icono(fa.FaCheckCircle, "FFFFFF"),
  };

  // ============ 1. Portada ============
  pres.addSection({ title: "Apertura" });
  let s = pres.addSlide({ masterName: "PORTADA", sectionTitle: "Apertura" });
  s.addText("De 3 horas a 3 minutos", { placeholder: "title" });
  s.addText("Plan de observabilidad para Andys Motors tras el incidente INC-2026-1114\nHernán Torres Mancilla · Ingeniero de Observabilidad e Infraestructura · ADY1103", { placeholder: "body" });
  // motivo semáforo
  [["accent1", 0], ["accent2", 1], ["accent3", 2]].forEach(([c, i]) =>
    s.addShape(pres.shapes.OVAL, { x: 0.8 + i * 0.55, y: 1.45, w: 0.4, h: 0.4, fill: { color: C[c] }, line: { color: C[c] }, objectName: "semaforo-" + i }));
  s.addNotes("(30 s) Buenos días. Vengo como consultor de observabilidad. En los próximos 12 minutos les voy a mostrar por qué el 14 de noviembre perdimos más de 154 millones de pesos sin que sonara una sola alarma, qué implementé para que no vuelva a pasar y por qué cuesta menos que 10 visitas perdidas al año. La decisión que les pido al final es aprobar esta plataforma para producción.");

  // ============ 2. El incidente en números ============
  pres.addSection({ title: "Problema" });
  s = pres.addSlide({ masterName: "CONTENIDO", sectionTitle: "Problema" });
  s.addText("El 14 de noviembre perdimos CLP 154 M sin una sola alarma", { placeholder: "title" });
  const stats = [
    ["3 h 08 min", "hasta detectarlo, por un reclamo en la sucursal Maipú", "accent1", I.reloj],
    ["0", "alertas automáticas en 4 h 38 min de falla", "accent1", I.alarma],
    ["486", "clientes con una visita confirmada que no existía", "accent2", I.calendario],
    ["CLP 154,8 M", "de impacto directo, más 38 reseñas de 1 estrella", "accent1", I.dinero],
  ];
  stats.forEach(([n, l, c, ic], i) => {
    const x = 0.6 + i * 3.08;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.6, w: 2.8, h: 4.2, rectRadius: 0.1, fill: { color: C.background2 }, line: { color: C.background2 }, objectName: "tarjeta-stat-" + i });
    circuloIcono(s, ic, x + 0.3, 1.9, 0.8, C[c], "stat-" + i);
    tx(s, n, { x: x + 0.2, y: 2.9, w: 2.4, h: 1.1, fontSize: 27, bold: true, color: C[c], fontFace: "Arial", margin: 0, valign: "middle" });
    tx(s, l, { x: x + 0.2, y: 4.0, w: 2.4, h: 1.5, fontSize: 15, color: C.text2, margin: 0, valign: "top" });
  });
  tx(s, "Campaña Feria de Usados Certificados: el día de mayor tráfico del semestre.", { x: 0.6, y: 6.1, w: 12, h: 0.5, fontSize: 14, italic: true, color: C.accent5 });
  s.addNotes("(1 min) El sábado 14, en plena Feria de Usados Certificados, se encadenaron cuatro fallas: Agenda dejó de guardar visitas pero seguía diciendo 'confirmado', la base de datos se puso lenta por un reporte de Marketing, el proveedor de pagos se saturó y empezó a rechazar casi la mitad de los pagos, y el CRM dejó las oportunidades sin cliente. Lo detectó un cliente en el mesón de Maipú, 3 horas y 8 minutos después. El impacto directo fue de 154,8 millones de pesos.");

  // ============ 3. Por qué no lo vimos ============
  s = pres.addSlide({ masterName: "CONTENIDO", sectionTitle: "Problema" });
  s.addText("Todo estaba en verde: mirábamos el servidor, no el negocio", { placeholder: "title" });
  const filas3 = [
    ["CPU de la EC2", "46 %, sana", "La carga nunca fue el problema"],
    ["Health checks /health", "200 OK en las 6 plataformas", "El proceso vivía; el negocio no"],
    ["Balanceador HAProxy", "Todos los backends en verde", "Agenda respondía 201 sin guardar"],
    ["Métricas de negocio", "Existían, nadie las recolectaba", "Agendamientos confirmados: plano desde 10:12"],
    ["Logs de Agenda", "Archivo local en cada servidor", "Cientos de 'descartado sin persistir'"],
  ];
  const hdr = (t, c) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C[c] }, fontSize: 15 } });
  s.addTable([
    [hdr("Lo que mirábamos", "text2"), hdr("Lo que mostraba", "accent3"), hdr("Lo que realmente pasaba", "accent1")],
    ...filas3.map(r => r.map((t, j) => ({ text: t, options: { fontSize: 14, color: C.text1, bold: j === 0 } }))),
  ], { x: 0.6, y: 1.5, w: 8.2, colW: [2.4, 2.7, 3.1], rowH: 0.62, border: { type: "solid", pt: 0.5, color: "D0D4D9" }, fill: { color: C.background1 }, valign: "middle", objectName: "tabla-ceguera" });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 9.2, y: 1.5, w: 3.5, h: 3.75, rectRadius: 0.1, fill: { color: C.text1 }, line: { color: C.text1 }, objectName: "causa-raiz" });
  circuloIcono(s, I.ojo, 9.5, 1.75, 0.7, C.accent1, "causa");
  tx(s, [
    { text: "Causa raíz", options: { bold: true, fontSize: 18, color: C.background1, breakLine: true } },
    { text: "La observabilidad se diseñó desde la infraestructura, no desde los resultados del negocio.", options: { fontSize: 15, color: C.background2 } },
  ], { x: 9.5, y: 2.6, w: 3.0, h: 2.5, valign: "top", margin: 0 });
  tx(s, "2 de las 5 fallas no tienen ninguna señal técnica: solo las ve una métrica de negocio.", { x: 0.6, y: 5.6, w: 12.1, h: 0.6, fontSize: 18, bold: true, color: C.accent1 });
  s.addNotes("(1 min) Este es el hallazgo central. Todo lo que mirábamos estaba sano: CPU al 46 %, health checks en 200, balanceador en verde. Pero el health check dice que el proceso vive, no que el negocio funcione. Las señales sí existían: las aplicaciones ya exponían cuántos agendamientos se confirmaban, y los logs registraban cada visita descartada. Nadie las recolectaba ni las leía. Dos de las cinco fallas, Agenda y CRM, no tienen ninguna firma técnica: solo se ven si medimos el resultado del negocio.");

  // ============ 4. SLA/SLO ============
  s = pres.addSlide({ masterName: "CONTENIDO", sectionTitle: "Problema" });
  s.addText("Se rompieron 3 de los 4 compromisos de servicio en un solo día", { placeholder: "title" });
  const sem = (t, c) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C[c] }, align: "center", fontSize: 14 } });
  const cel = (t, b) => ({ text: t, options: { fontSize: 14, color: C.text1, bold: !!b } });
  s.addTable([
    [hdr("Indicador (SLI)", "text2"), hdr("Meta SLO", "text2"), hdr("Compromiso SLA", "text2"), hdr("Observado", "text2"), hdr("Resultado", "text2")],
    [cel("Disponibilidad técnica", 1), cel("≥ 99,5 %"), cel("≥ 99,0 %"), cel("98,6 % (Pagos 85,9 %)"), sem("Incumplido", "accent1")],
    [cel("Latencia p95 · Sitio web", 1), cel("≤ 2 s"), cel("≤ 3 s"), cel("1,9 s"), sem("Al límite", "accent2")],
    [cel("Latencia p95 · Pagos", 1), cel("≤ 2 s"), cel("≤ 3 s"), cel("7,4 s"), sem("Incumplido", "accent1")],
    [cel("Éxito de negocio · Agenda", 1), cel("≥ 99 %"), cel("≥ 98 %"), cel("0 % de 10:12 a 14:50"), sem("Incumplido", "accent1")],
  ], { x: 0.6, y: 1.5, w: 12.1, colW: [3.3, 1.8, 2.2, 2.9, 1.9], rowH: 0.65, border: { type: "solid", pt: 0.5, color: "D0D4D9" }, valign: "middle", objectName: "tabla-sla" });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y: 5.1, w: 12.1, h: 1.3, rectRadius: 0.1, fill: { color: C.background2 }, line: { color: C.background2 }, objectName: "nota-sla" });
  tx(s, [
    { text: "Agenda tuvo 100 % de disponibilidad técnica y 0 % de éxito de negocio. ", options: { bold: true, color: C.text1 } },
    { text: "Por eso el plan mide el éxito de negocio con la misma prioridad que la disponibilidad y la latencia. El presupuesto de error del mes se agotó en un día.", options: { color: C.text2 } },
  ], { x: 0.9, y: 5.1, w: 11.5, h: 1.3, fontSize: 16, valign: "middle", margin: 0 });
  s.addNotes("(45 s) Contra los niveles de servicio corporativos: se incumplieron disponibilidad, latencia de pagos y éxito de negocio. El dato clave: Agenda tuvo 100 % de disponibilidad técnica mientras su éxito de negocio era 0 %. Si solo medimos disponibilidad, esta falla es invisible. Todos mis umbrales de alerta salen de esta tabla.");

  // ============ 5. Arquitectura ============
  pres.addSection({ title: "Solución" });
  s = pres.addSlide({ masterName: "CONTENIDO", sectionTitle: "Solución" });
  s.addText("Arquitectura: cada herramienta cubre el punto ciego de la otra", { placeholder: "title" });
  const caja = (x, y, w, h, titulo, sub, color, nombre) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.08, fill: { color }, line: { color }, objectName: nombre });
    tx(s, [{ text: titulo, options: { bold: true, fontSize: 15, color: C.background1, breakLine: true } }, { text: sub, options: { fontSize: 12, color: C.background1 } }],
      { x, y, w, h, align: "center", valign: "middle", margin: 0.05, objectName: nombre + "-t" });
  };
  const flecha = (x1, y1, x2, y2, n) => s.addShape(pres.shapes.LINE, { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1) || 0.001, h: Math.abs(y2 - y1) || 0.001, flipV: y2 < y1, line: { color: H.accent5, width: 2, endArrowType: "triangle" }, objectName: n });
  // marco EC2
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y: 1.45, w: 7.4, h: 4.9, rectRadius: 0.1, fill: { color: C.background2 }, line: { color: C.accent5, width: 1, dashType: "dash" }, objectName: "marco-ec2" });
  tx(s, "EC2 t3.medium · Amazon Linux 2023", { x: 0.8, y: 1.5, w: 5, h: 0.4, fontSize: 13, bold: true, color: C.text2 });
  caja(0.9, 2.0, 3.2, 1.1, "6 plataformas + HAProxy", "/metrics: técnicas y de negocio", C.text2, "a-plataformas");
  caja(0.9, 3.6, 3.2, 1.1, "Prometheus", "scrape 15 s · 17 reglas · 11 alertas", C.accent1, "a-prometheus");
  caja(0.9, 5.05, 3.2, 1.1, "Grafana", "3 dashboards como código", C.accent2, "a-grafana");
  caja(4.5, 3.6, 3.2, 1.1, "node_exporter", "CPU, RAM, disco y red de la EC2", C.accent5, "a-node");
  caja(4.5, 2.0, 3.2, 1.1, "CloudWatch Agent", "6 archivos de log JSON", C.accent4, "a-agente");
  flecha(2.5, 3.1, 2.5, 3.6, "f1"); flecha(2.5, 4.7, 2.5, 5.05, "f2"); flecha(4.5, 4.15, 4.1, 4.15, "f3");
  // AWS
  caja(8.6, 1.45, 4.1, 0.95, "CloudWatch Logs", "/andysmotors/plataformas · 30 días", C.accent4, "a-logs");
  caja(8.6, 2.75, 4.1, 0.95, "6 filtros métricos", "namespace AndysMotors", C.accent4, "a-filtros");
  caja(8.6, 4.05, 4.1, 0.95, "4 alarmas + dashboard unificado", "Metric Math sobre SLO", C.accent1, "a-alarmas");
  caja(8.6, 5.35, 4.1, 0.95, "Amazon SNS", "correo automático a soporte", C.accent3, "a-sns");
  flecha(7.7, 2.55, 8.6, 1.95, "f4"); flecha(10.65, 2.4, 10.65, 2.75, "f5"); flecha(10.65, 3.7, 10.65, 4.05, "f6"); flecha(10.65, 5.0, 10.65, 5.35, "f7");
  tx(s, "Infraestructura → Prometheus · Negocio → Prometheus + Logs · Costos → reglas en CLP + AWS/Logs", { x: 0.6, y: 6.45, w: 12.1, h: 0.4, fontSize: 13, italic: true, color: C.accent5 });
  s.addNotes("(1 min 30 s) La arquitectura tiene dos mitades. A la izquierda, dentro de la EC2: Prometheus recolecta cada 15 segundos las métricas que las plataformas ya exponían, más node_exporter para la máquina. Grafana las muestra en tres tableros. A la derecha, en servicios administrados de AWS: el CloudWatch Agent centraliza los logs de las seis plataformas, seis filtros convierten eventos como 'agendamiento descartado' en métricas, y las alarmas avisan por correo con SNS. Decisión de red: Prometheus se une a la red Docker del caso y llega a cada plataforma por su nombre de contenedor; node_exporter usa la red del host para medir la EC2 real.");

  // ============ 6. Por qué esta arquitectura ============
  s = pres.addSlide({ masterName: "CONTENIDO", sectionTitle: "Solución" });
  s.addText("Por qué Prometheus + Grafana + CloudWatch y no otra opción", { placeholder: "title" });
  const alts = [
    ["Solo CloudWatch", "Es lo que había y falló. Llevar cientos de series de aplicación a CloudWatch cuesta 0,30 USD cada una.", "accent5", "Descartada"],
    ["Servicios administrados (AMP + AMG)", "Ideal a gran escala, pero no está disponible en el Learner Lab y cobra por muestra ingerida.", "accent5", "Fase 2"],
    ["Prometheus + Grafana + CloudWatch", "Prometheus lee gratis las métricas que ya existían. CloudWatch centraliza logs y alarma aunque la EC2 caiga.", "accent3", "Elegida"],
  ];
  alts.forEach(([t, d, c, etiqueta], i) => {
    const x = 0.6 + i * 4.1;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.6, w: 3.8, h: 3.9, rectRadius: 0.1, fill: { color: i === 2 ? C.text1 : C.background2 }, line: { color: i === 2 ? C.text1 : C.background2 }, shadow: i === 2 ? { type: "outer", color: "000000", opacity: 0.25, blur: 8, offset: 3, angle: 90 } : undefined, objectName: "alt-" + i });
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x + 0.3, y: 1.9, w: 1.6, h: 0.45, rectRadius: 0.2, fill: { color: C[c] }, line: { color: C[c] }, objectName: "alt-badge-" + i });
    tx(s, etiqueta, { x: x + 0.3, y: 1.9, w: 1.6, h: 0.45, fontSize: 13, bold: true, color: C.background1, align: "center", valign: "middle", margin: 0 });
    tx(s, t, { x: x + 0.3, y: 2.55, w: 3.2, h: 0.9, fontSize: 18, bold: true, color: i === 2 ? C.background1 : C.text1, margin: 0, valign: "top" });
    tx(s, d, { x: x + 0.3, y: 3.45, w: 3.2, h: 1.9, fontSize: 15, color: i === 2 ? C.background2 : C.text2, margin: 0, valign: "top" });
  });
  tx(s, "En producción el monitoreo va en una EC2 dedicada (ya incluida en el costo) para que una caída de la aplicación no apague la vigilancia.", { x: 0.6, y: 5.8, w: 12.1, h: 0.7, fontSize: 15, color: C.text2 });
  s.addNotes("(1 min) ¿Por qué esta combinación? Solo CloudWatch fue lo que falló, y llevar todas las métricas de aplicación allí sale caro: 0,30 dólares por serie. Los servicios administrados de AWS serían el paso siguiente a gran escala, pero no están en el Learner Lab. La opción elegida aprovecha que las métricas ya existían: Prometheus las lee sin costo por serie, y dejamos en CloudWatch solo lo crítico: logs, 8 métricas y las alarmas, que funcionan aunque nuestra EC2 se caiga. En producción, el monitoreo va en su propia instancia, y eso ya está en el presupuesto.");

  // ============ 7-9. Dashboards ============
  pres.addSection({ title: "Evidencias" });
  const dash = [
    ["Infraestructura: aísla dónde está la falla", "evidencias/gifs/01-infraestructura.gif", "accent4", I.servidor, [
      ["Latencia p95 con semáforo", "verde < 2 s (SLO), amarillo hasta 3 s, rojo > 3 s (SLA)"],
      ["p95 del proveedor externo", "se dispara con gateway_lento mientras la CPU sigue verde"],
      ["3 consultas PromQL", "latencia p95, dependencias y disponibilidad por plataforma"],
    ], "(1 min) Dashboard técnico. Aquí ven cuando se enciende db_lenta: el p95 de stock, agenda, CRM y pagos pasa a amarillo y rojo. Después, con gateway_lento, solo se dispara la latencia del proveedor externo, y la CPU sigue verde. Este panel, la consulta PromQL número 2, es la que el 14 de noviembre habría evitado tratar los pagos como un ticket P3: dice en segundos que el problema es el tercero y no nuestra infraestructura."],
    ["Negocio: la falla de 3 horas, visible en 2 minutos", "evidencias/gifs/02-negocio.gif", "accent3", I.grafico, [
      ["Visitas pedidas vs. registradas", "las líneas se separan apenas Agenda deja de guardar"],
      ["Visitas no registradas por sucursal", "el dato que Maipú descubrió a las 13:20"],
      ["Pagos y oportunidades", "% rechazados (normal 4 %) y oportunidades con cliente"],
    ], "(1 min 15 s) Este es el tablero para la gerencia comercial, sin jerga. Miren el panel central: visitas pedidas en azul, registradas en verde. Cuando se activa la falla de Agenda, la verde cae a cero y la azul sigue. El indicador grande pasa de verde a rojo. Eso que tardamos 3 horas en descubrir, aquí se ve en el primer refresco. A la derecha, las visitas perdidas por sucursal: exactamente la lista que habríamos necesitado para recontactar clientes."],
    ["Costos y pérdidas: cuánto perdemos por minuto", "evidencias/gifs/03-costos-perdidas.gif", "accent1", I.dinero, [
      ["Pérdida estimada AHORA", "en CLP por minuto, con los parámetros del post-mortem"],
      ["Pérdida por causa vs. costo de observar", "áreas que crecen frente a una línea plana de ~CLP 1/min"],
      ["Minutos de falla que pagan un año", "convierte la falla en una decisión de inversión"],
    ], "(1 min) El tablero para finanzas. Traduce cada visita perdida a 279.720 pesos, cada oportunidad huérfana a 186.480 y cada pago fallido sobre lo normal a su valor esperado. Durante la simulación la pérdida pasa de cero a rojo. La línea azul punteada abajo es lo que cuesta la observabilidad por minuto: un peso. Esta pantalla es la que permite escalar con argumentos: 'estamos perdiendo 300 mil pesos por minuto' se escala; 'los pagos están lentos' quedó como P3."],
  ];
  dash.forEach(([titulo, archivo, c, ic, puntos, nota], k) => {
    s = pres.addSlide({ masterName: "CONTENIDO", sectionTitle: "Evidencias" });
    s.addText(titulo, { placeholder: "title" });
    placeholderEvidencia(s, 0.6, 1.5, 7.9, 5.1, archivo, "evidencia-dashboard-" + (k + 1));
    puntos.forEach(([a, b], i) => {
      const y = 1.6 + i * 1.65;
      circuloIcono(s, ic, 8.85, y, 0.6, C[c], `d${k}-p${i}`);
      tx(s, [{ text: a, options: { bold: true, fontSize: 16, color: C.text1, breakLine: true } }, { text: b, options: { fontSize: 14, color: C.text2 } }],
        { x: 9.6, y: y - 0.05, w: 3.1, h: 1.45, valign: "top", margin: 0 });
    });
    s.addNotes(nota);
  });

  // ============ 10. Trazabilidad ============
  s = pres.addSlide({ masterName: "CONTENIDO", sectionTitle: "Evidencias" });
  s.addText("Trazabilidad: del log al correo de soporte en ~3 minutos", { placeholder: "title" });
  const pasos = [
    ["1", "Log JSON", "agenda escribe 'descartado sin persistir' + sucursal", "accent5"],
    ["2", "CloudWatch Logs", "el agente lo envía al stream agenda", "accent4"],
    ["3", "Filtro métrico", "AgendamientosDescartados = 1", "accent4"],
    ["4", "Alarma", "≥ 1 por min, 2 de 2 min → ALARM", "accent1"],
    ["5", "SNS", "correo automático a soporte", "accent3"],
  ];
  pasos.forEach(([n, t, d, c], i) => {
    const x = 0.6 + i * 2.47;
    s.addShape(pres.shapes.OVAL, { x: x + 0.75, y: 1.5, w: 0.7, h: 0.7, fill: { color: C[c] }, line: { color: C[c] }, objectName: "paso-" + n });
    tx(s, n, { x: x + 0.75, y: 1.5, w: 0.7, h: 0.7, fontSize: 20, bold: true, color: C.background1, align: "center", valign: "middle", margin: 0 });
    if (i < 4) s.addShape(pres.shapes.LINE, { x: x + 1.55, y: 1.85, w: 1.6, h: 0, line: { color: H.accent5, width: 2, endArrowType: "triangle" }, objectName: "paso-flecha-" + n });
    tx(s, [{ text: t, options: { bold: true, fontSize: 15, color: C.text1, breakLine: true } }, { text: d, options: { fontSize: 13, color: C.text2 } }],
      { x, y: 2.35, w: 2.2, h: 1.2, align: "center", valign: "top", margin: 0 });
  });
  placeholderEvidencia(s, 0.6, 3.8, 5.9, 2.9, "capturas/cw-alarma-agenda-ALARM.jpg", "evidencia-traza-1");
  placeholderEvidencia(s, 6.8, 3.8, 5.9, 2.9, "capturas/sns-correo-alarma.png", "evidencia-traza-2");
  s.addNotes("(2 min) Esta es la parte más importante: la trazabilidad de la métrica personalizada. Uno: cuando Agenda descarta un agendamiento, escribe una línea JSON con la sucursal. Dos: el CloudWatch Agent la envía al Log Group centralizado, stream agenda. Tres: un filtro métrico convierte cada línea en un punto de la métrica AgendamientosDescartados. Cuatro: la alarma exige al menos uno por minuto durante dos minutos seguidos; en operación normal el valor es exactamente cero, y un solo descartado por minuto ya rompe el SLA de 98 %. Cinco: SNS manda el correo a soporte. Aquí ven la métrica cruzando el umbral, la alarma en rojo y el correo que recibí, con su hora. Además la alarma avisa cuando vuelve a OK.");

  // ============ 11. Umbrales ============
  s = pres.addSlide({ masterName: "CONTENIDO", sectionTitle: "Evidencias" });
  s.addText("Cada alerta nace de un SLA o de un dato del rubro", { placeholder: "title" });
  const c2 = (t, b, col) => ({ text: t, options: { fontSize: 13, color: col ? C[col] : C.text1, bold: !!b } });
  s.addTable([
    [hdr("Alerta", "text2"), hdr("Umbral", "text2"), hdr("Tolerancia", "text2"), hdr("Fundamento", "text2"), hdr("Detecta", "text2")],
    [c2("Visitas no guardadas", 1), c2("≥ 1/min · < 98 % éxito", 1, "accent1"), c2("2 min"), c2("SLA éxito ≥ 98 %. Normal = 0 descartes"), c2("agenda_silenciosa")],
    [c2("Pagos fallidos", 1), c2("> 10 %", 1, "accent1"), c2("2 × 5 min"), c2("Rechazo normal del rubro 4 % (×2,5)"), c2("gateway_rechazos")],
    [c2("Oportunidades sin cliente", 1), c2("≥ 1/min · < 95 %", 1, "accent1"), c2("3 min"), c2("Normal = 100 % vinculadas"), c2("crm_huerfano")],
    [c2("Latencia p95", 1), c2("> 2 s", 1, "accent2"), c2("3 min"), c2("SLO p95 ≤ 2 s (SLA 3 s)"), c2("db_lenta, gateway_lento")],
    [c2("Proveedor externo lento", 1), c2("p95 > 1,5 s", 1, "accent2"), c2("2 min"), c2("Normal 0,08-0,4 s; el pago debe caber en 2 s"), c2("gateway_lento")],
    [c2("Pérdida estimada", 1), c2("> CLP 100.000/min", 1, "accent1"), c2("2 min"), c2("≈ 1 visita perdida cada 3 min: escala a gerencia"), c2("todas")],
  ], { x: 0.6, y: 1.5, w: 12.1, colW: [2.6, 2.4, 1.4, 3.6, 2.1], rowH: 0.58, border: { type: "solid", pt: 0.5, color: "D0D4D9" }, valign: "middle", objectName: "tabla-umbrales" });
  tx(s, "La CPU baja a 'aviso' (> 85 % por 10 min): el 14-nov nunca fue el problema.", { x: 0.6, y: 5.9, w: 12.1, h: 0.5, fontSize: 15, italic: true, color: C.accent5 });
  s.addNotes("(1 min 15 s) ¿Por qué estos umbrales y no otros? Cada uno sale de un SLA o del rubro. La alerta de Agenda usa el SLA de éxito de 98 %, y como lo normal es cero descartes, no hay ruido que filtrar. Pagos usa la tasa normal de rechazo del rubro, 4 %; alerto al 10 %, dos veces y media lo normal, con ventanas de 5 minutos porque en un minuto hay muy pocos pagos y un rechazo normal ya parecería 11 %. La latencia usa el SLO de 2 segundos. La tolerancia, de 2 a 3 minutos, evita alertar por un pico aislado sin perder la detección temprana. Y la CPU, la única alarma que teníamos, la bajo a aviso.");

  // ============ 12. Tiempos de detección ============
  s = pres.addSlide({ masterName: "CONTENIDO", sectionTitle: "Evidencias" });
  s.addText("Resultado: detección en minutos, no en horas", { placeholder: "title" });
  s.addChart(pres.charts.BAR, [{ name: "Minutos hasta detectar", labels: ["Post-mortem (sin observabilidad)", "Con la solución (AWS, 10-dic)"], values: [188, 2] }], {
    x: 0.6, y: 1.5, w: 7.4, h: 4.8, barDir: "bar", chartColors: [H.accent1, H.accent3],
    showValue: true, dataLabelPosition: "outEnd", dataLabelFontSize: 14, dataLabelFontFace: "+mn-lt", dataLabelColor: H.dk1, dataLabelFormatCode: "0\" min\"",
    showTitle: true, title: "Minutos hasta detectar la falla de Agenda", titleFontSize: 16, titleFontFace: "+mn-lt", titleColor: H.dk1,
    catAxisLabelFontSize: 13, catAxisLabelFontFace: "+mn-lt", catAxisLabelColor: H.dk2, valAxisLabelColor: H.accent5, valAxisLabelFontFace: "+mn-lt", valAxisLabelFontSize: 11,
    valGridLine: { color: "E3E6EA", size: 0.5 }, catGridLine: { style: "none" }, showLegend: false, varyColors: true,
    showValAxisTitle: true, valAxisTitle: "Minutos", valAxisTitleFontSize: 12, valAxisTitleColor: H.accent5, objectName: "grafico-mttd",
  });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 8.4, y: 1.5, w: 4.3, h: 4.8, rectRadius: 0.1, fill: { color: C.background2 }, line: { color: C.background2 }, objectName: "tiempos-panel" });
  tx(s, [
    { text: "Detección medida en AWS", options: { bold: true, fontSize: 17, color: C.text1, breakLine: true } },
    { text: "CloudWatch + SNS · Prometheus", options: { fontSize: 12, italic: true, color: C.accent5, breakLine: true } },
    { text: " ", options: { fontSize: 8, breakLine: true } },
    { text: "Agenda: 1 min 59 s · 2 min 45 s", options: { fontSize: 15, color: C.text2, breakLine: true } },
    { text: "BD lenta: — · 6 min 00 s", options: { fontSize: 15, color: C.text2, breakLine: true } },
    { text: "Proveedor lento: 3 min 28 s · 3 min 00 s", options: { fontSize: 15, color: C.text2, breakLine: true } },
    { text: "CRM: 2 min 51 s · 4 min 00 s", options: { fontSize: 15, color: C.text2, breakLine: true } },
    { text: "Pagos rechazados: 7 min 56 s · 4 min 30 s", options: { fontSize: 15, color: C.text2, breakLine: true } },
    { text: " ", options: { fontSize: 8, breakLine: true } },
    { text: "Las 5 fallas, detectadas solas en menos de 8 min.", options: { fontSize: 15, bold: true, color: C.accent3 } },
  ], { x: 8.7, y: 1.7, w: 3.8, h: 4.4, valign: "top", margin: 0, objectName: "tiempos-lista" });
  s.addNotes("(45 s) El post-mortem tardó 188 minutos en detectar la falla de Agenda, y no por una alerta. En mi simulación en AWS la alarma de CloudWatch se disparó en 1 minuto 59 segundos y SNS avisó a soporte: unas 95 veces más rápido. Las cinco fallas se detectaron solas en menos de 8 minutos; la de pagos es la más lenta a propósito, porque usa ventanas de 5 minutos para no dar falsas alarmas. Un detalle técnico: el simulador acelera el reloj, pero las alarmas evalúan en tiempo real, así que estos minutos son los que tardaría en un incidente verdadero.");

  // ============ 13. FinOps: costo vs pérdida ============
  pres.addSection({ title: "Inversión" });
  s = pres.addSlide({ masterName: "CONTENIDO", sectionTitle: "Inversión" });
  s.addText("CLP 2,8 M al año para evitar CLP 119 M en un solo incidente", { placeholder: "title" });
  const big = [["CLP 2,76 M", "costo total del año 1\n(AWS + implementación + mantención)", "accent4"], ["CLP 119 M", "pérdida evitada si el incidente se repite\n(escenario esperado, 48 min)", "accent3"], ["10 visitas", "perdidas en todo el año pagan\nla plataforma completa", "accent2"]];
  big.forEach(([n, l, c], i) => {
    const y = 1.5 + i * 1.65;
    tx(s, n, { x: 0.6, y, w: 4.2, h: 0.8, fontSize: 36, bold: true, color: C[c], fontFace: "Arial", margin: 0, valign: "middle" });
    tx(s, l, { x: 0.6, y: y + 0.8, w: 4.2, h: 0.7, fontSize: 13, color: C.text2, margin: 0, valign: "top" });
  });
  s.addChart(pres.charts.BAR, [
    { name: "Pérdida con observabilidad", labels: ["Sin observabilidad (real)", "Conservador (100 min)", "Esperado (48 min)", "Optimista (23 min)"], values: [154.8, 73.8, 35.4, 17.0] },
  ], {
    x: 5.2, y: 1.4, w: 7.5, h: 5.2, barDir: "col", chartColors: [H.accent1, H.accent2, H.accent3, H.accent4], varyColors: true,
    showValue: true, dataLabelPosition: "outEnd", dataLabelFontSize: 13, dataLabelFontFace: "+mn-lt", dataLabelColor: H.dk1, dataLabelFormatCode: "\"CLP \"0\" M\"",
    showTitle: true, title: "Impacto económico de un incidente como INC-2026-1114 (millones de CLP)", titleFontSize: 14, titleFontFace: "+mn-lt", titleColor: H.dk1,
    catAxisLabelFontSize: 12, catAxisLabelFontFace: "+mn-lt", catAxisLabelColor: H.dk2, valAxisLabelColor: H.accent5, valAxisLabelFontFace: "+mn-lt", valAxisLabelFontSize: 11,
    valGridLine: { color: "E3E6EA", size: 0.5 }, catGridLine: { style: "none" }, showLegend: false,
    showValAxisTitle: true, valAxisTitle: "Millones de CLP", valAxisTitleFontSize: 12, valAxisTitleColor: H.accent5, objectName: "grafico-perdidas",
  });
  s.addNotes("(1 min 30 s) Ahora la decisión de inversión. La plataforma cuesta 49 dólares al mes en AWS, unos 47 mil pesos, incluyendo una instancia dedicada al monitoreo. Sumando implementación y mantención, el primer año son 2,76 millones de pesos. Si el incidente del 14 de noviembre se repite, con detección en 3 minutos, 15 para reaccionar y 30 para mitigar, la ventana baja de casi 5 horas a 48 minutos y la pérdida cae de 154,8 a 35,4 millones. Son 119 millones evitados: 42 veces el costo. Incluso en el escenario conservador, con 100 minutos de respuesta, se evitan 81 millones. Y el punto de equilibrio: basta con no perder 10 visitas en todo el año.");

  // ============ 14. FinOps: etiquetado y optimización ============
  s = pres.addSlide({ masterName: "CONTENIDO", sectionTitle: "Inversión" });
  s.addText("Cada peso de observabilidad tiene dueño y está optimizado", { placeholder: "title" });
  circuloIcono(s, I.etiqueta, 0.6, 1.5, 0.75, C.accent4, "tags");
  tx(s, "Taxonomía de etiquetas en todos los recursos", { x: 1.55, y: 1.5, w: 5, h: 0.75, fontSize: 18, bold: true, color: C.text1, valign: "middle", margin: 0 });
  const tags = [["Proyecto", "andys-motors"], ["Ambiente", "produccion-simulada"], ["CentroCosto", "TI-Observabilidad"], ["Componente", "logs · alarmas · notificaciones…"], ["Criticidad", "critica · alta · media"], ["Responsable", "hernan.torres"]];
  s.addTable(tags.map(([k, v]) => [{ text: k, options: { bold: true, fontSize: 14, color: C.text1, fontFace: "Courier New" } }, { text: v, options: { fontSize: 14, color: C.text2 } }]),
    { x: 0.6, y: 2.5, w: 5.9, colW: [2.2, 3.7], rowH: 0.5, border: { type: "solid", pt: 0.5, color: "D0D4D9" }, valign: "middle", objectName: "tabla-tags" });
  tx(s, "EC2 + volúmenes EBS + ENI + Security Group + Log Group + SNS + alarmas", { x: 0.6, y: 5.65, w: 5.9, h: 0.7, fontSize: 13, italic: true, color: C.accent5, margin: 0 });
  circuloIcono(s, I.check, 7.0, 1.5, 0.75, C.accent3, "opt");
  tx(s, "Optimizaciones aplicadas", { x: 7.95, y: 1.5, w: 4.7, h: 0.75, fontSize: 18, bold: true, color: C.text1, valign: "middle", margin: 0 });
  tx(s, [
    { text: "Métricas de aplicación en Prometheus: sin costo por serie", options: { bullet: true, breakLine: true } },
    { text: "Solo 8 métricas personalizadas en CloudWatch, las que alimentan alarmas", options: { bullet: true, breakLine: true } },
    { text: "Retención: 30 días en logs y 15 días / 5 GB en Prometheus", options: { bullet: true, breakLine: true } },
    { text: "Resolución estándar de 60 s: la alta resolución no mejora una detección de minutos", options: { bullet: true, breakLine: true } },
    { text: "Ingesta de logs medida en vivo (AWS/Logs IncomingBytes × 0,50 USD/GB)", options: { bullet: true } },
  ], { x: 7.0, y: 2.5, w: 5.7, h: 3.9, fontSize: 15, color: C.text2, paraSpaceAfter: 8, valign: "top", margin: 0 });
  s.addNotes("(1 min) Para que este gasto sea gobernable, todos los recursos llevan la misma taxonomía de etiquetas: proyecto, ambiente, centro de costo, componente, criticidad y responsable. Incluye los recursos secundarios, volúmenes y tarjetas de red, que son los que suelen quedar sin dueño en la factura. Así Finanzas puede ver mes a mes cuánto cuesta la observabilidad y cargarla a TI-Observabilidad. Y está optimizada: lo masivo va a Prometheus, a CloudWatch solo lo crítico, con retención definida.");

  // ============ 15. Cierre ============
  pres.addSection({ title: "Cierre" });
  s = pres.addSlide({ masterName: "PORTADA", sectionTitle: "Cierre" });
  s.addText("Recomendación: aprobar la plataforma para producción", { placeholder: "title" });
  s.addText("Detecta en ~3 min lo que tardamos 3 h en ver · Muestra la pérdida en pesos en tiempo real · Cuesta ~CLP 1 por minuto y evita CLP 119 M por incidente", { placeholder: "body" });
  tx(s, [
    { text: "Próximos pasos: ", options: { bold: true, color: C.background1 } },
    { text: "1) monitoreo en EC2 dedicada · 2) pruebas de despliegue que verifiquen la persistencia (AC-10) · 3) reportes en réplica de lectura (AC-9) · 4) sin despliegues en días de campaña (AC-8)", options: { color: C.background2 } },
  ], { x: 0.8, y: 5.6, w: 11.7, h: 1.0, fontSize: 15, valign: "top", margin: 0 });
  [["accent3", 0], ["accent3", 1], ["accent3", 2]].forEach(([c, i]) =>
    s.addShape(pres.shapes.OVAL, { x: 0.8 + i * 0.55, y: 1.45, w: 0.4, h: 0.4, fill: { color: C[c] }, line: { color: C[c] }, objectName: "semaforo-fin-" + i }));
  s.addNotes("(45 s) Para cerrar: el problema no era la falta de datos, era la falta de observación. Esta plataforma detecta en unos 3 minutos lo que tardamos 3 horas en ver, dice dónde está la falla y cuánto dinero perdemos, y cuesta alrededor de un peso por minuto. Recomiendo aprobarla para producción, en una instancia dedicada, junto con las acciones de proceso del post-mortem, porque la observabilidad acorta los incidentes pero no los evita. Quedo atento a sus preguntas.");

  const out = path.join(__dirname, "EFT_AndysMotors_Observabilidad.pptx");
  await pres.writeFile({ fileName: out });
  await applyTheme(out, THEME);
  console.log("escrito", out);
})();
