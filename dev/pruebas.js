/* Romus · Pruebas automáticas en el Word virtual (taskpane.html?demo=1), sin clave de IA.
   Uso (desde una carpeta con Playwright instalado, o con NODE_PATH apuntando a él):
     node dev/pruebas.js [carpeta-romus]          todas
     SOLO=agente node dev/pruebas.js              solo los bloques cuyo título coincide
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
const RESP = (route, body, status) => route.fulfill({ status: status || 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
async function ia(route, registro, guion) {
  const b = JSON.parse(route.request().postData() || "{}");
  // Guion: respuestas escritas a mano, una por turno, para probar el agente paso a paso.
  if (guion && guion.length && (b.tools || []).length !== 1) {
    registro.push({ herramienta: "guion", cuerpo: b });
    const g = guion.shift();
    if (g.status) return RESP(route, { error: { message: g.error } }, g.status);
    const content = [].concat(g.texto ? [{ type: "text", text: g.texto }] : [], (g.usos || []).map(([name, input], k) => ({ type: "tool_use", id: "u" + registro.length + "_" + k, name, input })));
    return RESP(route, { id: "m", type: "message", role: "assistant", content, stop_reason: g.usos ? "tool_use" : "end_turn", usage: { input_tokens: 1, output_tokens: 1 } });
  }
  const msgs = (b.messages || []).map(m => typeof m.content === "string" ? m.content : (m.content || []).map(c => c.text || "").join("\n")).join("\n");
  const sistema = (b.system || []).map(x => x.text || "").join("\n");
  const doc = msgs.slice(Math.max(0, msgs.lastIndexOf("DOCUMENTO")));
  const ctx = { k: 0, ids: [...msgs.matchAll(/^([a-z_]+\.\d+):/gm)].map(m => m[1]), frases: doc.replace(/\[\d+\]/g, "\n").split(/(?<=[.!?])\s+|\n+/).map(x => x.trim()).filter(x => x.length > 40).map(x => x.split(/\s+/).slice(0, 12).join(" ")) };
  // Los Claude actuales no aceptan que se fuerce una herramienta: si solo se ofrece una, la usan.
  const t = b.tool_choice && b.tool_choice.name ? (b.tools || []).find(x => x.name === b.tool_choice.name) : (b.tools || []).length === 1 ? b.tools[0] : null;
  registro.push({ herramienta: t ? t.name : "chat", sistema });
  const content = t ? [{ type: "tool_use", id: "t", name: t.name, input: llenar(t.input_schema, t.name, ctx) }]
    : [{ type: "tool_use", id: "t", name: "responder", input: { texto: "Respuesta de prueba." } }];
  await route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ id: "m", type: "message", role: "assistant", content, stop_reason: "tool_use", usage: { input_tokens: 1, output_tokens: 1 } }) });
}
async function openalex(route, caido) {
  if (caido) return RESP(route, { error: "Insufficient budget" }, 429);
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
const comprobador = (lineas) => (cond, nombre, detalle) => { total++; if (cond) lineas.push("  ✓ " + nombre); else { fallos.push(nombre); lineas.push("  ✗ " + nombre + (detalle != null ? " → " + JSON.stringify(detalle) : "")); } };

(async () => {
  const srv = await servidor();
  const URL = `http://localhost:${srv.address().port}/taskpane.html?demo=1`;
  const nav = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  async function panel(doc, cfgExtra, op) {
    op = op || {};
    const ctx = await nav.newContext({ viewport: { width: 360, height: 900 }, locale: "es-CO" });
    const registro = [];
    await ctx.route("https://api.anthropic.com/**", r => ia(r, registro, op.guion));
    await ctx.route("https://api.crossref.org/**", r => RESP(r, { message: { items: [{ DOI: "10.1/cr", title: ["Obra de Crossref"], author: [{ given: "Luz", family: "Mora" }], issued: { "date-parts": [[2020]] }, "container-title": ["Revista CR"], type: "journal-article" }] } }));
    await ctx.route("https://api.openalex.org/**", r => op.openalex ? op.openalex(r) : openalex(r, op.sinOpenAlex));
    await ctx.route("https://appsforoffice.microsoft.com/**", r => r.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    const cfg = Object.assign({ perfiles: [{ id: "p", proveedor: "anthropic", nombre: "Claude", url: "https://api.anthropic.com/v1", apiKey: "prueba", modelo: "claude-sonnet-5-6" }], perfilActivo: "p", versionConfig: 9, manosLibres: false, palabraActivacion: false, leerRespuestas: false }, cfgExtra || {});
    await ctx.addInitScript(([c, d]) => { if (!sessionStorage.getItem("i")) { sessionStorage.setItem("i", "1"); localStorage.clear(); localStorage.setItem("vozdoc.config.v1", JSON.stringify(c)); localStorage.setItem("romus.demo.doc", JSON.stringify({ paras: d, comentarios: [] })); } }, [cfg, doc]);
    const pg = await ctx.newPage(); const errores = [];
    pg.on("pageerror", e => errores.push(String(e)));
    await pg.goto(URL); await pg.waitForTimeout(1500);
    return { pg, errores, registro, cerrar: () => ctx.close() };
  }
  const SOLO = process.env.SOLO ? new RegExp(process.env.SOLO, "i") : null; // p. ej. SOLO=tutor: solo los bloques cuyo título coincide
  const espera = (pg, ms) => pg.waitForTimeout(ms || 1500);
  const resultado = (pg) => pg.evaluate(() => { const c = document.getElementById("invResultado"); return c && !c.classList.contains("oculto") ? c.innerText : ""; });

  const TESIS = [P("Mi tesis", "Título"), P("Planteamiento del problema", "Título 1"), P("El recreo es un espacio de convivencia (López, 2020). Asistieron 48 niños."), P("Referencias", "Título 1"), P("López, A. (2020). Cooperación y clima escolar. Educación XX1, 23(1), 1-15.")];
  const obras = (route) => RESP(route, { meta: { count: 2 }, results: [
    { id: "https://openalex.org/W1", doi: "https://doi.org/10.1/uno", display_name: "Juego cooperativo", title: "Juego cooperativo", publication_year: 2021, cited_by_count: 12, authorships: [{ author: { display_name: "Ana Pérez" } }], primary_location: { source: { display_name: "Revista A" } }, abstract_inverted_index: { "Mejoró": [0], "un": [1], "37": [2], "%": [3] } },
    { id: "https://openalex.org/W2", doi: "https://doi.org/10.1/dos", display_name: "Estudio retirado", title: "Estudio retirado", publication_year: 2019, cited_by_count: 90, is_retracted: true, authorships: [{ author: { display_name: "Raúl Gil" } }], primary_location: { source: { display_name: "Revista B" } } }] });
  const chat = (pg) => pg.evaluate(() => [...document.querySelectorAll("#conversacion .mensaje.ia")].pop().innerText);
  const docu = (pg) => pg.evaluate(async () => (await Doc.leerParrafos()).map(p => p.texto));
  const estilos = (pg) => pg.evaluate(async () => (await Doc.leerParrafos()).map(p => p.estilo));
  const devuelto = (r) => { const m = r.cuerpo.messages.slice(-1)[0].content; return typeof m === "string" ? m : m.map(x => x.content || x.text).join("\n"); };
  const pide = async (pg, t) => { await pg.fill("#txtComando", t); await pg.press("#txtComando", "Enter"); await pg.waitForFunction(() => { const m = [...document.querySelectorAll("#conversacion .mensaje")].pop(); return m && (m.classList.contains("ag") || m.classList.contains("error")); }, null, { timeout: 8000 }).catch(() => {}); await espera(pg, 250); };


  // Cada bloque abre sus propios paneles: corren de a tres a la vez.
  const BLOQUES = [];
  const bloque = (titulo, fn) => { if (!SOLO || SOLO.test(titulo)) BLOQUES.push([titulo, fn]); };

  bloque("Cálculos sin IA e inicio sencillo", async (ok) => {
    let s, t;
    s = await panel([P("Tesis", "Título"), P("Texto.")], { nivelInvestigacion: "maestria" });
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

    ok(await s.pg.evaluate(() => !!document.querySelector("#bienvenidaChat .ch-sug") && document.body.classList.contains("chat-vacio")), "Bienvenida con sugerencias en un chat vacío");
    await s.pg.click("#btnMas"); await espera(s.pg, 300);
    ok(await s.pg.evaluate(() => !document.getElementById("hojaHerramientas").hidden && document.activeElement.id === "buscarHerramienta"), "El botón + abre las herramientas con el foco en el buscador");
    await s.pg.fill("#buscarHerramienta", "aiken"); await espera(s.pg, 200);
    ok(await s.pg.evaluate(() => [...document.querySelectorAll(".hoja-item b")].map(b => b.textContent).join("|")) === "Validación por jueces", "El buscador encuentra «Validación por jueces» con «aiken»");
    await s.pg.keyboard.press("Escape");
    ok(await s.pg.evaluate(() => document.getElementById("hojaHerramientas").hidden && document.activeElement.id === "btnMas"), "Escape cierra y devuelve el foco al +");
    await s.cerrar();
  });

  bloque("Avance", async (ok) => {
    let s, t;
    s = await panel([P("Mi tesis", "Título"), P("Quiero estudiar el recreo.")], { nivelInvestigacion: "pregrado" });
    await s.pg.evaluate(() => Inv.insertarEstructura()); await espera(s.pg);
    ok(await s.pg.evaluate(async () => (await Asesor.avance()).porc) === 0, "Solo la estructura insertada no cuenta como avance");
    await s.cerrar();
  });

  bloque("Revisor APA y verificador", async (ok) => {
    let s, t;
    s = await panel(DOC_APA, { nivelInvestigacion: "maestria" });
    await s.pg.evaluate(() => { RomusUI.irPestana("investigar"); Herramientas.ejecutar("aparevisor"); }); await espera(s.pg, 2500);
    t = await resultado(s.pg);
    ok(/Rojas et al\., 2018/.test(t), "APA: tres o más autores → et al.");
    ok(/et\. al/.test(t), "APA: detecta «et. al»");
    ok(!/Finalmente et al/.test(t), "APA: no confunde «Finalmente, Pettigrew y Tropp» con tres autores");
    await s.pg.evaluate(() => { Inv.cerrarResultado(); Herramientas.ejecutar("existen"); }); await espera(s.pg, 4000);
    t = await resultado(s.pg);
    ok(/Zhang.*¿2024 o 2021\?/.test(t), "Verificador: cita 2024 y referencia 2021 como un solo error de año", t.slice(0, 200));
    await s.cerrar();
  });

  bloque("Modo Tutor", async (ok) => {
    let s, t;
    s = await panel([P("Redes sociales y ansiedad", "Título"), P("Quiero investigar si las redes sociales causan ansiedad en estudiantes de psicología de mi universidad.")], { nivelInvestigacion: "pregrado", modoAyuda: "tutor" });
    await s.pg.evaluate(() => Inv._h.ejecutar(() => Inv.idear("redes sociales y ansiedad"))); await espera(s.pg, 2000);
    ok(s.registro.slice(-1)[0].herramienta === "guia_idea", "Idear en Tutor pide preguntas guía, no la propuesta redactada", s.registro.map(r => r.herramienta));
    ok(!/Insertar en el documento/.test(await resultado(s.pg)), "Idear en Tutor no ofrece insertar texto redactado");
    ok(s.registro.every(r => r.herramienta === "chat" || /MODO TUTOR/.test(r.sistema)), "Todas las peticiones llevan la política del modo Tutor");
    await s.cerrar();
  });

  bloque("Guías de reporte y rol", async (ok) => {
    let s, t;
    s = await panel([P("Revisión sistemática de juegos cooperativos", "Título"), P("Método", "Título 1"), P("Se buscó en Scopus y Web of Science con una estrategia de búsqueda registrada en PROSPERO."), P("Dos revisores hicieron el cribado de forma independiente.")], { nivelInvestigacion: "doctorado", rol: "investigador" });
    ok(await s.pg.evaluate(() => Reporte.sugerida(document.body.innerText + " revisión sistemática")) === "prisma", "Sugiere PRISMA para una revisión sistemática");
    await s.pg.evaluate(() => { RomusUI.irPestana("investigar"); Herramientas.ejecutar("reporte"); }); await espera(s.pg);
    t = await resultado(s.pg);
    ok(/PRISMA 2020/.test(t) && /Protocolo registrado/.test(t), "Guía PRISMA con lo encontrado y lo que falta");
    ok(/investigador profesional/.test(await s.pg.evaluate(() => Inv.politica())), "El rol investigador cambia el tono de la política");
    ok(!s.errores.length, "Sin errores de JavaScript", s.errores);
    await s.cerrar();
  });

  bloque("Agente: varios pasos y fuentes reales", async (ok) => {
    let s, t;
    s = await panel(TESIS, { nivelInvestigacion: "maestria", modoAyuda: "coautor" }, { openalex: obras, guion: [
      { usos: [["buscar_literatura", { consulta: "juego cooperativo" }], ["leer_documento", { seccion: "Planteamiento" }]] },
      { texto: "El juego cooperativo **ayuda** [F1]." }] });
    await pide(s.pg, "Busca literatura sobre juego cooperativo y dime qué se sabe");
    t = await chat(s.pg);
    ok(/Pérez, 2021/.test(t) && !/\[F1\]/.test(t), "Busca, lee lo que encontró y contesta con la cita real", t);
    ok(s.registro.length === 2 && /37 %/.test(devuelto(s.registro[1])) && /48 niños/.test(devuelto(s.registro[1])), "La IA recibe los resúmenes y el tramo del documento", s.registro.length);
    ok(!s.registro[0].cuerpo.tool_choice || s.registro[0].cuerpo.tool_choice.type === "auto", "No fuerza herramientas (los Claude actuales lo rechazan)");
    ok(/1 fuente real/.test(t) && /2 pasos/.test(t), "Muestra la fuente usada y los pasos");
    await s.pg.click(".ag-cita"); ok(await s.pg.evaluate(() => document.querySelector(".ag-fuente").open), "Tocar la cita abre su fuente");
    await s.pg.reload(); await espera(s.pg, 1200);
    ok(/Pérez, 2021/.test(await chat(s.pg)), "La conversación sigue ahí al recargar el panel");
    await s.cerrar();
  });

  bloque("Agente: no puede inventar", async (ok) => {
    let s, t;
    s = await panel(TESIS, { nivelInvestigacion: "maestria", modoAyuda: "coautor" }, { openalex: obras, guion: [
      { usos: [["insertar_texto", { posicion: "despues_parrafo", parrafo: 2, texto: "La cooperación reduce conflictos (Ramírez, 2022)." }]] },
      { usos: [["insertar_texto", { posicion: "despues_parrafo", parrafo: 2, texto: "La cooperación mejoró un 82 %." }]] },
      { usos: [["buscar_literatura", { consulta: "juego cooperativo" }]] },
      { usos: [["insertar_texto", { posicion: "despues_parrafo", parrafo: 2, texto: "Esto se retiró [F2]." }]] },
      { usos: [["insertar_texto", { posicion: "despues_parrafo", parrafo: 2, texto: "## Evidencia\nLa cooperación mejoró un 37 % [F1]." }], ["comentar", { comentarios: [{ parrafo: 4, fragmento: "López, A.", comentario: "Revisa el DOI." }] }]] },
      { texto: "Listo. Según Ramírez (2022) funciona." }, { texto: "Listo, agregué un apartado con su fuente [F1]." }] });
    await pide(s.pg, "Agrega evidencia después del planteamiento");
    const g = s.registro; let d = await docu(s.pg), e2 = await estilos(s.pg);
    ok(/Ramírez/.test(devuelto(g[1])) && /No escribí nada/.test(devuelto(g[1])), "Rechaza una cita inventada");
    ok(/82 %/.test(devuelto(g[2])) && /No escribí nada/.test(devuelto(g[2])), "Rechaza una cifra inventada");
    ok(/retractada/.test(devuelto(g[4])), "Rechaza una fuente retractada");
    ok(d[3] === "Evidencia" && /37 % \(Pérez, 2021\)\.$/.test(d[4]), "Escribe con la cita APA real", d);
    ok(/1|heading/i.test(e2[1]) && /2/.test(e2[3]) && /normal/i.test(e2[4]), "El título queda como título y el párrafo como texto normal", e2);
    ok(d.some(x => /^Pérez, A\. \(2021\)\. Juego cooperativo/.test(x)), "Agrega la referencia a la lista", d);
    ok(await s.pg.evaluate(() => { const c = JSON.parse(localStorage.getItem("romus.demo.doc")).comentarios; return c.length === 1; }), "El comentario de la misma vuelta también queda, con los párrafos ya corridos");
    t = await chat(s.pg);
    ok(!/Ramírez/.test(t) && /Pérez, 2021/.test(t), "La respuesta final tampoco puede citar de memoria", t);
    ok(g.every((x, k) => !k || JSON.stringify(x.cuerpo.messages.slice(0, g[k - 1].cuerpo.messages.length)) === JSON.stringify(g[k - 1].cuerpo.messages)), "Los turnos solo se agregan, nunca se reescriben");
    ok(!s.errores.length, "Sin errores de JavaScript", s.errores);
    await s.cerrar();
  });

  bloque("Agente: Tutor, reescritura y bases de respaldo", async (ok) => {
    let s, t;
    const LARGO = Array.from({ length: 60 }, () => "palabra").join(" ") + ".";
    s = await panel(TESIS, { nivelInvestigacion: "pregrado", modoAyuda: "tutor" }, { guion: [{ usos: [["insertar_texto", { posicion: "final_documento", texto: LARGO }]] }, { texto: "Te guío con preguntas." }] });
    await pide(s.pg, "Escríbeme el marco teórico");
    ok(/modo Tutor/.test(devuelto(s.registro[1])) && (await docu(s.pg)).length === 5, "En modo Tutor no redacta apartados de la tesis");
    await s.cerrar();
    s = await panel(TESIS, { nivelInvestigacion: "maestria", modoAyuda: "coautor" }, { sinOpenAlex: true, guion: [
      { usos: [["reescribir_parrafos", { parrafo_inicio: 2, parrafo_fin: 2, texto_nuevo: "El recreo favorece la convivencia. Asistieron 48 niños." }], ["buscar_literatura", { consulta: "recreo" }]] }, { texto: "Encontré una [F1]." }] });
    await pide(s.pg, "Haz más sencillo el segundo párrafo y busca una fuente");
    ok(/López \(2020\)/.test(devuelto(s.registro[1])) && /López, 2020/.test((await docu(s.pg))[2]), "Una reescritura no puede perder la cita del autor");
    ok(/Mora, 2020/.test(await chat(s.pg)), "Si OpenAlex agota su cupo, sigue con Crossref", await chat(s.pg));
    await s.cerrar();
    s = await panel(TESIS, {}, { openalex: obras, guion: [{ usos: [["buscar_literatura", { consulta: "juego" }]] }, { status: 401, error: "clave no válida" }] });
    await pide(s.pg, "¿Qué se sabe del juego cooperativo?");
    ok(/No pude terminar/.test(await chat(s.pg)) && /Juego cooperativo/.test(await chat(s.pg)), "Si la IA se cae a mitad, no se pierden las fuentes encontradas", await chat(s.pg));
    await s.cerrar();
  });

  bloque("Agente con otros proveedores", async (ok) => {
    let s, t;
    s = await panel(TESIS, { perfiles: [{ id: "g", proveedor: "gemini", nombre: "Gemini", url: "https://generativelanguage.googleapis.com/v1beta/openai", apiKey: "x", modelo: "gemini-flash-latest" }], perfilActivo: "g" });
    const oa = []; await s.pg.route("https://generativelanguage.googleapis.com/**", async r => {
      const b = JSON.parse(r.request().postData() || "{}"); oa.push(b);
      const m = oa.length === 1 ? { role: "assistant", content: null, tool_calls: [{ id: "c1", type: "function", extra_content: { google: { thought_signature: "FIRMA" } }, function: { name: "leer_documento", arguments: "{\"desde\":2,\"hasta\":2}" } }] } : { role: "assistant", content: "El recreo es convivencia." };
      await RESP(r, { choices: [{ message: m, finish_reason: oa.length === 1 ? "tool_calls" : "stop" }] });
    });
    await pide(s.pg, "¿Qué dice el planteamiento de mi documento?");
    const ms = (oa[1] || { messages: [] }).messages;
    ok(oa.length === 2 && ms.some(m => m.role === "assistant" && JSON.stringify(m.tool_calls || "").includes("FIRMA")) && ms.some(m => m.role === "tool" && m.tool_call_id === "c1" && /48 niños/.test(m.content)), "Gemini: devuelve la firma de razonamiento y el resultado de la herramienta", oa.length);
    ok(/recreo es convivencia/.test(await chat(s.pg)), "Gemini: contesta después de leer");
    await s.cerrar();
  });

  bloque("Órdenes directas", async (ok) => {
    let s, t;
    s = await panel(TESIS, { nivelInvestigacion: "maestria" });
    await s.pg.fill("#txtComando", "revisa la coherencia"); await s.pg.press("#txtComando", "Enter"); await espera(s.pg, 1200);
    ok(s.registro.some(r => r.herramienta !== "chat"), "«Revisa la coherencia» abre su herramienta, sin pasar por el agente", s.registro.map(r => r.herramienta));
    ok(await s.pg.evaluate(() => { RomusUI.irPestana("documento"); return RomusUI.pestanaActual() === "investigar" && document.getElementById("detDocumento").open; }), "Los datos del documento están en «Mi proyecto»");
    await s.cerrar();
  });

  bloque("Universidades: datos personales", async (ok) => {
    const DATOS = TESIS.slice(0, 2).concat([P("María Quintero, C.C. 1.098.765.432, correo maria@colegio.edu.co y celular 315 482 9917, teme al recreo."), P("Participaron 1200 estudiantes en 2019-2020 (López, 2020). https://doi.org/10.1234/3154829917")], TESIS.slice(3));
    const op = { guion: [{ usos: [["reescribir_parrafos", { parrafo_inicio: 2, parrafo_fin: 2, texto_nuevo: "[PERSONA-1] ([CORREO-1], [DOCUMENTO-1], [TELEFONO-1]) siente temor en el recreo." }]] }, { texto: "Listo, [PERSONA-1]." }] };
    const s = await panel(DATOS, { nivelInvestigacion: "maestria", modoAyuda: "coautor", nombresProtegidos: "maría quintero\nColegio Sol" }, op);
    await pide(s.pg, "Haz más formal el segundo párrafo");
    const enviado = JSON.stringify(s.registro.map(r => r.cuerpo));
    ok(!/1\.098\.765|maria@|315 482|Quintero/.test(enviado), "La IA no recibe nombre, cédula, correo ni celular");
    ok(/1200 estudiantes en 2019-2020/.test(enviado) && /10\.1234\/3154829917/.test(enviado), "Las cifras del estudio y los DOI viajan intactos");
    ok((await docu(s.pg))[2] === "María Quintero (maria@colegio.edu.co, 1.098.765.432, 315 482 9917) siente temor en el recreo.", "En Word quedan los datos originales", (await docu(s.pg))[2]);
    ok(s.registro[1].cuerpo.messages.slice(-2)[0].content[0].input.texto_nuevo.startsWith("[PERSONA-1]"), "La respuesta de la IA se le devuelve tal como llegó");
    const t = await chat(s.pg); ok(/Listo, María Quintero/.test(t) && /Oculté a la IA 4 datos/.test(await s.pg.evaluate(() => document.querySelector(".ag-pasos").textContent)), "El chat muestra el nombre real y avisa cuántos datos ocultó", t);
    ok(await s.pg.evaluate(() => Privacidad.activa({ url: "http://localhost:11434/v1" }) === false && Privacidad.activa({ url: "https://api.openai.com/v1" }) === true), "Con una IA en el propio equipo no hace falta ocultar");
    ok(await s.pg.evaluate(() => Privacidad.borrar("miedo recreo maria@colegio.edu.co")) === "miedo recreo", "Los buscadores tampoco reciben datos personales");
    await s.cerrar();
  });

  bloque("Universidades: transparencia y reproducibilidad", async (ok) => {
    const s = await panel(TESIS, { nivelInvestigacion: "maestria", modoAyuda: "coautor" }, { openalex: obras, guion: [
      { usos: [["buscar_literatura", { consulta: "juego cooperativo", desde: 2018 }]] },
      { usos: [["insertar_texto", { posicion: "despues_parrafo", parrafo: 2, texto: "El juego cooperativo mejoró la convivencia un 37 % [F1]." }]] }, { texto: "Agregado [F1]." }] });
    await pide(s.pg, "Agrega evidencia al planteamiento");
    const b = await s.pg.evaluate(() => Inv.busquedas());
    ok(b.length === 1 && b[0].base === "OpenAlex" && b[0].consulta === "juego cooperativo" && b[0].total === 2 && /desde 2018/.test(b[0].limites) && b[0].fecha, "Cada búsqueda queda con base, consulta, límites, fecha y resultados", b);
    await s.pg.evaluate(() => Inv.declaracion()); await espera(s.pg, 300);
    const d = (await docu(s.pg)).join("\n");
    ok(/propuso cerca de \d+ palabras/.test(d) && /«Planteamiento del problema»/.test(d), "La declaración dice cuánto escribió la IA y en qué apartado", d.slice(-900));
    ok(/Por confirmar por el autor/.test(d) && !/fueron revisadas por el autor/.test(d), "La declaración no afirma lo que Romus no puede saber");
    await s.pg.evaluate(() => { RomusUI.irPestana("investigar"); Herramientas.ejecutar("usoia"); }); await espera(s.pg, 300);
    ok(/juego cooperativo/.test(await resultado(s.pg)) && /No reemplaza una revisión sistemática/.test(await resultado(s.pg)), "Transparencia reúne uso de IA y búsquedas");
    await s.cerrar();
  });

  bloque("Universidades: trabajo en equipo", async (ok) => {
    const s = await panel(TESIS, {}, { openalex: obras });
    const r = await s.pg.evaluate(async () => {
      const w = (await Fuentes.buscar("juego", {}, new AbortController().signal)).obras[0];
      Biblio.guardarObra(Object.assign(Inv._h.apa(w), { resumen: "Mejoró un 37 %" }));
      Object.keys(localStorage).filter(k => /^romus\.biblio/.test(k)).forEach(k => localStorage.removeItem(k)); // otro equipo: solo tiene el documento
      const otra = Biblio.todas(), ris = Biblio.aRIS(otra), vuelta = Biblio.parsearRIS(ris);
      const cod = Conexion.exportar(true); const plano = atob(cod.replace("ROMUS1-", ""));
      Conexion.importar(cod);
      return { n: otra.length, ris, vuelta: vuelta[0], plano, clave: Config.perfil().apiKey };
    });
    ok(r.n === 1, "La biblioteca viaja dentro del documento");
    ok(/TY {2}- JOUR/.test(r.ris) && /AU {2}- Pérez, A\./.test(r.ris) && /DO {2}- 10\.1\/uno/.test(r.ris) && r.vuelta.titulo === "Juego cooperativo", "Exporta RIS y se puede volver a importar", r.ris);
    ok(!/prueba/.test(r.plano) && r.clave === "prueba", "La configuración para el equipo no lleva claves ni borra la de quien la recibe", r.plano);
    await s.cerrar();
  });

  bloque("Agente: cifra atribuida a otra fuente", async (ok) => {
    const s = await panel(TESIS, { modoAyuda: "coautor", nivelInvestigacion: "maestria" }, { openalex: (r) => RESP(r, { meta: { count: 2 }, results: [["W1", "Ana Pérez", "Uno", "37"], ["W2", "Luis Gil", "Dos", "64"]].map(([id, a, t, n]) => ({ id: "https://openalex.org/" + id, doi: "https://doi.org/10.1/" + id, display_name: t, publication_year: 2021, authorships: [{ author: { display_name: a } }], abstract_inverted_index: { "Mejoró": [0], [n]: [1], "%": [2] } })) }),
      guion: [{ usos: [["buscar_literatura", { consulta: "juego" }]] }, { usos: [["insertar_texto", { posicion: "despues_parrafo", parrafo: 2, texto: "Mejoró un 64 % [F1]." }]] }, { texto: "Mejoró un 64 % [F1]." }, { texto: "Mejoró un 37 % [F1] y un 64 % [F2]." }] });
    await pide(s.pg, "¿Qué se sabe del juego cooperativo?");
    ok(/No escribí nada/.test(devuelto(s.registro[2])) && /64 %/.test(devuelto(s.registro[2])), "No escribe la cifra de una fuente citando otra");
    ok(s.registro.length === 4 && /37 %/.test(await chat(s.pg)), "En el chat también la hace corregir", await chat(s.pg));
    await s.cerrar();
  });

  const cola = BLOQUES.slice();
  await Promise.all([0, 1, 2].map(async () => {
    while (cola.length) {
      const [titulo, fn] = cola.shift(); const lineas = [titulo];
      try { await fn(comprobador(lineas)); } catch (e) { comprobador(lineas)(false, titulo + ": " + e.message.split("\n")[0]); }
      console.log(lineas.join("\n"));
    }
  }));

  await nav.close(); srv.close();
  console.log(`\n${total - fallos.length} de ${total} pruebas pasaron.`);
  process.exit(fallos.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
