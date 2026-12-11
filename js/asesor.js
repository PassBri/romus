/* Romus · Asesor de investigación (método Kuetz).
   Basado en las funciones reales de un asesor de tesis:
   - Gestor del proyecto: etapas, avance, cronograma con fechas de entrega.            (enfoque funcional)
   - Guía disciplinar: normas, estructura y criterios del nivel.                         (enculturación)
   - Pensamiento crítico: preguntas socráticas sobre tu propio trabajo.                  (pensamiento crítico)
   - Autonomía: modo «Tutor» que guía sin redactar por ti.                               (emancipación)
   - Acompañamiento: bitácora de sesiones, tareas, logros y ánimo.                       (relación)
   Y la opción Pro: crear un proyecto completo desde cero con el método Kuetz, en 7 fases. */
window.Asesor = (function () {
  const H = () => Inv._h;
  const $ = (id) => document.getElementById(id);
  const CLAVE = "romus.proyectos.v1";
  const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();

  /* ---------- Estado del proyecto (por documento, solo en este equipo) ---------- */
  function todos() { try { return JSON.parse(localStorage.getItem(CLAVE) || "{}"); } catch (e) { return {}; } }
  /** El proyecto vive en el .docx (viaja con el archivo) y en una copia local; gana la versión más reciente. */
  function proyecto() {
    const t = todos(); const k = H().claveDoc();
    const local = t[k] || null;
    const enDoc = H().docLeer ? H().docLeer("romus.proyecto") : null;
    const elegido = (enDoc && (!local || (enDoc.actualizado || "") >= (local.actualizado || ""))) ? enDoc : local;
    return Object.assign({ creado: new Date().toISOString(), fechaFinal: "", hitos: [], sesiones: [], hechos: {}, decisiones: [] }, elegido || {});
  }
  function guardar(p) {
    p.actualizado = new Date().toISOString();
    try { const t = todos(); t[H().claveDoc()] = p; localStorage.setItem(CLAVE, JSON.stringify(t)); } catch (e) { /* sin almacenamiento */ }
    if (H().docGuardar) H().docGuardar("romus.proyecto", p);
  }

  /* ---------- Etapas del método Kuetz y detección local del avance ---------- */
  const ETAPAS = [
    { id: "tema", nombre: "Idea y tema", re: /^(t[ií]tulo|tema|idea|introducci[oó]n|resumen)/i, peso: 1, consejo: "Define un tema acotado: quién, dónde, cuándo y qué aspecto." },
    { id: "planteamiento", nombre: "Planteamiento", re: /(planteamiento|problema|pregunta|objetivo|justificaci[oó]n|contexto y necesidad)/i, peso: 2, consejo: "Problema con evidencia, pregunta investigable, objetivos medibles y justificación." },
    { id: "fundamentacion", nombre: "Fundamentación teórica", re: /(marco|antecedente|estado del arte|teor[ií]a|referencial|conceptual)/i, peso: 2, consejo: "Antecedentes recientes, teoría de base y el vacío que cubres." },
    { id: "metodologia", nombre: "Diseño metodológico", re: /(metodolog|dise[ñn]o|enfoque|poblaci[oó]n|muestra|participantes|t[eé]cnicas|instrumento)/i, peso: 2, consejo: "Enfoque, diseño, participantes, instrumentos, análisis y ética." },
    { id: "campo", nombre: "Instrumentos y trabajo de campo", re: /(validaci[oó]n|prueba piloto|trabajo de campo|recolecci[oó]n|aplicaci[oó]n del instrumento|procedimiento)/i, peso: 2, consejo: "Valida los instrumentos, haz una prueba piloto y recolecta los datos." },
    { id: "resultados", nombre: "Análisis y resultados", re: /(resultados|an[aá]lisis de (datos|resultados)|hallazgos)/i, peso: 2, consejo: "Presenta los datos con tablas y figuras, sin interpretarlos todavía." },
    { id: "discusion", nombre: "Discusión y conclusiones", re: /(discusi[oó]n|conclusi[oó]n|recomendaci|limitaci)/i, peso: 2, consejo: "Interpreta frente a la literatura, responde la pregunta y declara limitaciones." },
    { id: "sustentacion", nombre: "Sustentación", re: /^$/, peso: 1, consejo: "Prepara la presentación y practica con el simulacro de jurado." }
  ];

  /* Señales de contenido por etapa, con reglas fijas (sin IA). Cada una dice qué falta en palabras del estudiante. */
  const CITA = /\([A-ZÁÉÍÓÚÑ][^()]{1,80}?,?\s(19|20)\d{2}[a-z]?(,\s*p\.?\s*\d+)?\)|[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(\s(y|&|et al\.)\s?[A-ZÁÉÍÓÚÑ]?[a-záéíóúñ.]*)?\s\((19|20)\d{2}[a-z]?\)/g;
  function minCitas() { return { pregrado: 5, especializacion: 6, maestria: 12, doctorado: 25, posdoctorado: 15 }[Inv.nivel().id] || 8; }
  const SENALES = {
    planteamiento: () => [
      ["una pregunta de investigación (entre signos ¿ ?)", t => /¿[^?]{12,}\?/.test(t)],
      ["objetivos con verbos que se puedan lograr (determinar, analizar, describir…)", t => /\b(determinar|analizar|describir|comprender|evaluar|establecer|identificar|interpretar|explicar|dise[ñn]ar|proponer|comparar|caracterizar|reconstruir|examinar)\b/i.test(t)],
      ["evidencia del problema (datos, cifras o una fuente)", t => /\d+\s?%|\b\d{2,}\b|\((19|20)\d{2}\)|, (19|20)\d{2}\)/.test(t)]
    ],
    fundamentacion: () => [
      [`al menos ${minCitas()} citas con autor y año`, t => (t.match(CITA) || []).length >= minCitas()],
      ["estudios recientes (de los últimos 10 años)", t => { const y = new Date().getFullYear(); return (t.match(/(19|20)\d{2}/g) || []).some(a => +a >= y - 10 && +a <= y); }],
      ["el vacío que tu estudio cubre", t => /vac[ií]o|brecha|no se ha|poco (se ha )?estudiad|escas[oa]s? (estudios|investigaciones)|no existen/i.test(t)]
    ],
    metodologia: () => [
      ["el enfoque y el diseño", t => /enfoque|dise[ñn]o/i.test(t)],
      ["quiénes participan (población, muestra, participantes o corpus)", t => /poblaci[oó]n|muestra|participantes|corpus|informantes/i.test(t)],
      ["los instrumentos o técnicas", t => /instrumento|cuestionario|encuesta|entrevista|observaci[oó]n|ficha|escala|grupo focal/i.test(t)],
      ["cómo analizarás los datos", t => /an[aá]lisis|codificaci|estad[ií]stic|categor[ií]as|triangulaci/i.test(t)],
      ["las consideraciones éticas", t => /[eé]tic|consentimiento|asentimiento|confidencial/i.test(t)]
    ],
    resultados: () => [["tablas, figuras o categorías que presenten los datos", t => /tabla|figura|categor[ií]a|gr[aá]fic/i.test(t)]],
    discusion: () => [
      ["el contraste de tus resultados con autores (citas)", t => (t.match(CITA) || []).length >= 2],
      ["las limitaciones del estudio", t => /limitaci/i.test(t)]
    ]
  };
  function senales(id, texto) {
    const lista = SENALES[id] ? SENALES[id]() : [];
    const t = texto || "";
    const cumplidas = [], faltan = [];
    if (t.trim()) lista.forEach(([nombre, f]) => (f(t) ? cumplidas : faltan).push(nombre));
    else lista.forEach(([nombre]) => faltan.push(nombre));
    return { total: lista.length, cumplidas, faltan };
  }

  async function avance() {
    const ps = await Doc.leerParrafos();
    const titulos = ps.filter(p => Doc.esTitulo(p.estilo) && p.texto.trim());
    const est = {};
    ETAPAS.forEach(e => { est[e.id] = { palabras: 0, secciones: 0, texto: "" }; });
    const cuenta = (t) => t.trim() ? t.trim().split(/\s+/).length : 0;
    // Cada título cuenta para su etapa; un subtítulo que no nombra ninguna (p. ej. «Cambios por dimensión» bajo
    // «Resultados») hereda la etapa del título que lo contiene. Referencias y anexos no cuentan.
    const nivelDe = (estilo) => { const m = String(estilo || "").match(/(\d)/); return /^(t[ií]tulo|title)$/i.test(String(estilo).trim()) ? 0 : m ? +m[1] : 1; };
    const pila = [];
    const etapaDe = (t) => {
      const txt = t.texto.trim(), niv = nivelDe(t.estilo);
      while (pila.length && pila[pila.length - 1].niv >= niv) pila.pop();
      let e = /^(referencias|bibliograf[ií]a|anexos?|ap[eé]ndices?)\b/i.test(txt) ? { id: null } : ETAPAS.find(x => x.re.test(txt));
      if (!e) { const x = ETAPA_DE_SECCION.find(([re]) => re.test(txt)); if (x) e = ETAPAS.find(y => y.id === x[1]); }
      if (!e && pila.length) e = pila[pila.length - 1].e;
      pila.push({ niv, e });
      return e && e.id ? e : null;
    };
    titulos.forEach((t, k) => {
      const sig = titulos[k + 1] ? titulos[k + 1].i : ps.length;
      // Solo cuenta lo que escribió el estudiante: no las guías de Romus ni los [datos por confirmar].
      const cuerpo = ps.filter(p => p.i > t.i && p.i < sig && !Doc.esTitulo(p.estilo) && !/^\s*(\[?Romus\s*[·:])/.test(p.texto)).map(p => p.texto.replace(/\[[^\]]{0,60}por confirmar[^\]]{0,20}\]/gi, " ")).join("\n");
      const e = etapaDe(t);
      if (e) { est[e.id].palabras += cuenta(cuerpo); est[e.id].secciones++; est[e.id].texto += "\n" + cuerpo; }
    });
    const p = proyecto();
    const totalPal = ps.reduce((a, x) => a + (x.texto.trim() ? x.texto.trim().split(/\s+/).length : 0), 0);
    if (totalPal > 30 && !est.tema.secciones) est.tema.palabras = totalPal; // hay contenido aunque no tenga título
    // Palabras mínimas por etapa, escaladas por nivel: un marco teórico doctoral no se cumple con 500 palabras.
    const escala = { pregrado: 1, especializacion: 1, maestria: 1.6, doctorado: 2.5, posdoctorado: 1.5 }[Inv.nivel().id] || 1;
    const umbralBase = { tema: 15, planteamiento: 250, fundamentacion: 500, metodologia: 300, campo: 150, resultados: 250, discusion: 200, sustentacion: 1 };
    const filas = ETAPAS.map(e => {
      const pal = est[e.id].palabras;
      const manual = !!p.hechos[e.id];
      const umbral = e.id === "tema" || e.id === "sustentacion" ? umbralBase[e.id] : Math.round(umbralBase[e.id] * escala);
      const sen = senales(e.id, est[e.id].texto);
      // El contenido pesa por extensión y por señales de calidad (pregunta, citas, muestra, análisis…), revisadas sin IA.
      const calidad = sen.total ? 0.4 + 0.6 * sen.cumplidas.length / sen.total : 1;
      const frac = manual ? 1 : Math.min(1, pal / umbral) * calidad;
      return Object.assign({}, e, { palabras: pal, umbral, frac, hecha: frac >= 0.999, faltan: manual ? [] : sen.faltan, cumplidas: sen.cumplidas });
    });
    // Si ya hay resultados completos, el trabajo de campo se hizo aunque no tenga un apartado propio.
    const fr = (id) => filas.find(f => f.id === id);
    if (fr("resultados").hecha && !fr("campo").hecha) Object.assign(fr("campo"), { frac: 1, hecha: true, faltan: [], inferida: true });
    const total = filas.reduce((a, f) => a + f.peso, 0);
    const porc = Math.round(filas.reduce((a, f) => a + f.frac * f.peso, 0) / total * 100);
    const actual = filas.find(f => !f.hecha) || filas[filas.length - 1];
    return { filas, porc, actual, totalPal };
  }

  /* ---------- Ruta de la tesis según nivel y enfoque ---------- */
  // Nombre y apartados de cada etapa cambian con el enfoque; los de las primeras etapas salen de la estructura del nivel.
  const ETAPA_ENFOQUE = {
    campo: { cuantitativo: ["Instrumentos y trabajo de campo", ["Validación de instrumentos", "Prueba piloto", "Procedimiento de recolección"]],
             cualitativo: ["Inmersión y trabajo de campo", ["Acceso al campo", "Recolección (entrevistas, observación)", "Diario de campo"], "Entra al campo, recolecta y lleva tu diario; en lo cualitativo se analiza mientras se recolecta, hasta la saturación."],
             mixto: ["Trabajo de campo por fases", ["Validación de instrumentos", "Recolección cuantitativa", "Recolección cualitativa"], "Valida los instrumentos y recolecta cada fase en el orden que fija tu diseño mixto."],
             teorico: ["Corpus y fichaje documental", ["Construcción del corpus", "Fichas de análisis documental", "Matriz autor × categoría"], "Cierra el corpus con criterios explícitos y llena una ficha de análisis por cada texto."] },
    resultados: { cuantitativo: ["Análisis y resultados", ["Resultados descriptivos", "Contraste de hipótesis"]],
                  cualitativo: ["Análisis y hallazgos", ["Categorías y subcategorías", "Hallazgos con citas de los participantes"], "Presenta cada categoría con su definición y las citas de los participantes que la sustentan."],
                  mixto: ["Resultados e integración", ["Resultados cuantitativos", "Hallazgos cualitativos", "Integración (metainferencias)"], "Presenta los resultados de cada enfoque y explica cómo se integran."],
                  teorico: ["Análisis y argumentación", ["Reconstrucción de posiciones", "Contraste por categorías", "Tesis y objeciones"], "Reconstruye las posiciones, compáralas por categorías y defiende tu tesis frente a las objeciones más fuertes."] },
    discusion: { _: ["Discusión y conclusiones", ["Discusión", "Conclusiones", "Limitaciones", "Recomendaciones"]] },
    sustentacion: { _: ["Sustentación", ["Presentación", "Simulacro de jurado"]] }
  };
  const HERR_ENFOQUE = { teorico: { campo: ["instrumento", "biblioteca", "matriz", "fidelidad"], resultados: ["matriz", "fidelidad", "sincita", "aparevisor"] },
                         cualitativo: { campo: ["instrumento", "validacion", "etica", "atlas"], resultados: ["atlas", "aparevisor"] },
                         cuantitativo: { campo: ["instrumento", "validacion", "muestra", "spss"], resultados: ["spss", "aparevisor"] } };
  const ETAPA_DE_SECCION = [
    [/^(t[ií]tulo|resumen)/i, "tema"],
    [/(cronograma|presupuesto|financiaci|plan de trabajo|entidad anfitriona|trayectoria)/i, "metodologia"],
    [/(aporte original|referencias|estado del arte)/i, "fundamentacion"],
    [/(resultados esperados|impacto|divulgaci|introducci|hip[oó]tesis|supuestos|tesis|contexto|propuesta de intervenci)/i, "planteamiento"]
  ];
  function etapaDeSeccion(t) { const x = ETAPA_DE_SECCION.find(([re]) => re.test(t)); if (x) return x[1]; const e = ETAPAS.find(e => e.re.test(t)); return e ? e.id : "planteamiento"; }
  /** Etapas de la tesis para el nivel y enfoque actuales, con sus apartados. */
  function ruta() {
    const n = Inv.nivel(), e = Inv.enfoque();
    const porEtapa = {}; ETAPAS.forEach(x => { porEtapa[x.id] = []; });
    Inv.secciones().forEach(([t, subs]) => {
      const id = etapaDeSeccion(t);
      if (/^(Metodolog|Dise[ñn]o metodol)/i.test(t)) porEtapa.metodologia.push([t, subs || []]);
      else porEtapa[id].push([t, subs || []]);
    });
    return ETAPAS.map(x => {
      const ov = ETAPA_ENFOQUE[x.id] && (ETAPA_ENFOQUE[x.id][e.id] || ETAPA_ENFOQUE[x.id]._);
      const apartados = porEtapa[x.id].length ? porEtapa[x.id] : (ov ? ov[1].map(t => [t, []]) : []);
      const herr = (HERR_ENFOQUE[e.id] && HERR_ENFOQUE[e.id][x.id]) || (window.Herramientas ? Herramientas.paraEtapa(x.id).map(t => t.id) : []);
      return Object.assign({}, x, { nombre: ov ? ov[0] : x.nombre, consejo: (ov && ov[2]) || (e.id === "teorico" && x.id === "metodologia" ? "Diseño teórico, corpus y criterios de selección, técnica de análisis documental, rigor y ética." : x.consejo), apartados, herr, nivel: n, enfoque: e });
    });
  }
  function cabeceraRuta(c) {
    const { el } = H();
    const n = Inv.nivel(), e = Inv.enfoque();
    const fila = el("div", "inv-selectores");
    const sN = el("select"); Object.entries(Inv.NIVELES).forEach(([id, x]) => { const o = el("option", "", x.nombre); o.value = id; sN.appendChild(o); }); sN.value = n.id;
    const sE = el("select"); Object.entries(Inv.ENFOQUES).forEach(([id, x]) => { const o = el("option", "", x.nombre); o.value = id; sE.appendChild(o); }); sE.value = e.id;
    sN.onchange = () => { Inv.fijarNivel(sN.value); rutaTesis(); }; sE.onchange = () => { Inv.fijarEnfoque(sE.value); rutaTesis(); };
    fila.append(sN, sE); c.appendChild(fila);
  }
  async function rutaTesis() {
    const { tarjeta, el, etiqueta } = H();
    const n = Inv.nivel(), e = Inv.enfoque();
    let a = null; try { a = await avance(); } catch (x) { /* sin documento */ }
    const c = el("div", "inv-cuerpo asesor");
    c.appendChild(el("p", "guia-resumen", `${n.producto} (${n.nombre.toLowerCase()}) con enfoque ${e.nombre.toLowerCase()}: estas son sus etapas y los apartados de cada una.`));
    cabeceraRuta(c);
    c.appendChild(etiqueta("guia", "método Kuetz · cambia el nivel o el enfoque y la ruta se ajusta"));
    const ol = el("ol", "ruta-tesis");
    ruta().forEach((x, k) => {
      const f = a && a.filas.find(y => y.id === x.id);
      const li = el("li", f && f.hecha ? "hecha" : a && a.actual && a.actual.id === x.id ? "actual" : "");
      const b = el("button", "enlace-sutil", `${k + 1}. ${x.nombre}`); b.onclick = () => etapa(x.id);
      li.appendChild(b);
      if (x.apartados.length) li.appendChild(el("small", "", x.apartados.map(([t]) => t).join(" · ")));
      ol.appendChild(li);
    });
    c.appendChild(ol);
    const acc = el("div", "inv-acciones");
    const bE = el("button", "boton secundario", "Insertar la estructura completa"); bE.onclick = () => H().ejecutar(() => Inv.insertarEstructura());
    acc.appendChild(bE); c.appendChild(acc);
    tarjeta("Etapas de mi tesis", c);
    H().ui.hablar(`Tu ${n.producto.toLowerCase()}, nivel ${n.nombre.toLowerCase()} y enfoque ${e.nombre.toLowerCase()}, tiene ${ETAPAS.length} etapas. Toca una para ver qué incluye.`);
  }
  async function etapa(id) {
    const { tarjeta, el } = H();
    const x = ruta().find(y => y.id === id); if (!x) return rutaTesis();
    const c = el("div", "inv-cuerpo asesor");
    c.appendChild(el("p", "inv-nota", `${x.nivel.nombre} · ${x.enfoque.nombre}`));
    const sig = el("div", "guia-sencillo"); sig.append(el("b", "", "Qué lograr"), el("span", "", x.consejo)); c.appendChild(sig);
    // ¿Qué apartados ya están en el documento?
    let titulos = [];
    try { titulos = (await Doc.leerParrafos()).filter(p => Doc.esTitulo(p.estilo)).map(p => H().norm(p.texto)); } catch (e) { /* sin documento */ }
    const tiene = (t) => titulos.some(y => y.includes(H().norm(t).slice(0, 18)));
    if (x.apartados.length) {
      c.appendChild(el("div", "inv-sub", "Apartados de esta etapa"));
      const ul = el("ul", "guia-puntos ruta-apartados");
      x.apartados.forEach(([t, subs]) => {
        const li = el("li", tiene(t) ? "ok" : "", (tiene(t) ? "✓ " : "") + t);
        if (subs.length) li.appendChild(el("small", "", subs.join(" · ")));
        if (Inv.DESCRIPCIONES && Inv.DESCRIPCIONES[t]) li.title = Inv.DESCRIPCIONES[t];
        ul.appendChild(li);
      });
      c.appendChild(ul);
      const faltan = x.apartados.filter(([t]) => !tiene(t));
      if (faltan.length) {
        const bI = el("button", "boton secundario", `Agregar ${faltan.length === 1 ? "el apartado que falta" : "los " + faltan.length + " apartados que faltan"}`);
        bI.onclick = () => H().ejecutar(async () => {
          await Word.run(async (ctx) => {
            const body = ctx.document.body;
            faltan.forEach(([t, subs]) => { const h = body.insertParagraph(t, "End"); h.styleBuiltIn = "Heading1"; subs.forEach(s => { const h2 = body.insertParagraph(s, "End"); h2.styleBuiltIn = "Heading2"; }); });
            await ctx.sync();
          });
          H().ui.confirmar("Agregué los apartados al final del documento."); etapa(id);
        });
        c.appendChild(bI);
      }
    }
    if (window.Herramientas && x.herr.length) {
      c.appendChild(el("div", "inv-sub", "Herramientas para esta etapa"));
      const g = el("div", "etapa-herr"); x.herr.map(Herramientas.porId).filter(Boolean).forEach(t => g.appendChild(Herramientas.boton(t))); c.appendChild(g);
    }
    const nav = el("div", "inv-acciones");
    const k = ETAPAS.findIndex(y => y.id === id);
    if (k > 0) { const bA = el("button", "enlace-sutil", "← " + ruta()[k - 1].nombre); bA.onclick = () => etapa(ETAPAS[k - 1].id); nav.appendChild(bA); }
    const bR = el("button", "enlace-sutil", "Todas las etapas"); bR.onclick = () => rutaTesis(); nav.appendChild(bR);
    if (k < ETAPAS.length - 1) { const bS = el("button", "enlace-sutil", ruta()[k + 1].nombre + " →"); bS.onclick = () => etapa(ETAPAS[k + 1].id); nav.appendChild(bS); }
    c.appendChild(nav);
    tarjeta(`Etapa ${k + 1} · ${x.nombre}`, c);
    H().ui.hablar(`Etapa ${k + 1}: ${x.nombre}. ${x.consejo}`);
  }

  /* ---------- Cronograma: distribuye las etapas hacia atrás desde la fecha final ---------- */
  function planear(fechaFinal) {
    const fin = new Date(fechaFinal + "T12:00:00");
    const hoy = new Date(); hoy.setHours(12, 0, 0, 0);
    const dias = Math.max(14, Math.round((fin - hoy) / 864e5));
    const total = ETAPAS.reduce((a, e) => a + e.peso, 0);
    let acum = 0;
    return ETAPAS.map(e => {
      acum += e.peso;
      const f = new Date(hoy.getTime() + Math.round(dias * acum / total) * 864e5);
      return { id: e.id, nombre: e.nombre, fecha: f.toISOString().slice(0, 10) };
    });
  }
  const fmt = (iso) => { try { return new Date(iso + "T12:00:00").toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" }); } catch (e) { return iso; } };
  const diasA = (iso) => Math.round((new Date(iso + "T12:00:00") - new Date().setHours(12, 0, 0, 0)) / 864e5);

  async function miProyecto() {
    const { tarjeta, el, etiqueta } = H();
    const ui = H().ui;
    const a = await avance();
    const p = proyecto();
    const c = el("div", "inv-cuerpo asesor");
    const pun = el("div", "inv-puntaje"); pun.append(el("b", "", a.porc + "%"), el("span", "", `de avance · ${Inv.nivel().nombre} · ${a.totalPal.toLocaleString("es-CO")} palabras`)); c.appendChild(pun);
    c.appendChild(etiqueta("documento", "calculado sin IA"));
    const sig = el("div", "guia-sencillo");
    sig.append(el("b", "", "Lo que sigue: " + a.actual.nombre), el("span", "", a.actual.consejo));
    if (a.actual.palabras > 0 && a.actual.faltan && a.actual.faltan.length) sig.appendChild(el("small", "", "Aún no encuentro en tu texto: " + a.actual.faltan.join("; ") + "."));
    else if (a.actual.umbral > 1 && a.actual.palabras < a.actual.umbral) sig.appendChild(el("small", "", `Llevas ${a.actual.palabras} de unas ${a.actual.umbral} palabras para esta etapa en ${Inv.nivel().nombre.toLowerCase()}.`));
    c.appendChild(sig);
    if (window.Herramientas) {
      const hs = Herramientas.paraEtapa(a.actual.id);
      if (hs.length) { c.appendChild(el("div", "inv-sub", "Herramientas para esta etapa")); const g = el("div", "etapa-herr"); hs.forEach(t => g.appendChild(Herramientas.boton(t))); c.appendChild(g); }
    }
    // Etapas
    const lista = el("div", "etapas");
    a.filas.forEach(f => {
      const fila = el("label", "etapa" + (f.hecha ? " hecha" : f === a.actual ? " actual" : ""));
      const chk = el("input"); chk.type = "checkbox"; chk.checked = f.hecha; chk.title = "Marcar como terminada";
      chk.onchange = () => { const q = proyecto(); q.hechos[f.id] = chk.checked; guardar(q); miProyecto(); };
      const barra = el("i", "barra"); const r = el("i"); r.style.width = Math.round(f.frac * 100) + "%"; barra.appendChild(r);
      const hito = (p.hitos || []).find(h => h.id === f.id);
      const nombre = el("span", "", f.nombre);
      fila.append(chk, nombre, barra);
      if (hito) { const d = diasA(hito.fecha); const s = el("small", d < 0 && !f.hecha ? "vencida" : "", fmt(hito.fecha) + (f.hecha ? "" : d < 0 ? ` · venció hace ${-d} d` : ` · ${d} d`)); fila.appendChild(s); }
      lista.appendChild(fila);
    });
    c.appendChild(lista);
    // Fecha final y cronograma
    const fila = el("div", "inv-acciones");
    fila.appendChild(el("span", "inv-nota", "Fecha de entrega o sustentación:"));
    const f = el("input"); f.type = "date"; f.value = p.fechaFinal || ""; f.className = "fecha";
    const bP = el("button", "boton secundario", p.hitos && p.hitos.length ? "Recalcular cronograma" : "Crear cronograma");
    bP.onclick = () => { if (!f.value) { f.focus(); return; } const q = proyecto(); q.fechaFinal = f.value; q.hitos = planear(f.value); guardar(q); miProyecto(); ui.hablar("Listo, repartí las etapas hasta tu fecha de entrega."); };
    fila.append(f, bP); c.appendChild(fila);
    if (p.hitos && p.hitos.length) {
      const bT = el("button", "boton secundario", "Insertar cronograma en el documento");
      bT.onclick = () => H().ejecutar(() => insertarCronograma(proyecto().hitos));
      c.appendChild(bT);
    }
    // Tareas de la última sesión
    const ult = (p.sesiones || [])[p.sesiones.length - 1];
    if (ult && ult.tareas && ult.tareas.length) {
      c.appendChild(el("div", "inv-sub", `Tareas de la sesión del ${fmt(ult.fecha.slice(0, 10))}`));
      ult.tareas.forEach((t, k) => {
        const l = el("label", "tarea" + (t.hecho ? " hecha" : ""));
        const chk = el("input"); chk.type = "checkbox"; chk.checked = !!t.hecho;
        chk.onchange = () => { const q = proyecto(); q.sesiones[q.sesiones.length - 1].tareas[k].hecho = chk.checked; guardar(q); l.classList.toggle("hecha", chk.checked); if (chk.checked) ui.hablar("¡Bien! Una tarea menos."); };
        l.append(chk, el("span", "", t.tarea + (t.plazo_dias ? ` (${t.plazo_dias} días)` : "")));
        c.appendChild(l);
      });
    }
    const acc = el("div", "inv-acciones");
    const bS = el("button", "boton primario", "Sesión de asesoría"); bS.onclick = () => H().ejecutar(sesion);
    const bH = el("button", "boton secundario", `Bitácora (${(p.sesiones || []).length})`); bH.onclick = () => bitacora();
    acc.append(bS, bH); c.appendChild(acc);
    tarjeta("Mi proyecto", c);
    ui.hablar(`Llevas ${a.porc} por ciento. Lo que sigue: ${a.actual.nombre}.`);
  }

  async function insertarCronograma(hitos) {
    await Word.run(async (ctx) => {
      const body = ctx.document.body;
      const h = body.insertParagraph("Cronograma", "End"); h.styleBuiltIn = "Heading1";
      const filas = [["Etapa", "Fecha límite"]].concat(hitos.map(x => [x.nombre, fmt(x.fecha)]));
      try { const p = body.insertParagraph("", "End"); p.insertTable(filas.length, 2, "After", filas); }
      catch (e) { hitos.forEach(x => body.insertParagraph(`${x.nombre}: ${fmt(x.fecha)}`, "End")); }
      await ctx.sync();
    });
    H().ui.confirmar("Agregué el cronograma al final del documento.");
  }

  /* ---------- Sesión de asesoría ---------- */
  async function sesion() {
    const { documentoNumerado, pedirHerramienta, tarjeta, el, etiqueta, registrar, verificar, irA } = H();
    const ui = H().ui;
    const doc = await documentoNumerado();
    const a = await avance();
    const p = proyecto();
    const ult = (p.sesiones || [])[p.sesiones.length - 1];
    const prox = (p.hitos || []).find(h => h.id === a.actual.id);
    const tutor = (Config.get().modoAyuda || "tutor") === "tutor";
    const d = await pedirHerramienta("sesion_asesoria", "Sesión de asesoría de investigación.",
      { type: "object", properties: {
        avance: { type: "string", description: "Qué avanzó desde la última sesión (o estado general si es la primera), 1 o 2 frases" },
        diagnostico: { type: "string", description: "Diagnóstico honesto de la etapa actual, 2 o 3 frases" },
        prioridades: { type: "array", items: { type: "object", properties: {
          titulo: { type: "string" }, porque: { type: "string" }, como: { type: "string", description: "Cómo hacerlo, concreto" },
          evidencia: { type: "string", description: "Fragmento LITERAL del documento relacionado (máx. 20 palabras) o vacío" } }, required: ["titulo", "porque", "como"] }, description: "Exactamente 3, de la más importante a la menos" },
        preguntas: { type: "array", items: { type: "string" }, description: "3 preguntas socráticas que obliguen al estudiante a pensar su propio trabajo" },
        tareas: { type: "array", items: { type: "object", properties: { tarea: { type: "string" }, plazo_dias: { type: "integer" } }, required: ["tarea"] }, description: "3 a 5 tareas concretas para la próxima sesión" },
        logro: { type: "string", description: "Algo que hizo bien (reconocimiento sincero, sin exagerar)" },
        decisiones: { type: "array", items: { type: "string" }, description: "Decisiones de diseño que el estudiante YA tomó y que se leen en el documento (enfoque, diseño, muestra, instrumento, teoría…), cada una en una frase con su porqué; solo las nuevas respecto a las registradas; máximo 3" }
      }, required: ["diagnostico", "prioridades", "preguntas", "tareas"] },
      `Actúa como un asesor de investigación experimentado, exigente y cercano. Nivel: ${Inv.nivel().nombre}. Enfoque: ${Inv.enfoque().nombre}.
Etapa actual estimada: ${a.actual.nombre} (avance ${a.porc} %). ${prox ? `Fecha límite de esta etapa: ${prox.fecha} (${diasA(prox.fecha)} días).` : ""}
${(p.decisiones || []).length ? `Decisiones del proyecto ya registradas (respétalas o cuestiónalas con argumentos): ${p.decisiones.map(x => x.texto).join("; ")}.` : ""}
${(p.sesiones || []).length > 1 ? `Diagnósticos de sesiones anteriores: ${p.sesiones.slice(-4, -1).map(x => x.fecha.slice(0, 10) + ": " + x.diagnostico).join(" | ")}` : ""}
${ult ? `Última sesión (${ult.fecha.slice(0, 10)}): tareas asignadas → ${ult.tareas.map(t => `${t.tarea} [${t.hecho ? "hecha" : "pendiente"}]`).join("; ")}. Palabras entonces: ${ult.palabras}; ahora: ${a.totalPal}.` : "Es la primera sesión."}
${tutor ? "MODO TUTOR: no redactes apartados por el estudiante; guía con indicaciones, preguntas y ejemplos breves." : "Puedes sugerir redacciones breves cuando ayuden."}

DOCUMENTO:
${doc.texto}`);
    const s = { fecha: new Date().toISOString(), palabras: a.totalPal, etapa: a.actual.id, diagnostico: d.diagnostico, prioridades: d.prioridades || [], preguntas: d.preguntas || [], tareas: (d.tareas || []).map(t => ({ tarea: t.tarea, plazo_dias: t.plazo_dias || 0, hecho: false })) };
    p.sesiones = (p.sesiones || []).concat([s]).slice(-30);
    const previas = new Set((p.decisiones || []).map(x => norm(x.texto)));
    p.decisiones = (p.decisiones || []).concat((d.decisiones || []).filter(x => x && !previas.has(norm(x))).map(x => ({ fecha: s.fecha, texto: String(x).slice(0, 240) }))).slice(-25);
    guardar(p);
    registrar("Sesión de asesoría", a.actual.nombre, "modelo");

    const c = el("div", "inv-cuerpo asesor");
    c.appendChild(etiqueta("modelo", "asesor Romus"));
    if (d.logro) { const l = el("div", "guia-caja ejemplo"); l.append(el("b", "", "Lo que hiciste bien"), el("span", "", d.logro)); c.appendChild(l); }
    if (d.avance) c.appendChild(el("p", "inv-nota", "Avance: " + d.avance));
    c.appendChild(el("p", "guia-resumen", d.diagnostico));
    c.appendChild(el("div", "inv-sub", "Tus 3 prioridades"));
    (d.prioridades || []).forEach((x, k) => {
      const b = el("div", "prioridad");
      b.appendChild(el("b", "", `${k + 1}. ${x.titulo}`));
      b.appendChild(el("span", "", x.porque));
      b.appendChild(el("small", "", "Cómo: " + x.como));
      const i = x.evidencia ? verificar(x.evidencia, doc.parrafos) : -1;
      if (i >= 0) { const ir = el("button", "enlace-sutil", "Ver en el documento"); ir.onclick = () => irA(i); b.appendChild(ir); }
      c.appendChild(b);
    });
    c.appendChild(el("div", "inv-sub", "Piénsalo antes de seguir"));
    const ul = el("ul", "guia-puntos"); (d.preguntas || []).forEach(q => ul.appendChild(el("li", "", q))); c.appendChild(ul);
    c.appendChild(el("div", "inv-sub", "Tareas para la próxima sesión"));
    const ol = el("ol", "guia-puntos"); s.tareas.forEach(t => ol.appendChild(el("li", "", t.tarea + (t.plazo_dias ? ` · ${t.plazo_dias} días` : "")))); c.appendChild(ol);
    const acc = el("div", "inv-acciones");
    const bM = el("button", "boton secundario", "Ver mi proyecto"); bM.onclick = () => miProyecto();
    acc.appendChild(bM); c.appendChild(acc);
    tarjeta("Sesión de asesoría", c);
    ui.hablar(`${d.logro ? d.logro + " " : ""}${d.diagnostico} Tu primera prioridad: ${(d.prioridades[0] || {}).titulo || ""}.`);
  }

  function bitacora() {
    const { tarjeta, el } = H();
    const p = proyecto();
    const c = el("div", "inv-cuerpo asesor");
    if (!(p.sesiones || []).length) c.appendChild(el("p", "inv-nota", "Aún no hay sesiones. Pide una: «Ok Romus, sesión de asesoría»."));
    if ((p.decisiones || []).length) {
      c.appendChild(el("div", "inv-sub", "Decisiones del proyecto"));
      const ul = el("ul", "guia-puntos"); p.decisiones.forEach(x => ul.appendChild(el("li", "", x.texto))); c.appendChild(ul);
      c.appendChild(el("div", "inv-sub", "Sesiones"));
    }
    (p.sesiones || []).slice().reverse().forEach(s => {
      const d = el("details", "guia-mas");
      d.appendChild(el("summary", "", `${fmt(s.fecha.slice(0, 10))} · ${(ETAPAS.find(e => e.id === s.etapa) || {}).nombre || ""} · ${s.palabras} palabras`));
      d.appendChild(el("p", "guia-resumen chico", s.diagnostico));
      const ul = el("ul", "guia-puntos"); s.tareas.forEach(t => ul.appendChild(el("li", "", (t.hecho ? "✓ " : "○ ") + t.tarea))); d.appendChild(ul);
      c.appendChild(d);
    });
    const v = el("button", "boton secundario", "← Mi proyecto"); v.onclick = () => miProyecto(); c.appendChild(v);
    tarjeta("Bitácora de asesorías", c);
  }

  /* =====================================================================
     ROMUS PRO · Crear un proyecto completo desde cero (método Kuetz, 7 fases)
     ===================================================================== */
  // Licencia provisional sin servidor: formato ROMUS-XXXX-XXXX-XXXX con dígito de control.
  // Para cobrar de verdad hay que validar contra un servidor (por ejemplo, el webhook de Hotmart).
  function codigoValido(cod) {
    const m = String(cod || "").trim().toUpperCase().match(/^ROMUS-([A-Z0-9]{4})-([A-Z0-9]{4})-([A-Z0-9]{4})$/);
    if (!m) return false;
    const cuerpo = m[1] + m[2] + m[3].slice(0, 3);
    let s = 7; for (const ch of cuerpo) s = (s * 31 + ch.charCodeAt(0)) % 36;
    return s.toString(36).toUpperCase() === m[3][3];
  }
  function esPro() { return codigoValido(Config.get().codigoPro); }
  function pruebaDisponible() { return !(Config.get().pruebaProUsada > 0); }

  const FASES = [
    ["Descubrir", "Entrevista: tu idea, tu contexto y tus recursos"],
    ["Delimitar", "Título, problema, pregunta, objetivos y justificación (tú apruebas)"],
    ["Fundamentar", "Búsqueda de fuentes reales y marco teórico con citas APA 7"],
    ["Diseñar", "Metodología completa según tu nivel y enfoque"],
    ["Planear", "Cronograma y presupuesto"],
    ["Verificar", "Matriz de coherencia y verificación de referencias"],
    ["Declarar", "Declaración de uso de IA"]
  ];

  let coautorParaCrear = 0; // momento en que el estudiante eligió Coautor para «Crear mi proyecto» (vence en 3 h)
  /** En modo Tutor, «Crear mi proyecto» pregunta antes de redactar: es la única función que escribe el anteproyecto completo. */
  function puertaTutor(temaInicial) {
    const { tarjeta, el, registrar } = H();
    const c = el("div", "inv-cuerpo asesor");
    c.appendChild(el("p", "guia-resumen", "Estás en modo Tutor: Romus te guía y te pregunta, pero no escribe tu trabajo. «Crear mi proyecto» redacta un anteproyecto completo, así que elige cómo quieres seguir."));
    const op = (ico, t, d, fn) => { const b = el("button", "asesor-op"); b.append((window.Herramientas ? Herramientas.icono(ico) : el("i", "", ico))); const tx = el("span", ""); tx.append(el("b", "", t), el("small", "", d)); b.appendChild(tx); b.onclick = fn; c.appendChild(b); };
    op("🧭", "Construirlo conmigo, paso a paso (Tutor)", "Inserto la estructura de tu nivel con una guía en cada apartado y te acompaño etapa por etapa. Lo escribes tú.", () => H().ejecutar(async () => { await Inv.insertarEstructura(); await miProyecto(); }));
    op("✍️", "Redactar el borrador completo (Coautor, solo esta vez)", "Romus redacta el anteproyecto como borrador. Queda registrado en tu declaración de uso de IA.", () => { coautorParaCrear = Date.now(); registrar("Crear mi proyecto en modo Coautor", "El estudiante pidió un borrador completo estando en modo Tutor", "modelo"); nuevoProyecto(temaInicial); });
    c.appendChild(el("p", "inv-nota", "Puedes cambiar el modo cuando quieras en Ajustes → Asesor de investigación."));
    tarjeta("Crear mi proyecto", c);
    H().ui.hablar("Estás en modo Tutor. ¿Lo construimos juntos paso a paso, o prefieres que redacte un borrador completo esta vez?");
  }

  function nuevoProyecto(temaInicial) {
    if (Inv.modoTutor && Inv.modoTutor() && !creandoComoCoautor()) { puertaTutor(temaInicial); return; }
    const { tarjeta, el } = H();
    const c = el("div", "inv-cuerpo asesor pro");
    const cab = el("div", "pro-cab"); cab.append(el("span", "pro-sello", "★ PRO"), el("span", "", "Método Kuetz · 7 fases"));
    c.appendChild(cab);
    c.appendChild(el("p", "guia-resumen", "Te hago unas preguntas y construimos juntos un proyecto completo en tu documento: con fuentes reales, metodología, cronograma y presupuesto. Tú apruebas cada parte."));
    const ol = el("ol", "fases"); FASES.forEach(([n, d]) => { const li = el("li"); li.append(el("b", "", n), el("span", "", d)); ol.appendChild(li); }); c.appendChild(ol);
    if (!esPro() && !pruebaDisponible()) {
      const caja = el("div", "guia-caja error"); caja.append(el("b", "", "Función Pro"), el("span", "", "Ya usaste tu proyecto de prueba. Ingresa tu código Pro en Ajustes → Romus Pro para crear más."));
      c.appendChild(caja);
      tarjeta("Crear proyecto desde cero", c); return;
    }
    if (!esPro()) c.appendChild(el("p", "inv-nota", "Tienes 1 proyecto de prueba gratis."));
    // Formulario de la fase 1 (Descubrir)
    const campos = [
      ["tema", "¿Sobre qué quieres investigar? *", "Ej.: el juego cooperativo para mejorar la convivencia en el recreo", temaInicial || ""],
      ["poblacion", "¿Con quiénes y dónde? (si es teórica: ¿qué autores u obras?)", "Ej.: estudiantes de 6.º de un colegio público de Floridablanca", ""],
      ["problema", "¿Qué problema has observado? (opcional)", "Ej.: muchos conflictos y agresiones durante el recreo", ""],
      ["recursos", "¿Cuánto tiempo y qué recursos tienes? (opcional)", "Ej.: 6 meses, acceso a dos cursos, sin presupuesto externo", ""]
    ];
    const vals = {};
    campos.forEach(([id, lab, ph, v]) => {
      const l = el("label", "campo-pro"); l.appendChild(el("span", "", lab));
      const t = el("textarea"); t.rows = 2; t.placeholder = ph; t.value = v; vals[id] = t; l.appendChild(t); c.appendChild(l);
    });
    const fila = el("div", "inv-selectores");
    const sN = el("select"); Object.entries(Inv.NIVELES).forEach(([id, n]) => { const o = el("option", "", n.nombre); o.value = id; sN.appendChild(o); }); sN.value = Inv.nivel().id;
    const sE = el("select"); [["auto", "Que Romus elija el enfoque"], ["cuantitativo", "Cuantitativo"], ["cualitativo", "Cualitativo"], ["mixto", "Mixto"], ["teorico", "Teórico-documental (filosofía, teoría)"]].forEach(([v, t]) => { const o = el("option", "", t); o.value = v; sE.appendChild(o); });
    fila.append(sN, sE); c.appendChild(fila);
    const ir = el("button", "boton primario", "Empezar →");
    ir.onclick = () => {
      if (!vals.tema.value.trim()) { vals.tema.focus(); return; }
      Inv.fijarNivel(sN.value);
      H().ejecutar(() => fase2({ tema: vals.tema.value.trim(), poblacion: vals.poblacion.value.trim(), problema: vals.problema.value.trim(), recursos: vals.recursos.value.trim(), enfoque: sE.value }));
    };
    c.appendChild(ir);
    c.appendChild(el("p", "inv-nota", "Romus no inventa datos ni resultados: construye la propuesta (anteproyecto). Los resultados salen de tu trabajo de campo o de tu análisis del corpus."));
    tarjeta("Crear proyecto desde cero", c);
    setTimeout(() => vals.tema.focus(), 50);
    H().ui.hablar("Vamos a crear tu proyecto. Cuéntame sobre qué quieres investigar.");
  }

  let borrador = null;

  function progresoFases(c, activa) {
    const { el } = H();
    const f = el("div", "fases-mini");
    FASES.forEach(([n], k) => f.appendChild(el("span", k < activa ? "hecha" : k === activa ? "activa" : "", n)));
    c.appendChild(f);
  }

  async function fase2(datos, ajuste) {
    const { pedirHerramienta, tarjeta, el, etiqueta } = H();
    const n = Inv.nivel();
    const d = await pedirHerramienta("delimitar_proyecto", "Delimita un proyecto de investigación a partir de la entrevista.",
      { type: "object", properties: {
        titulo: { type: "string" }, enfoque: { type: "string", enum: ["cuantitativo", "cualitativo", "mixto", "teorico"], description: "teorico = investigación teórico-documental (filosofía, epistemología, teoría): trabaja con un corpus de textos y argumentos, sin participantes" },
        problema: { type: "string", description: "Planteamiento del problema en 2 o 3 párrafos separados por \\n, sin datos inventados: donde falte evidencia, indica [dato por confirmar]" },
        pregunta: { type: "string" }, objetivo_general: { type: "string" }, objetivos_especificos: { type: "array", items: { type: "string" } },
        justificacion: { type: "string", description: "1 o 2 párrafos" },
        hipotesis: { type: "string", description: "Hipótesis (cuantitativo/mixto), supuestos orientadores (cualitativo) o tesis a defender (teorico)" },
        palabras_clave_ingles: { type: "array", items: { type: "string" }, description: "2 búsquedas de 3 a 5 palabras clave en inglés para encontrar literatura" }
      }, required: ["titulo", "enfoque", "problema", "pregunta", "objetivo_general", "objetivos_especificos", "justificacion", "palabras_clave_ingles"] },
      `Nivel: ${n.nombre} (${n.producto}). Enfoque pedido: ${datos.enfoque === "auto" ? "elige el más adecuado y justifícalo en la justificación" : datos.enfoque}.
Entrevista:
- Tema: ${datos.tema}
- Participantes y lugar: ${datos.poblacion || "(no indicado)"}
- Problema observado: ${datos.problema || "(no indicado)"}
- Tiempo y recursos: ${datos.recursos || "(no indicado)"}
${ajuste ? "\nAJUSTES PEDIDOS POR EL ESTUDIANTE SOBRE LA VERSIÓN ANTERIOR: " + ajuste : ""}
Redacta con calidad académica en español. No inventes cifras, autores ni citas.`);
    borrador = { datos, d };
    Inv.fijarEnfoque(d.enfoque);
    const c = el("div", "inv-cuerpo asesor pro");
    progresoFases(c, 1);
    c.appendChild(etiqueta("modelo", "revísalo antes de aprobar"));
    const bloque = (t, v) => { if (!v || (Array.isArray(v) && !v.length)) return; c.appendChild(el("div", "inv-sub", t)); if (Array.isArray(v)) { const ol = el("ol", "guia-puntos"); v.forEach(x => ol.appendChild(el("li", "", x))); c.appendChild(ol); } else c.appendChild(el("p", "guia-resumen chico", v)); };
    bloque("Título", d.titulo); bloque("Enfoque", (Inv.ENFOQUES[d.enfoque] || {}).nombre || d.enfoque); bloque("Pregunta", d.pregunta); bloque("Objetivo general", d.objetivo_general);
    bloque("Objetivos específicos", d.objetivos_especificos); bloque(d.enfoque === "teorico" ? "Tesis a defender" : d.enfoque === "cualitativo" ? "Supuestos" : "Hipótesis", d.hipotesis);
    const det = el("details", "guia-mas"); det.appendChild(el("summary", "", "Problema y justificación"));
    det.appendChild(el("p", "guia-resumen chico", d.problema)); det.appendChild(el("p", "guia-resumen chico", d.justificacion)); c.appendChild(det);
    const aj = el("textarea"); aj.rows = 2; aj.placeholder = "¿Algo que cambiar? Ej.: «enfócalo en niñas», «hazlo cualitativo»"; aj.className = "ajuste";
    c.appendChild(aj);
    const acc = el("div", "inv-acciones");
    const bA = el("button", "boton primario", "Aprobar y continuar →"); bA.onclick = () => H().ejecutar(fasesRestantes);
    const bR = el("button", "boton secundario", "Ajustar"); bR.onclick = () => { if (aj.value.trim()) H().ejecutar(() => fase2(datos, aj.value.trim())); else aj.focus(); };
    acc.append(bA, bR); c.appendChild(acc);
    tarjeta("Fase 2 · Delimitar", c);
    H().ui.hablar(`Te propongo esta pregunta: ${d.pregunta} Revísala y apruébala para continuar.`);
  }

  function claveCita(k) { return `[F${k + 1}]`; }

  async function fasesRestantes() {
    if (!borrador) return;
    const { pedirHerramienta, tarjeta, el, buscarOpenAlex, apa, registrar } = H();
    const ui = H().ui;
    const { datos, d } = borrador;
    const n = Inv.nivel(), e = Inv.enfoque();
    const pinta = (k, txt) => {
      const c = el("div", "inv-cuerpo asesor pro"); progresoFases(c, k);
      c.appendChild(el("p", "guia-resumen", txt)); tarjeta("Creando tu proyecto…", c);
    };
    // Fase 3 · Fundamentar: fuentes REALES
    pinta(2, "Buscando fuentes académicas reales en OpenAlex…");
    let obras = [];
    for (const q of (d.palabras_clave_ingles || []).slice(0, 2).concat([datos.tema])) {
      try { (await buscarOpenAlex(q, true)).forEach(w => { if (!obras.some(o => o.id === w.id)) obras.push(w); }); } catch (x) { /* seguir */ }
      if (obras.length >= 12) break;
    }
    const fuentes = obras.slice(0, 12).map(apa);
    const listaF = fuentes.map((f, k) => `${claveCita(k)} ${f.autores.slice(0, 3).join(", ")} (${f.anio}). ${f.titulo}. ${f.fuente || ""}`).join("\n");
    pinta(2, `Encontré ${fuentes.length} fuentes reales. Redactando antecedentes y marco teórico…`);
    const m = await pedirHerramienta("marco_teorico", "Redacta antecedentes y marco teórico citando SOLO las fuentes dadas.",
      { type: "object", properties: {
        antecedentes: { type: "string", description: "3 a 5 párrafos separados por \\n. Cita con las claves [F1], [F2]… únicamente de la lista" },
        marco_teorico: { type: "string", description: "3 a 5 párrafos separados por \\n con las teorías y conceptos clave. Si citas, usa solo las claves de la lista" },
        marco_conceptual: { type: "array", items: { type: "object", properties: { concepto: { type: "string" }, definicion: { type: "string" } }, required: ["concepto", "definicion"] } }
      }, required: ["antecedentes", "marco_teorico"] },
      `Proyecto: ${d.titulo}\nPregunta: ${d.pregunta}\nObjetivo: ${d.objetivo_general}\n\nFUENTES REALES DISPONIBLES (no uses otras, no inventes autores ni años; si una fuente no es pertinente, no la cites):\n${listaF || "(ninguna: escribe sin citas y señala [completar con fuentes])"}`);
    // Fidelidad: ¿cada cita dice lo que la fuente dice? Se compara cada oración con el resumen real de la obra.
    pinta(2, "Comparando cada cita con el resumen de su fuente…");
    const fidelidad = await revisarFidelidad([m.antecedentes, m.marco_teorico], obras.slice(0, 12), d.titulo).catch(() => null);
    // Fase 4 · Diseñar
    pinta(3, "Diseñando la metodología…");
    const secMet = (Inv.secciones().find(([t]) => /^(Metodolog|Dise[ñn]o metodol)/.test(t)) || ["Metodología", []])[1] || [];
    const met = await pedirHerramienta("metodologia", "Redacta la metodología del proyecto.",
      { type: "object", properties: { apartados: { type: "array", items: { type: "object", properties: { titulo: { type: "string" }, texto: { type: "string", description: "1 a 3 párrafos separados por \\n" } }, required: ["titulo", "texto"] } } }, required: ["apartados"] },
      `Nivel: ${n.nombre}. Enfoque: ${e.nombre}. Proyecto: ${d.titulo}. Participantes y lugar: ${datos.poblacion || "por definir"}. Recursos: ${datos.recursos || "por definir"}.\nObjetivos específicos: ${d.objetivos_especificos.join("; ")}\nRedacta estos apartados, en este orden: ${secMet.join("; ")}. Sé concreto y coherente con cada objetivo. No inventes cifras de población: usa [por confirmar] donde falte un dato.`);
    // Fase 5 · Planear
    pinta(4, "Planeando cronograma y presupuesto…");
    const plan = await pedirHerramienta("plan", "Cronograma y presupuesto del proyecto.",
      { type: "object", properties: {
        cronograma: { type: "array", items: { type: "object", properties: { actividad: { type: "string" }, inicio_mes: { type: "integer" }, fin_mes: { type: "integer" } }, required: ["actividad", "inicio_mes", "fin_mes"] } },
        presupuesto: { type: "array", items: { type: "object", properties: { rubro: { type: "string" }, descripcion: { type: "string" }, valor_cop: { type: "integer" } }, required: ["rubro", "descripcion", "valor_cop"] } },
        resultados_esperados: { type: "array", items: { type: "string" } }
      }, required: ["cronograma", "presupuesto", "resultados_esperados"] },
      `Proyecto de ${n.nombre}: ${d.titulo}. Tiempo y recursos: ${datos.recursos || "6 meses, recursos propios"}. Objetivos: ${d.objetivos_especificos.join("; ")}. Presupuesto realista en pesos colombianos (COP) para un estudiante.`);
    // Escribir en Word
    pinta(5, "Escribiendo el proyecto en tu documento…");
    // [F1][F2] o [F1; F2] → una sola cita APA «(A, 2020; B, 2021)». Si el autor ya está nombrado
    // justo antes («Searle [F2] sostiene»), queda como cita narrativa: «Searle (1980) sostiene».
    const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // Si la IA ya nombró a los autores («Roseth, Johnson y Johnson [F3]»), la lista se reemplaza por su forma APA
    // («Roseth et al. (2008)») en vez de repetirlos en un paréntesis.
    const citar = (txt) => {
      const s = String(txt || "");
      const re = /\s*\[F\d+(?:\s*[\];,]+\s*\[?F\d+)*\]?/g;
      let out = "", ult = 0, m;
      while ((m = re.exec(s))) {
        out += s.slice(ult, m.index); ult = re.lastIndex;
        const ks = Array.from(new Set((m[0].match(/F(\d+)/g) || []).map(x => +x.slice(1) - 1))).filter(k => fuentes[k]);
        if (!ks.length) continue;
        const f = fuentes[ks[0]], ap = f.autores[0];
        const nombrados = ks.length === 1 && ap ? out.match(new RegExp(esc(ap) + "((?:,\\s*[^\\s,()]+){0,8},?\\s+(?:y|&)\\s+[^\\s,()]+|\\s+et al\\.?|\\s+y\\s+(?:col(?:aboradores|s)?\\.?|otros))?\\s*$")) : null;
        if (nombrados) {
          const n = f.autores.length;
          const quien = n >= 3 ? `${ap} et al.` : n === 2 ? `${ap} y ${f.autores[1]}` : ap;
          out = out.slice(0, nombrados.index) + `${quien} (${f.anio})`;
        } else out = out.replace(/\s+$/, "") + " (" + ks.map(k => fuentes[k].cita.replace(/^\(|\)$/g, "")).sort((a, b) => a.localeCompare(b, "es")).join("; ") + ")";
      }
      return (out + s.slice(ult)).replace(/\s+([.,;])/g, "$1").replace(/\(\s*\)/g, "");
    };
    const usadas = new Set(); [m.antecedentes, m.marco_teorico].forEach(t => (String(t).match(/\[F[^\]]*\]?/g) || []).forEach(x => (x.match(/F(\d+)/g) || []).forEach(y => usadas.add(+y.slice(1) - 1))));
    const refs = Array.from(usadas).map(k => fuentes[k]).filter(Boolean).sort((a, b) => a.texto.localeCompare(b.texto, "es"));
    await Word.run(async (ctx) => {
      const body = ctx.document.body;
      const ps = body.paragraphs; ps.load("items/text"); await ctx.sync();
      if (ps.items.filter(p => p.text.trim()).length <= 1) body.clear();
      const H1 = (t) => { const p = body.insertParagraph(t, "End"); p.styleBuiltIn = "Heading1"; };
      const H2 = (t) => { const p = body.insertParagraph(t, "End"); p.styleBuiltIn = "Heading2"; };
      const P = (t) => String(t || "").split(/\n+/).map(x => x.trim()).filter(Boolean).forEach(x => { const p = body.insertParagraph(x, "End"); p.styleBuiltIn = "Normal"; });
      const tabla = (filas) => { try { const p = body.insertParagraph("", "End"); p.insertTable(filas.length, filas[0].length, "After", filas); } catch (x) { filas.forEach(f => P(f.join(" · "))); } };
      const t = body.insertParagraph(d.titulo, "End"); t.styleBuiltIn = "Title";
      P(`${n.producto} · ${n.nombre} · Enfoque ${e.nombre.toLowerCase()}`);
      H1("Planteamiento del problema"); P(d.problema);
      H2("Pregunta de investigación"); P(d.pregunta);
      H1("Objetivos"); H2("Objetivo general"); P(d.objetivo_general);
      H2("Objetivos específicos"); d.objetivos_especificos.forEach((o, k) => P(`${k + 1}. ${o}`));
      H1("Justificación"); P(d.justificacion);
      if (d.hipotesis) { H1(e.id === "teorico" ? "Tesis y supuestos de partida" : e.id === "cualitativo" ? "Supuestos y preguntas orientadoras" : "Hipótesis"); P(d.hipotesis); }
      H1("Marco referencial"); H2("Antecedentes"); P(citar(m.antecedentes)); H2("Marco teórico"); P(citar(m.marco_teorico));
      if ((m.marco_conceptual || []).length) { H2("Marco conceptual"); m.marco_conceptual.forEach(x => P(`${x.concepto}: ${x.definicion}`)); }
      H1(n.id === "doctorado" || n.id === "posdoctorado" ? "Diseño metodológico" : "Metodología");
      (met.apartados || []).forEach(a => { H2(a.titulo); P(a.texto); });
      H1("Resultados esperados"); (plan.resultados_esperados || []).forEach(r => P("• " + r));
      H1("Cronograma"); tabla([["Actividad", "Mes de inicio", "Mes de fin"]].concat((plan.cronograma || []).map(x => [x.actividad, String(x.inicio_mes), String(x.fin_mes)])));
      H1("Presupuesto"); const total = (plan.presupuesto || []).reduce((a, x) => a + (x.valor_cop || 0), 0);
      tabla([["Rubro", "Descripción", "Valor (COP)"]].concat((plan.presupuesto || []).map(x => [x.rubro, x.descripcion, "$" + (x.valor_cop || 0).toLocaleString("es-CO")])).concat([["Total", "", "$" + total.toLocaleString("es-CO")]]));
      H1("Referencias");
      const cursivas = [];
      if (refs.length) refs.forEach(r => { const p = body.insertParagraph(r.texto, "End"); p.styleBuiltIn = "Normal"; try { p.leftIndent = 36; p.firstLineIndent = -36; } catch (x) { /* opcional */ } if (r.cursiva) cursivas.push([p, r.cursiva]); });
      // APA 7: revista y volumen (o título del libro) en cursiva.
      const hall = cursivas.map(([p, t]) => { const s = p.search(t.slice(0, 250), { matchCase: true }); s.load("items"); return s; });
      if (hall.length) { await ctx.sync(); hall.forEach(s => { if (s.items.length) s.items[0].font.italic = true; }); }
      else P("[Completar con fuentes: di «busca literatura sobre…» y «cita el uno».]");
      await ctx.sync();
    });
    registrar("Proyecto creado desde cero (Pro)", d.titulo, "modelo");
    if (!esPro()) Config.set({ pruebaProUsada: 1 });
    // Fase 6 · Verificar y Fase 7 · Declarar
    pinta(5, "Verificando coherencia y referencias…");
    try { await Inv.coherencia(); } catch (x) { /* el documento ya está escrito */ }
    try { await Inv.declaracion(); } catch (x) { /* opcional */ }
    let marcadas = 0;
    if (fidelidad && fidelidad.alertas.length) { try { marcadas = await comentarFidelidad(fidelidad.alertas, citar); } catch (x) { /* opcional */ } }
    const q = proyecto(); q.hechos = Object.assign({}, q.hechos, { tema: true }); guardar(q);
    const { el: E } = H();
    const c = E("div", "inv-cuerpo asesor pro"); progresoFases(c, 7);
    c.appendChild(E("p", "guia-resumen", `Tu proyecto «${d.titulo}» está en el documento: planteamiento, objetivos, ${refs.length} fuentes reales citadas en APA 7, metodología, cronograma y presupuesto. También revisé la coherencia y agregué la declaración de uso de IA.`));
    if (fidelidad) {
      const sinRes = fidelidad.sinResumen ? `${fidelidad.sinResumen === 1 ? "1 cita no se pudo comparar" : fidelidad.sinResumen + " citas no se pudieron comparar"} porque su fuente no tiene resumen en OpenAlex: léelas tú.` : "";
      const caja = E("div", "guia-caja" + (fidelidad.alertas.length ? " error" : ""));
      caja.append(E("b", "", "Fidelidad de las citas"), E("span", "", fidelidad.alertas.length
        ? `Comparé ${fidelidad.revisadas} citas con el resumen de su fuente: ${fidelidad.alertas.length === 1 ? "1 podría atribuirle" : fidelidad.alertas.length + " podrían atribuirle"} a la fuente algo que no dice${marcadas ? (marcadas === 1 ? " (dejé un comentario en el documento)" : " (dejé un comentario en cada una)") : ""}. ${sinRes}`
        : fidelidad.revisadas
          ? `Comparé ${fidelidad.revisadas} ${fidelidad.revisadas === 1 ? "cita" : "citas"} con el resumen de su fuente y ninguna parece exagerada. ${sinRes}`
          : `No pude comparar ninguna cita con su fuente. ${sinRes || "Lee tú las fuentes antes de entregar."}`));
      c.appendChild(caja);
    }
    const pasos = E("ol", "guia-puntos");
    ["Lee todo y reescribe con tu voz lo que no te represente.", "Completa los [datos por confirmar] con información real de tu contexto.", "Lee las fuentes citadas antes de entregar.", "Pide una «sesión de asesoría» para el siguiente paso."].forEach(x => pasos.appendChild(E("li", "", x)));
    c.appendChild(pasos);
    const acc = E("div", "inv-acciones");
    const b1 = E("button", "boton primario", "Sesión de asesoría"); b1.onclick = () => H().ejecutar(sesion);
    const b2 = E("button", "boton secundario", "Mi proyecto"); b2.onclick = () => miProyecto();
    const b3 = E("button", "boton secundario", "Datos por confirmar"); b3.onclick = () => H().ejecutar(() => Biblio.porConfirmar());
    acc.append(b1, b3, b2); c.appendChild(acc);
    tarjeta("¡Proyecto creado!", c);
    ui.hablar("Listo. Tu proyecto está en el documento. Léelo, ajústalo con tu voz y completa los datos por confirmar.");
    borrador = null; coautorParaCrear = 0;
  }

  /* ---------- Fidelidad de las citas del proyecto Pro ---------- */
  /** Oraciones con claves [F#] comparadas con el resumen de OpenAlex de cada obra. */
  async function revisarFidelidad(textos, obras, titulo) {
    const { pedirHerramienta } = H();
    const oraciones = textos.flatMap(t => String(t || "").split(/\n+/)).flatMap(p => p.replace(/\b(et al|pp?|cap|ed|eds|vol|núm|n\.º)\./gi, "$1§").replace(/([.!?»])\s+(?=[A-ZÁÉÍÓÚÑ¿¡«])/g, "$1\u0001").split("\u0001").map(x => x.replace(/§/g, "."))).map(x => x.trim()).filter(x => /\[F\d+/.test(x));
    const pares = [];
    let sinResumen = 0;
    oraciones.forEach(o => {
      const ks = Array.from(new Set((o.match(/F(\d+)/g) || []).map(x => +x.slice(1) - 1))).filter(k => obras[k]);
      const res = ks.map(k => obras[k].abstract_inverted_index ? `«${(obras[k].display_name || "").slice(0, 90)}»: ${Inv._resumenDe(obras[k].abstract_inverted_index).slice(0, 900)}` : "").filter(Boolean);
      if (!ks.length) return;
      if (!res.length) { sinResumen++; return; }
      pares.push({ frase: o, resumen: res.join("\n") });
    });
    if (!pares.length) return { revisadas: 0, alertas: [], sinResumen };
    const lote = pares.slice(0, 20);
    const r = await pedirHerramienta("cita_fuente", "¿La fuente respalda lo que el texto le atribuye?",
      { type: "object", properties: { veredictos: { type: "array", items: { type: "object", properties: {
        n: { type: "integer" }, veredicto: { type: "string", enum: ["respaldada", "parcial", "exagerada", "no_se_puede_saber", "contradice"] }, explicacion: { type: "string" }
      }, required: ["n", "veredicto", "explicacion"] } } }, required: ["veredictos"] },
      `Proyecto: ${titulo}. Para cada afirmación, decide si el resumen de la fuente citada respalda lo que el texto le atribuye. Sé prudente: si el resumen no basta, responde «no_se_puede_saber». Marca «exagerada» si el texto atribuye a la fuente más de lo que dice, y «contradice» si dice lo contrario.

${lote.map((x, k) => `${k + 1}. AFIRMACIÓN: ${x.frase}\n   RESUMEN DE LA FUENTE: ${x.resumen}`).join("\n\n")}`);
    const alertas = (r.veredictos || []).filter(v => ["exagerada", "contradice", "parcial"].includes(v.veredicto) && lote[v.n - 1]).map(v => Object.assign({}, lote[v.n - 1], v));
    return { revisadas: lote.length, alertas, sinResumen: sinResumen + Math.max(0, pares.length - lote.length) };
  }
  async function comentarFidelidad(alertas, citar) {
    const ps = await Doc.leerParrafos();
    const ETQ = { parcial: "respaldo parcial", exagerada: "posible exageración", contradice: "la fuente parece decir lo contrario" };
    const coms = alertas.map(a => {
      const frase = citar(a.frase);
      const ini = frase.slice(0, 60);
      const p = ps.find(x => x.texto.includes(ini));
      if (!p) return null;
      return { parrafo: p.i, fragmento: frase.length <= 255 && p.texto.includes(frase) ? frase : "", comentario: `Romus · Fidelidad de la cita (${ETQ[a.veredicto] || a.veredicto}): ${a.explicacion} Lee la fuente y ajusta la frase si hace falta.` };
    }).filter(Boolean);
    if (coms.length) await Doc.comentar(coms);
    return coms.length;
  }

  /* ---------- «Tu tesis hoy»: avance de un vistazo en la pestaña Investigar (sin IA) ---------- */
  let pintando = false;
  async function pintarResumen(cont) {
    if (!cont || pintando) return;
    pintando = true;
    try {
      let a = null; try { a = await avance(); } catch (e) { /* sin documento */ }
      cont.innerHTML = "";
      if (!a || a.totalPal < 30) { cont.classList.add("oculto"); return; }
      const r = ruta();
      const k = Math.max(0, r.findIndex(x => x.id === a.actual.id));
      const x = r[k] || a.actual;
      const el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
      const cab = el("div", "hoy-cab");
      // Con el trabajo casi completo, una sola señal: qué reforzar, no «Etapa 3 de 8».
      const casi = a.porc >= 80 && !a.filas.every(f => f.hecha);
      const fa = a.filas.find(f => f.id === a.actual.id) || {};
      if (casi) cab.append(el("span", "", "Te falta reforzar: "), el("b", "", x.nombre), el("span", "hoy-porc", `${a.porc} %`));
      else cab.append(el("span", "", `Etapa ${k + 1} de ${r.length} · `), el("b", "", x.nombre), el("span", "hoy-porc", `${a.porc} %`));
      const barra = el("div", "hoy-barra"); barra.setAttribute("role", "group"); barra.setAttribute("aria-label", `Avance ${a.porc} %, etapa ${k + 1} de ${r.length}`);
      a.filas.forEach((f, i) => { const s = el("button", "hoy-tramo" + (f.hecha ? " hecha" : i === k ? " actual" : "")); s.title = (r[i] || f).nombre; s.setAttribute("aria-label", `${(r[i] || f).nombre}${f.hecha ? ", terminada" : i === k ? ", etapa actual" : ""}`); s.onclick = () => H().ejecutar(() => etapa(f.id)); barra.appendChild(s); });
      const detalle = casi ? [fa.palabras < fa.umbral ? `${fa.palabras} de ${fa.umbral} palabras` : "", (fa.faltan || []).slice(0, 2).join("; ")].filter(Boolean).join(" · ") : "";
      const sig = el("p", "hoy-sig", casi ? `Casi terminas. ${detalle ? "En esta parte: " + detalle + "." : x.consejo}` : x.consejo);
      const acc = el("div", "hoy-acciones");
      const bE = el("button", "enlace-sutil", "Qué sigue"); bE.onclick = () => H().ejecutar(() => etapa(x.id));
      acc.appendChild(bE);
      if (window.Comite) { const bC = el("button", "enlace-sutil", "Reunir al comité"); bC.onclick = () => H().ejecutar(() => Comite.iniciar()); acc.appendChild(bC); }
      const bS = el("button", "enlace-sutil", "Sesión de asesoría"); bS.onclick = () => H().ejecutar(sesion); acc.appendChild(bS);
      cont.append(cab, barra, sig, acc);
      cont.classList.remove("oculto");
    } finally { pintando = false; }
  }

  /* ---------- Comandos de voz ---------- */
  function comando(n, original) {
    const tarea = (fn) => async () => { H().ui.ocupar(true, "Asesor…"); try { await fn(); } catch (e) { H().ui.mostrarError(e); } finally { H().ui.ocupar(false); } };
    if (/^((abre|muestra|ver|como va) )?(mi proyecto|el proyecto|mi avance|mi cronograma|cronograma|como voy|en que etapa voy)$/.test(n)) return tarea(miProyecto);
    if (/^((haz|hagamos|quiero|dame|inicia)( una)? )?(sesion de asesoria|asesoria|revisa mi avance|revision de avance)$/.test(n)) return tarea(sesion);
    if (/^(bitacora|mis sesiones|historial de asesorias)$/.test(n)) return () => bitacora();
    if (/^((las |mis )?etapas( de (la|mi) (tesis|investigacion|proyecto))?|ruta de (la|mi) tesis|(muestra|ver) (las )?etapas)$/.test(n)) return tarea(rutaTesis);
    const me = n.match(/^(etapa|ve a la etapa|ir a la etapa) (de )?(tema|idea|planteamiento|fundamentacion|marco teorico|metodologia|diseno|campo|trabajo de campo|resultados|analisis|discusion|conclusiones|sustentacion)$/);
    if (me) return tarea(() => etapa({ idea: "tema", "marco teorico": "fundamentacion", diseno: "metodologia", "trabajo de campo": "campo", analisis: "resultados", conclusiones: "discusion" }[me[3]] || me[3]));
    const m = String(original || n).match(/^\s*(?:crea|crear|creame|haz|hazme|arma|armame|construye|genera)\s+(?:mi |un |el )?proyecto(?: completo)?(?: de investigaci[oó]n)?(?: desde cero)?(?:\s+(?:sobre|de|acerca de|para)\s+(.+))?$/i);
    if (m && /proyecto/.test(n)) return () => nuevoProyecto((m[1] || "").replace(/[.?!]+$/, ""));
    return null;
  }

  /** true mientras se redacta un proyecto que el estudiante pidió en Coautor estando en Tutor. */
  function creandoComoCoautor() { return coautorParaCrear > 0 && Date.now() - coautorParaCrear < 3 * 3600 * 1000; }

  return { creandoComoCoautor, proyecto, guardarProyecto: guardar, pintarResumen, miProyecto, sesion, bitacora, nuevoProyecto, comando, esPro, codigoValido, avance, ETAPAS, ruta, rutaTesis, etapa };
})();
