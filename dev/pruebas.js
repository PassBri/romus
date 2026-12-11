/* Romus · Pruebas automáticas en el Word virtual (taskpane.html?demo=1), sin clave de IA.
   Uso (desde una carpeta con Playwright instalado, o con NODE_PATH apuntando a él):
     node dev/pruebas.js [carpeta-romus]
   Levanta un servidor local, abre el panel con Chromium, simula la IA (llena cada esquema con texto de prueba
   y fragmentos literales del documento) y OpenAlex, y comprueba los cálculos y reglas que no dependen de la IA. */
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, ".."));

/* ---------- Servidor estático ---------- */
const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json" };
function servidor() {
  return new Promise(res => {
    const s = http.createServer((req, r) => {
      const f = path.join(ROOT, decodeURIComponent(req.url.split("?")[0]));
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { "content-type": TIPOS[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
  });
}

/* ---------- IA simulada ---------- */
function llenar(e, nombre, ctx, prof) {
  prof = prof || 0;
  if (!e) return "texto";
  if (e.enum) return e.enum[0];
  if (e.type === "object" || e.properties) { const o = {}; for (const [k, v] of Object.entries(e.properties || {})) o[k] = llenar(v, k, ctx, prof + 1); return o; }
  if (e.type === "array") { const n = e.items && e.items.properties && e.items.properties.id && ctx.ids.length ? ctx.ids.length : 3; return Array.from({ length: n }, () => llenar(e.items, nombre, ctx, prof + 1)); }
  if (e.type === "number" || e.type === "integer") return Math.max(e.minimum || 0, Math.min(e.maximum == null ? 3 : e.maximum, 3));
  if (e.type === "boolean") return false;
  if (nombre === "id" && ctx.ids.length) return ctx.ids[ctx.k++ % ctx.ids.length];
  if (/LITERAL|literal|evidencia|cita|fragmento/.test((e.description || "") + nombre) && ctx.frases.length) return ctx.frases[ctx.k++ % ctx.frases.length];
  return "Texto de prueba de la IA simulada.";
}
async function ia(route, registro) {
  const b = JSON.parse(route.request().postData() || "{}");
  const msgs = (b.messages || []).map(m => typeof m.content === "string" ? m.content : (m.content || []).map(c => c.text || "").join("\n")).join("\n");
  const sistema = (b.system || []).map(x => x.text || "").join("\n");
  const doc = msgs.slice(Math.max(0, msgs.lastIndexOf("DOCUMENTO")));
  const ctx = { k: 0, ids: [...msgs.matchAll(/^([a-z_]+\.\d+):/gm)].map(m => m[1]), frases: doc.replace(/\[\d+\]/g, "\n").split(/(?<=[.!?])\s+|\n+/).map(x => x.trim()).filter(x => x.length > 40).map(x => x.split(/\s+/).slice(0, 12).join(" ")) };
  const t = b.tool_choice && b.tool_choice.name ? (b.tools || []).find(x => x.name === b.tool_choice.name) : null;
  registro.push({ herramienta: t ? t.name : "chat", sistema });
  const content = t ? [{ type: "tool_use", id: "t", name: t.name, input: llenar(t.input_schema, t.name, ctx) }]
    : [{ type: "tool_use", id: "t", name: "responder", input: { texto: "Respuesta de prueba." } }];
  await route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ id: "m", type: "message", role: "assistant", content, stop_reason: "tool_use", usage: { input_tokens: 1, output_tokens: 1 } }) });
}
async function openalex(route) {
  const obra = (i) => ({ id: "https://openalex.org/W" + i, title: "Obra de prueba " + i, display_name: "Obra de prueba " + i, publication_year: 2015 + i, cited_by_count: 10, authorships: [{ author: { display_name: "Ana Pérez" } }], primary_location: { source: { display_name: "Revista de prueba" } } });
  await route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ meta: { count: 3 }, results: [1, 2, 3].map(obra), group_by: [] }) });
}

/* ---------- Documentos ---------- */
const P = (text, style) => ({ text, style: style || "Normal" });
const DOC_APA = [P("Prueba", "Título"), P("Introducción", "Título 1"),
  P("Finalmente, Pettigrew y Tropp (2006) mostraron que el contacto reduce el prejuicio."),
  P("Los juegos competitivos aumentan las agresiones (Rojas, Díaz y Mora, 2018)."),
  P("Como afirman López et. al (2020), la cooperación mejora el clima escolar."),
  P("La diferencia fue significativa, t(30) = 2.45, p = 0.002."),
  P("Zhang y Aslan (2024) encontraron resultados mixtos."),
  P("Referencias", "Título 1"),
  P("López, A., Ruiz, B., & Gil, C. (2020). Cooperación y clima escolar. Educación XX1, 23(1), 1-15."),
  P("Pettigrew, T. F., & Tropp, L. R. (2006). A meta-analytic test of intergroup contact theory. Journal of Personality and Social Psychology, 90(5), 751-783."),
  P("Rojas, M., Díaz, C., y Mora, P. (2018). Juego y agresión. Revista de Educación, 4(2), 10-20."),
  P("Zhang, K., y Aslan, A. B. (2021). AI technologies for education. Computers and Education: Artificial Intelligence, 2, 100025.")];

/* ---------- Pruebas ---------- */
const fallos = []; let total = 0;
function ok(cond, nombre, detalle) { total++; if (cond) console.log("  ✓ " + nombre); else { fallos.push(nombre); console.log("  ✗ " + nombre + (detalle != null ? " → " + JSON.stringify(detalle) : "")); } }

(async () => {
  const srv = await servidor();
  const URL = `http://localhost:${srv.address().port}/taskpane.html?demo=1`;
  const nav = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  async function panel(doc, cfgExtra) {
    const ctx = await nav.newContext({ viewport: { width: 360, height: 900 }, locale: "es-CO" });
    const registro = [];
    await ctx.route("https://api.anthropic.com/**", r => ia(r, registro));
    await ctx.route("https://api.openalex.org/**", openalex);
    await ctx.route("https://appsforoffice.microsoft.com/**", r => r.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    const cfg = Object.assign({ perfiles: [{ id: "p", proveedor: "anthropic", nombre: "Claude", url: "https://api.anthropic.com/v1", apiKey: "prueba", modelo: "claude-sonnet-5" }], perfilActivo: "p", versionConfig: 9, manosLibres: false, palabraActivacion: false, leerRespuestas: false }, cfgExtra || {});
    await ctx.addInitScript(([c, d]) => { if (!sessionStorage.getItem("i")) { sessionStorage.setItem("i", "1"); localStorage.clear(); localStorage.setItem("vozdoc.config.v1", JSON.stringify(c)); localStorage.setItem("romus.demo.doc", JSON.stringify({ paras: d, comentarios: [] })); } }, [cfg, doc]);
    const pg = await ctx.newPage(); const errores = [];
    pg.on("pageerror", e => errores.push(String(e)));
    await pg.goto(URL); await pg.waitForTimeout(1500);
    return { pg, errores, registro, cerrar: () => ctx.close() };
  }
  const espera = (pg, ms) => pg.waitForTimeout(ms || 1500);
  const resultado = (pg) => pg.evaluate(() => { const c = document.getElementById("invResultado"); return c && !c.classList.contains("oculto") ? c.innerText : ""; });

  console.log("Cálculos sin IA");
  let s = await panel([P("Tesis", "Título"), P("Texto.")], { nivelInvestigacion: "maestria" });
  const c = await s.pg.evaluate(() => ({
    finita: Instrumentos.calcular("finita", { N: 1200 }).n, infinita: Instrumentos.calcular("infinita", {}).n,
    medias: Instrumentos.calcular("medias", { d: 0.5 }).n, pareado: Instrumentos.calcular("pareado", { d: 0.5 }).n,
    corr: Instrumentos.calcular("correlacion", { r: 0.3 }).n, cong: Instrumentos.calcular("conglomerados", { d: 0.3, m: 25, icc: 0.05 }),
    perdida: Instrumentos.calcular("finita", { N: 1200, perdida: 10 }).final,
    aiken: Instrumentos._aiken([["i1", "4", "4", "3", "4", "4"]], 1, 4, 95)[0], lawshe: Instrumentos._cvrCritico(10),
    concepto: [90, 75, 60, 40].map(Revision.conceptoPorPuntaje)
  }));
  ok(c.finita === 292, "Muestra finita N = 1.200 → 292", c.finita);
  ok(c.infinita === 385, "Muestra infinita → 385", c.infinita);
  ok(c.medias === 64, "Dos grupos, d = 0,5 → 64 por grupo (G*Power: 64)", c.medias);
  ok(c.pareado === 34, "Mismo grupo antes y después, dz = 0,5 → 34 (G*Power: 34)", c.pareado);
  ok(c.corr === 85, "Correlación r = 0,3 → 85", c.corr);
  ok(c.cong.de === 2.2 && c.cong.k === Math.ceil(c.cong.n / 25), "Conglomerados: efecto de diseño 2,2 y conglomerados por brazo", c.cong);
  ok(c.perdida === 325, "Ajuste por pérdida del 10 % → 325", c.perdida);
  ok(Math.abs(c.aiken.V - 0.9333) < 1e-3, "V de Aiken", c.aiken.V);
  ok(c.lawshe.ne === 9, "Lawshe: 10 jueces → 9 esenciales", c.lawshe);
  ok(c.concepto.join("|") === "Aprobado|Aprobado con ajustes menores|Requiere ajustes de fondo|No aprobado", "Concepto del director por rangos", c.concepto);
  ok(!s.errores.length, "Sin errores de JavaScript al cargar", s.errores);

  console.log("Inicio sencillo");
  ok(await s.pg.evaluate(() => !!document.querySelector("#bienvenidaChat .ch-sug") && document.body.classList.contains("chat-vacio")), "Bienvenida con sugerencias en un chat vacío");
  await s.pg.click("#btnMas"); await espera(s.pg, 300);
  ok(await s.pg.evaluate(() => !document.getElementById("hojaHerramientas").hidden && document.activeElement.id === "buscarHerramienta"), "El botón + abre las herramientas con el foco en el buscador");
  await s.pg.fill("#buscarHerramienta", "aiken"); await espera(s.pg, 200);
  ok(await s.pg.evaluate(() => [...document.querySelectorAll(".hoja-item b")].map(b => b.textContent).join("|")) === "Validación por jueces", "El buscador encuentra «Validación por jueces» con «aiken»");
  await s.pg.keyboard.press("Escape");
  ok(await s.pg.evaluate(() => document.getElementById("hojaHerramientas").hidden && document.activeElement.id === "btnMas"), "Escape cierra y devuelve el foco al +");
  await s.cerrar();

  console.log("Avance");
  s = await panel([P("Mi tesis", "Título"), P("Quiero estudiar el recreo.")], { nivelInvestigacion: "pregrado" });
  await s.pg.evaluate(() => Inv.insertarEstructura()); await espera(s.pg);
  ok(await s.pg.evaluate(async () => (await Asesor.avance()).porc) === 0, "Solo la estructura insertada no cuenta como avance");
  await s.cerrar();

  console.log("Revisor APA y verificador");
  s = await panel(DOC_APA, { nivelInvestigacion: "maestria" });
  await s.pg.evaluate(() => { RomusUI.irPestana("investigar"); Herramientas.ejecutar("aparevisor"); }); await espera(s.pg, 2500);
  let t = await resultado(s.pg);
  ok(/Rojas et al\., 2018/.test(t), "APA: tres o más autores → et al.");
  ok(/et\. al/.test(t), "APA: detecta «et. al»");
  ok(!/Finalmente et al/.test(t), "APA: no confunde «Finalmente, Pettigrew y Tropp» con tres autores");
  await s.pg.evaluate(() => { Inv.cerrarResultado(); Herramientas.ejecutar("existen"); }); await espera(s.pg, 4000);
  t = await resultado(s.pg);
  ok(/Zhang.*¿2024 o 2021\?/.test(t), "Verificador: cita 2024 y referencia 2021 como un solo error de año", t.slice(0, 200));
  await s.cerrar();

  console.log("Modo Tutor");
  s = await panel([P("Redes sociales y ansiedad", "Título"), P("Quiero investigar si las redes sociales causan ansiedad en estudiantes de psicología de mi universidad.")], { nivelInvestigacion: "pregrado", modoAyuda: "tutor" });
  await s.pg.evaluate(() => Inv._h.ejecutar(() => Inv.idear("redes sociales y ansiedad"))); await espera(s.pg, 2000);
  ok(s.registro.slice(-1)[0].herramienta === "guia_idea", "Idear en Tutor pide preguntas guía, no la propuesta redactada", s.registro.map(r => r.herramienta));
  ok(!/Insertar en el documento/.test(await resultado(s.pg)), "Idear en Tutor no ofrece insertar texto redactado");
  ok(s.registro.every(r => r.herramienta === "chat" || /MODO TUTOR/.test(r.sistema)), "Todas las peticiones llevan la política del modo Tutor");
  await s.cerrar();

  console.log("Guías de reporte y rol");
  s = await panel([P("Revisión sistemática de juegos cooperativos", "Título"), P("Método", "Título 1"), P("Se buscó en Scopus y Web of Science con una estrategia de búsqueda registrada en PROSPERO."), P("Dos revisores hicieron el cribado de forma independiente.")], { nivelInvestigacion: "doctorado", rol: "investigador" });
  ok(await s.pg.evaluate(() => Reporte.sugerida(document.body.innerText + " revisión sistemática")) === "prisma", "Sugiere PRISMA para una revisión sistemática");
  await s.pg.evaluate(() => { RomusUI.irPestana("investigar"); Herramientas.ejecutar("reporte"); }); await espera(s.pg);
  t = await resultado(s.pg);
  ok(/PRISMA 2020/.test(t) && /Protocolo registrado/.test(t), "Guía PRISMA con lo encontrado y lo que falta");
  ok(/investigador profesional/.test(await s.pg.evaluate(() => Inv.politica())), "El rol investigador cambia el tono de la política");
  ok(!s.errores.length, "Sin errores de JavaScript", s.errores);
  await s.cerrar();

  await nav.close(); srv.close();
  console.log(`\n${total - fallos.length} de ${total} pruebas pasaron.`);
  process.exit(fallos.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
