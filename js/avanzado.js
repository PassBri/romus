/* Romus · Herramientas por nivel (método Kuetz, fase 3).
   Lo que la rúbrica exige en los niveles altos y que antes no tenía herramienta:
   - Trazabilidad de variables o categorías (maestría y doctorado).
   - Mapa de la brecha con OpenAlex (maestría, doctorado y posdoctorado).
   - Argumento de la tesis por capítulo (doctorado y posdoctorado).
   - Plan de publicación con revistas reales (maestría, doctorado y posdoctorado).
   - Marco lógico (especialización y posdoctorado).
   - Plan de gestión de datos y kit de convocatoria (doctorado y posdoctorado).
   Sigue la política del asesor (Inv.politica): en modo Tutor diagnostica y pregunta; en Coautor propone texto. */
window.Avanzado = (function () {
  const H = () => Inv._h;
  const tutor = () => Inv.modoTutor ? Inv.modoTutor() : true;
  const OA = "https://api.openalex.org";

  /* ---------- Utilidades ---------- */
  function campoTema(c, etiquetaTxt, placeholder, alEnviar, valor) {
    const { el } = H();
    const l = el("label", "campo-pro"); l.appendChild(el("span", "", etiquetaTxt));
    const inp = el("input"); inp.type = "text"; inp.placeholder = placeholder; inp.value = valor || ""; inp.className = "ajuste";
    inp.setAttribute("aria-label", etiquetaTxt);
    l.appendChild(inp); c.appendChild(l);
    const b = el("button", "boton primario", "Buscar");
    const ir = () => { const v = inp.value.trim(); if (!v) { inp.focus(); return; } alEnviar(v); };
    b.onclick = ir; inp.onkeydown = (e) => { if (e.key === "Enter") ir(); };
    c.appendChild(b);
    setTimeout(() => inp.focus(), 50);
    return inp;
  }
  /** Tema probable del proyecto: el título del documento o su primer párrafo. */
  async function temaDelDocumento() {
    try {
      const ps = await Doc.leerParrafos();
      const t = ps.find(p => /^(t[ií]tulo|title)$/i.test(p.estilo) && p.texto.trim()) || ps.find(p => p.texto.trim().length > 15);
      return t ? t.texto.trim().slice(0, 140) : "";
    } catch (e) { return ""; }
  }
  async function oa(ruta) {
    const r = await Fuentes.pedir(OA + ruta);
    if (!r.ok) throw new Error("No pude consultar OpenAlex (" + r.status + "). Revisa tu conexión.");
    return r.json();
  }
  /** Inserta una tabla con título al final del documento (con texto plano si la tabla no se puede). */
  async function insertarTabla(titulo, filas, nota) {
    await Word.run(async (ctx) => {
      const body = ctx.document.body;
      const h = body.insertParagraph(titulo, "End"); h.styleBuiltIn = "Heading2";
      try { const p = body.insertParagraph("", "End"); p.insertTable(filas.length, filas[0].length, "After", filas); }
      catch (e) { filas.forEach(f => body.insertParagraph(f.join(" · "), "End")); }
      if (nota) { const n = body.insertParagraph(nota, "End"); n.styleBuiltIn = "Normal"; n.font.italic = true; }
      await ctx.sync();
    });
  }
  function filaBarra(el, nombre, valor, max, texto) {
    const f = el("div", "av-fila");
    f.appendChild(el("span", "", nombre));
    const b = el("i", "av-barra"); const r = el("i"); r.style.width = Math.max(2, Math.round(valor / (max || 1) * 100)) + "%"; b.appendChild(r);
    f.appendChild(b); f.appendChild(el("b", "", texto != null ? texto : String(valor)));
    return f;
  }

  /* =====================================================================
     1. Trazabilidad: objetivo → variable/categoría → indicador → instrumento → análisis → resultado
     ===================================================================== */
  async function trazabilidad() {
    const { documentoNumerado, pedirHerramienta, tarjeta, el, etiqueta, verificar, irA, registrar, PRIORIDAD } = H();
    const doc = await documentoNumerado(PRIORIDAD.planteamiento.concat(PRIORIDAD.metodo, PRIORIDAD.cierre));
    if (doc.parrafos.filter(p => p.texto.trim()).length < 5) throw new Error("Escribe primero tus objetivos y la metodología: la trazabilidad sigue cada objetivo a lo largo del documento.");
    const cuali = /cualitativo|teorico/.test(Inv.enfoque().id);
    const eslabones = cuali
      ? [["categoria", "Categoría"], ["subcategorias", "Subcategorías"], ["tecnica", "Técnica o fuente"], ["analisis", "Análisis"], ["hallazgo", "Dónde se responde"]]
      : [["variable", "Variable"], ["indicadores", "Dimensiones e indicadores"], ["instrumento", "Instrumento o ítems"], ["analisis", "Análisis"], ["hallazgo", "Dónde se responde"]];
    const propsEslabon = {};
    eslabones.forEach(([id, nombre]) => {
      propsEslabon[id] = { type: "object", properties: {
        texto: { type: "string", description: `${nombre} tal como aparece en el documento (breve). Vacío si no aparece.` },
        evidencia: { type: "string", description: "Fragmento LITERAL del documento (máx. 20 palabras) o vacío" } }, required: ["texto"] };
    });
    const d = await pedirHerramienta("trazabilidad", "Sigue cada objetivo específico a lo largo del documento y marca dónde se rompe la cadena.",
      { type: "object", properties: {
        objetivos: { type: "array", items: { type: "object", properties: Object.assign({
          objetivo: { type: "string", description: "Objetivo específico copiado del documento" },
          ruptura: { type: "string", description: "El primer eslabón que falta o no encaja, y por qué (una frase). Vacío si la cadena está completa." },
          pregunta: { type: "string", description: "Una pregunta para que el estudiante repare la ruptura" }
        }, propsEslabon), required: ["objetivo"].concat(eslabones.map(e => e[0])) } }
      }, required: ["objetivos"] },
      `Construye la matriz de trazabilidad del proyecto (${cuali ? "por categorías" : "por variables"}). Para cada objetivo específico sigue la cadena: ${eslabones.map(e => e[1]).join(" → ")}. Usa solo lo que está escrito; si un eslabón no aparece, déjalo vacío. No inventes indicadores ni ítems.

DOCUMENTO:
${doc.texto}`);
    const objs = (d.objetivos || []).filter(o => o.objetivo);
    registrar("Matriz de trazabilidad", objs.length + " objetivos", "modelo");
    const c = el("div", "inv-cuerpo");
    c.appendChild(etiqueta("modelo", "evidencia comprobada en tu documento"));
    let completas = 0;
    objs.forEach((o, k) => {
      const caja = el("div", "prioridad");
      caja.appendChild(el("b", "", `Objetivo ${k + 1}. ${o.objetivo}`));
      const ul = el("ul", "traza");
      let roto = false;
      eslabones.forEach(([id, nombre]) => {
        const x = o[id] || {};
        const i = x.evidencia ? verificar(x.evidencia, doc.parrafos) : -1;
        const ok = !!String(x.texto || "").trim();
        if (!ok) roto = true;
        const li = el("li", ok ? "si" : "no");
        li.appendChild(el("span", "", (ok ? "✓ " : "✗ ") + nombre + ": " + (ok ? x.texto : "no lo encuentro")));
        if (i >= 0) { const b = el("button", "enlace-sutil", "Ver"); b.onclick = () => irA(i); li.appendChild(b); }
        ul.appendChild(li);
      });
      caja.appendChild(ul);
      if (!roto && !o.ruptura) completas++;
      if (o.ruptura) caja.appendChild(el("small", "av-nota", "Dónde se rompe: " + o.ruptura));
      if (o.pregunta) caja.appendChild(el("small", "av-nota", "Piénsalo: " + o.pregunta));
      c.appendChild(caja);
    });
    c.insertBefore(el("p", "guia-resumen", objs.length ? `${completas} de ${objs.length} objetivos tienen la cadena completa, del objetivo al resultado.` : "No encontré objetivos específicos en tu documento."), c.children[1] || null);
    if (objs.length) {
      const acc = el("div", "inv-acciones");
      const b = el("button", "boton secundario", "Insertar la matriz en Word");
      b.onclick = () => H().ejecutar(async () => {
        const filas = [["Objetivo"].concat(eslabones.map(e => e[1]))].concat(objs.map(o => [o.objetivo].concat(eslabones.map(([id]) => ((o[id] || {}).texto || "[por definir]")))));
        await insertarTabla(cuali ? "Matriz de categorías y trazabilidad" : "Matriz de operacionalización y trazabilidad", filas, "Nota. Las celdas [por definir] marcan dónde se rompe la cadena entre el objetivo y el resultado.");
        H().ui.confirmar("Agregué la matriz de trazabilidad al final del documento.");
      });
      acc.appendChild(b); c.appendChild(acc);
    }
    tarjeta("Trazabilidad de " + (cuali ? "categorías" : "variables"), c);
    H().ui.hablar(objs.length ? `${completas} de ${objs.length} objetivos tienen la cadena completa.` : "No encontré objetivos específicos.");
  }

  /* =====================================================================
     2. Mapa de la brecha con OpenAlex: tendencia, subtemas, obras clave y vacíos candidatos
     ===================================================================== */
  async function brecha(tema) {
    const { tarjeta, el } = H();
    if (!tema) {
      const c = el("div", "inv-cuerpo");
      c.appendChild(el("p", "guia-resumen", "Busco en OpenAlex cómo ha crecido tu tema, de qué subtemas se habla más, las obras más citadas y las más recientes. Con eso te propongo vacíos candidatos, cada uno apoyado en obras reales."));
      campoTema(c, "Tema de tu investigación (mejor en inglés para más resultados)", "Ej.: cooperative games school coexistence", (v) => H().ejecutar(() => brecha(v)), await temaDelDocumento());
      tarjeta("Mapa de la brecha", c);
      return;
    }
    const { pedirHerramienta, etiqueta, apa, registrar } = H();
    const ui = H().ui;
    ui.ocupar(true, "Consultando OpenAlex…");
    const q = encodeURIComponent(tema);
    const anio = new Date().getFullYear();
    const [porAnio, porTema, citadas, recientes] = await Promise.all([
      oa(`/works?search=${q}&filter=from_publication_date:${anio - 15}-01-01&group_by=publication_year`),
      oa(`/works?search=${q}&group_by=primary_topic.id`),
      oa(`/works?search=${q}&sort=cited_by_count:desc&per-page=6&select=id,doi,display_name,publication_year,authorships,primary_location,biblio,cited_by_count,abstract_inverted_index,type`),
      oa(`/works?search=${q}&filter=from_publication_date:${anio - 3}-01-01&sort=cited_by_count:desc&per-page=6&select=id,doi,display_name,publication_year,authorships,primary_location,biblio,cited_by_count,abstract_inverted_index,type`)
    ]);
    const serie = (porAnio.group_by || []).map(g => ({ anio: +g.key, n: g.count })).filter(x => x.anio >= anio - 15 && x.anio <= anio).sort((a, b) => a.anio - b.anio);
    const temas = (porTema.group_by || []).slice(0, 8).map(g => ({ nombre: g.key_display_name, n: g.count }));
    const obras = (citadas.results || []).concat((recientes.results || []).filter(w => !(citadas.results || []).some(x => x.id === w.id))).filter(w => w.display_name && (w.authorships || []).length);
    if (!obras.length) throw new Error("OpenAlex no encontró obras con ese tema. Prueba con otras palabras, idealmente en inglés.");
    const lista = obras.map((w, k) => `[${k + 1}] ${w.display_name} (${w.publication_year}; ${w.cited_by_count} citas). Resumen: ${Inv._resumenDe(w.abstract_inverted_index).slice(0, 600) || "sin resumen"}`).join("\n");
    ui.ocupar(true, "Buscando vacíos…");
    const d = await pedirHerramienta("mapa_brecha", "Vacíos de conocimiento candidatos, apoyados solo en las obras listadas.",
      { type: "object", properties: {
        lectura: { type: "string", description: "Qué muestra el campo en 2 o 3 frases: tendencia, subtemas dominantes y qué se estudia poco" },
        vacios: { type: "array", items: { type: "object", properties: {
          vacio: { type: "string", description: "El vacío en una frase" },
          evidencia: { type: "string", description: "Por qué parece un vacío según las obras (una o dos frases)" },
          obras: { type: "array", items: { type: "integer" }, description: "Números [n] de las obras que lo sustentan" },
          pregunta: { type: "string", description: "Pregunta de investigación que lo atendería, ajustada al nivel" } }, required: ["vacio", "evidencia", "obras"] }, description: "Exactamente 3" }
      }, required: ["lectura", "vacios"] },
      `Tema: ${tema}. Nivel: ${Inv.nivel().nombre}.
Producción por año (OpenAlex): ${serie.map(x => x.anio + ": " + x.n).join(", ")}.
Subtemas más frecuentes: ${temas.map(t => `${t.nombre} (${t.n})`).join("; ")}.
Obras (las más citadas y las más citadas de los últimos 3 años):
${lista}

Propón 3 vacíos de conocimiento candidatos. Cada uno debe apoyarse SOLO en estas obras, citadas por su número. Son hipótesis para que el estudiante las verifique leyendo, no hechos.`);
    registrar("Mapa de la brecha", tema, "fuente");
    const c = el("div", "inv-cuerpo");
    c.appendChild(etiqueta("fuente", "conteos reales; los vacíos son inferencia de la IA"));
    c.appendChild(el("p", "guia-resumen", d.lectura));
    if (serie.length) {
      c.appendChild(el("div", "inv-sub", "Publicaciones por año"));
      const max = Math.max(...serie.map(x => x.n));
      serie.slice(-10).forEach(x => c.appendChild(filaBarra(el, String(x.anio), x.n, max, x.n.toLocaleString("es-CO"))));
    }
    if (temas.length) {
      c.appendChild(el("div", "inv-sub", "Subtemas más estudiados"));
      const max = temas[0].n;
      temas.slice(0, 6).forEach(t => c.appendChild(filaBarra(el, t.nombre, t.n, max, t.n.toLocaleString("es-CO"))));
    }
    c.appendChild(el("div", "inv-sub", "Vacíos candidatos (verifícalos leyendo las obras)"));
    (d.vacios || []).forEach((v, k) => {
      const caja = el("div", "prioridad");
      caja.appendChild(el("b", "", `${k + 1}. ${v.vacio}`));
      caja.appendChild(el("span", "", v.evidencia));
      const nums = (v.obras || []).filter(n => n >= 1 && n <= obras.length);
      if (nums.length) caja.appendChild(el("small", "av-nota", "Apoyado en: " + nums.map(n => { const r = apa(obras[n - 1]); return r.cita || obras[n - 1].display_name; }).join("; ")));
      else caja.appendChild(el("small", "av-nota", "Sin obras que lo respalden en la búsqueda: tómalo con cautela."));
      if (v.pregunta) caja.appendChild(el("small", "av-nota", "Pregunta posible: " + v.pregunta));
      c.appendChild(caja);
    });
    c.appendChild(el("div", "inv-sub", "Obras clave"));
    const ol = el("ol", "guia-puntos");
    obras.forEach(w => { const r = apa(w); ol.appendChild(el("li", "", (r.texto || w.display_name) + ` · ${w.cited_by_count} citas`)); });
    c.appendChild(ol);
    if (!tutor()) {
      const acc = el("div", "inv-acciones");
      const b = el("button", "boton secundario", "Insertar la tabla de vacíos");
      b.onclick = () => H().ejecutar(async () => {
        const filas = [["Vacío candidato", "Evidencia", "Obras"]].concat((d.vacios || []).map(v => [v.vacio, v.evidencia, (v.obras || []).filter(n => n >= 1 && n <= obras.length).map(n => { const r = apa(obras[n - 1]); return r.cita || obras[n - 1].display_name; }).join("; ")]));
        await insertarTabla("Vacíos de conocimiento candidatos", filas, "Nota. Elaborado con datos de OpenAlex; los vacíos deben verificarse con la lectura completa de las obras.");
        H().ui.confirmar("Agregué la tabla de vacíos al final del documento.");
      });
      acc.appendChild(b); c.appendChild(acc);
    } else c.appendChild(el("p", "inv-nota", "Modo Tutor: lee al menos dos obras de cada vacío antes de escribir tu justificación. Las referencias están arriba."));
    tarjeta("Mapa de la brecha", c);
    ui.hablar("Este es el mapa de tu campo. Te propongo tres vacíos candidatos; verifícalos leyendo las obras que los sustentan.");
  }

  /* =====================================================================
     3. Argumento de la tesis por capítulo
     ===================================================================== */
  async function argumento() {
    const { documentoNumerado, pedirHerramienta, tarjeta, el, etiqueta, verificar, irA, registrar } = H();
    const doc = await documentoNumerado([/./]);
    const capitulos = doc.parrafos.filter(p => /heading 1|t[ií]tulo 1/i.test(p.estilo) && p.texto.trim());
    if (capitulos.length < 3) throw new Error("Necesito al menos tres capítulos con estilo «Título 1» para seguir el argumento de la tesis.");
    const d = await pedirHerramienta("argumento_tesis", "Reconstruye la tesis central y lo que cada capítulo aporta a ella.",
      { type: "object", properties: {
        tesis: { type: "string", description: "La tesis o afirmación central del trabajo, en una frase. Si no está explícita, dilo." },
        tesis_evidencia: { type: "string", description: "Fragmento LITERAL donde se enuncia (máx. 25 palabras) o vacío" },
        aporte: { type: "string", description: "El aporte original que el trabajo declara, en una frase, o «no declarado»" },
        capitulos: { type: "array", items: { type: "object", properties: {
          capitulo: { type: "string", description: "Título del capítulo, tal cual" },
          afirmacion: { type: "string", description: "Qué afirma o demuestra el capítulo, en una frase" },
          aporte_a_la_tesis: { type: "string", description: "Cómo sostiene la tesis central" },
          debilidad: { type: "string", description: "El punto más débil del argumento en ese capítulo, o vacío" },
          evidencia: { type: "string", description: "Fragmento LITERAL del capítulo (máx. 20 palabras)" } }, required: ["capitulo", "afirmacion", "aporte_a_la_tesis"] } },
        hilo: { type: "string", description: "¿Los capítulos forman un solo argumento? Dónde se corta el hilo, en 2 frases" }
      }, required: ["tesis", "aporte", "capitulos", "hilo"] },
      `Lee la tesis como un jurado doctoral. Reconstruye su argumento: la tesis central, el aporte original y qué aporta cada capítulo («Título 1»). Señala dónde el hilo se corta.

DOCUMENTO:
${doc.texto}`);
    registrar("Argumento de la tesis por capítulo", (d.capitulos || []).length + " capítulos", "modelo");
    const c = el("div", "inv-cuerpo");
    c.appendChild(etiqueta("modelo", "evidencia comprobada en tu documento"));
    const t = el("div", "guia-caja ejemplo"); t.append(el("b", "", "Tesis central"), el("span", "", d.tesis));
    const it = d.tesis_evidencia ? verificar(d.tesis_evidencia, doc.parrafos) : -1;
    if (it >= 0) { const b = el("button", "enlace-sutil", "Ver en el documento"); b.onclick = () => irA(it); t.appendChild(b); }
    c.appendChild(t);
    c.appendChild(el("p", "inv-nota", "Aporte original: " + d.aporte));
    c.appendChild(el("p", "guia-resumen", d.hilo));
    const pendientes = [];
    (d.capitulos || []).forEach(x => {
      const caja = el("div", "prioridad");
      caja.appendChild(el("b", "", x.capitulo));
      caja.appendChild(el("span", "", x.afirmacion));
      caja.appendChild(el("small", "av-nota", "Sostiene la tesis porque: " + x.aporte_a_la_tesis));
      if (x.debilidad) caja.appendChild(el("small", "av-nota", "Punto débil: " + x.debilidad));
      const i = x.evidencia ? verificar(x.evidencia, doc.parrafos) : -1;
      const cap = capitulos.find(p => H().norm(p.texto) === H().norm(x.capitulo));
      const destino = cap ? cap.i : i;
      if (destino >= 0) { const b = el("button", "enlace-sutil", "Ver capítulo"); b.onclick = () => irA(destino); caja.appendChild(b); }
      if (x.debilidad && destino >= 0) pendientes.push({ parrafo: destino, comentario: "Romus · Argumento: " + x.debilidad });
      c.appendChild(caja);
    });
    if (pendientes.length) {
      const acc = el("div", "inv-acciones");
      const b = el("button", "boton secundario", "Comentar los puntos débiles en Word");
      b.onclick = () => H().ejecutar(async () => { const r = await Doc.comentar(pendientes); H().ui.confirmar(`Dejé ${r.hechos || pendientes.length} comentarios en los capítulos.`); });
      acc.appendChild(b); c.appendChild(acc);
    }
    tarjeta("Argumento de la tesis", c);
    H().ui.hablar("Reconstruí el argumento de tu tesis capítulo por capítulo. " + (d.hilo || ""));
  }

  /* =====================================================================
     4. Plan de publicación: revistas reales donde se publica el tema
     ===================================================================== */
  async function publicacion(tema) {
    const { tarjeta, el, etiqueta, registrar } = H();
    if (!tema) {
      const c = el("div", "inv-cuerpo");
      c.appendChild(el("p", "guia-resumen", "Busco en OpenAlex las revistas que más han publicado sobre tu tema en los últimos 5 años, con su acceso abierto y su impacto, y te propongo qué artículos pueden salir de tu tesis."));
      campoTema(c, "Tema de tu investigación (mejor en inglés)", "Ej.: cooperative games school coexistence", (v) => H().ejecutar(() => publicacion(v)), await temaDelDocumento());
      tarjeta("Plan de publicación", c);
      return;
    }
    const ui = H().ui;
    ui.ocupar(true, "Buscando revistas en OpenAlex…");
    const anio = new Date().getFullYear();
    const g = await oa(`/works?search=${encodeURIComponent(tema)}&filter=from_publication_date:${anio - 5}-01-01,type:article&group_by=primary_location.source.id`);
    const top = (g.group_by || []).filter(x => x.key && x.key !== "unknown").slice(0, 10);
    if (!top.length) throw new Error("No encontré revistas para ese tema. Prueba con otras palabras, idealmente en inglés.");
    const ids = top.map(x => x.key.split("/").pop()).join("|");
    const fuentes = await oa(`/sources?filter=openalex_id:${ids}&per-page=10&select=id,display_name,is_oa,is_in_doaj,apc_usd,summary_stats,host_organization_name,issn_l,type`);
    const porId = {}; (fuentes.results || []).forEach(s => { porId[s.id.split("/").pop()] = s; });
    const revistas = top.map(x => { const s = porId[x.key.split("/").pop()] || {}; return { nombre: s.display_name || x.key_display_name, n: x.count, oa: !!s.is_oa, doaj: !!s.is_in_doaj, apc: s.apc_usd, h: (s.summary_stats || {}).h_index, editorial: s.host_organization_name || "", issn: s.issn_l || "", tipo: s.type || "" }; }).filter(r => r.tipo !== "repository");
    registrar("Plan de publicación", tema, "fuente");
    let propuesta = null;
    try {
      const ps = await Doc.leerParrafos();
      const caps = ps.filter(p => /heading 1|t[ií]tulo 1/i.test(p.estilo) && p.texto.trim()).map(p => p.texto.trim());
      if (caps.length >= 3) {
        ui.ocupar(true, "Proponiendo artículos…");
        propuesta = await H().pedirHerramienta("plan_publicacion", "Artículos que pueden salir de la tesis y revista sugerida para cada uno.",
          { type: "object", properties: { articulos: { type: "array", items: { type: "object", properties: {
            enfoque: { type: "string", description: "De qué trataría el artículo, en una frase" },
            capitulos: { type: "array", items: { type: "string" }, description: "Capítulos de la tesis que lo alimentan, tal cual" },
            tipo: { type: "string", description: "Artículo de investigación, de revisión, metodológico o de reflexión" },
            revista: { type: "integer", description: "Número de la revista sugerida en la lista" } }, required: ["enfoque", "capitulos", "tipo", "revista"] }, description: "2 o 3 artículos" } }, required: ["articulos"] },
          `Tema: ${tema}. Nivel: ${Inv.nivel().nombre}. Capítulos de la tesis: ${caps.join(" | ")}.
Revistas (OpenAlex, últimos 5 años):
${revistas.map((r, k) => `[${k + 1}] ${r.nombre} (${r.n} artículos del tema; ${r.oa ? "acceso abierto" : "suscripción"}${r.apc ? "; APC " + r.apc + " USD" : ""})`).join("\n")}
Propón 2 o 3 artículos que pueden salir de la tesis sin repetir contenido y elige para cada uno una revista de la lista por su número.`);
      }
    } catch (e) { propuesta = null; }
    const c = el("div", "inv-cuerpo");
    c.appendChild(etiqueta("fuente", "revistas y conteos reales"));
    c.appendChild(el("div", "inv-sub", "Revistas que más publican tu tema (últimos 5 años)"));
    const max = revistas[0] ? revistas[0].n : 1;
    revistas.forEach((r, k) => {
      const f = filaBarra(el, `${k + 1}. ${r.nombre}`, r.n, max, r.n + " art."); f.classList.add("larga");
      f.title = [r.editorial, r.issn ? "ISSN " + r.issn : "", r.oa ? "Acceso abierto" : "Suscripción", r.doaj ? "En DOAJ" : "", r.apc ? `APC ${r.apc} USD` : "", r.h ? "Índice h " + r.h : ""].filter(Boolean).join(" · ");
      c.appendChild(f);
      c.appendChild(el("small", "av-detalle", f.title));
    });
    const arts = propuesta && (propuesta.articulos || []).filter(a => a.revista >= 1 && a.revista <= revistas.length);
    if (arts && arts.length) {
      c.appendChild(el("div", "inv-sub", "Artículos que pueden salir de tu tesis"));
      arts.forEach((a, k) => {
        const caja = el("div", "prioridad");
        caja.appendChild(el("b", "", `${k + 1}. ${a.enfoque}`));
        caja.appendChild(el("span", "", `${a.tipo} · con: ${(a.capitulos || []).join(", ")}`));
        caja.appendChild(el("small", "av-nota", "Revista sugerida: " + revistas[a.revista - 1].nombre));
        c.appendChild(caja);
      });
    }
    c.appendChild(el("p", "inv-nota", "Antes de enviar, revisa en la web de cada revista su alcance, su indexación (Scopus, WoS, Publindex) y sus normas. El costo de publicación (APC) puede cambiar."));
    const acc = el("div", "inv-acciones");
    const b = el("button", "boton secundario", "Insertar el plan en Word");
    b.onclick = () => H().ejecutar(async () => {
      const filas = arts && arts.length
        ? [["Artículo", "Tipo", "Capítulos", "Revista", "Acceso"]].concat(arts.map(a => { const r = revistas[a.revista - 1]; return [a.enfoque, a.tipo, (a.capitulos || []).join(", "), r.nombre, r.oa ? "Abierto" : "Suscripción"]; }))
        : [["Revista", "Artículos del tema", "Acceso", "Editorial"]].concat(revistas.map(r => [r.nombre, String(r.n), r.oa ? "Abierto" : "Suscripción", r.editorial]));
      await insertarTabla("Plan de divulgación y publicación", filas, "Nota. Revistas identificadas con OpenAlex (últimos 5 años). Verifica alcance e indexación antes de enviar.");
      H().ui.confirmar("Agregué el plan de publicación al final del documento.");
    });
    acc.appendChild(b); c.appendChild(acc);
    tarjeta("Plan de publicación", c);
    ui.hablar(`Estas son las ${revistas.length} revistas que más publican tu tema.`);
  }

  /* =====================================================================
     5. Marco lógico (especialización y posdoctorado)
     ===================================================================== */
  async function marcoLogico() {
    const { documentoNumerado, pedirHerramienta, tarjeta, el, etiqueta, registrar, PRIORIDAD } = H();
    const doc = await documentoNumerado(PRIORIDAD.planteamiento.concat(PRIORIDAD.metodo));
    if (doc.parrafos.filter(p => p.texto.trim()).length < 4) throw new Error("Escribe primero el problema y los objetivos: el marco lógico se construye a partir de ellos.");
    const t = tutor();
    const celda = (desc) => ({ type: "string", description: t ? `Pregunta guía para que el estudiante escriba: ${desc}` : desc });
    const nivelFila = { type: "object", properties: {
      resumen: { type: "string", description: "Resumen narrativo tomado de los objetivos del documento" },
      indicadores: celda("indicador verificable (qué, cuánto, cuándo)"),
      medios: celda("medio de verificación"),
      supuestos: celda("supuesto o riesgo externo") }, required: ["resumen", "indicadores", "medios", "supuestos"] };
    const d = await pedirHerramienta("marco_logico", "Matriz de marco lógico a partir del problema y los objetivos.",
      { type: "object", properties: { fin: nivelFila, proposito: nivelFila, componentes: { type: "array", items: nivelFila, description: "Uno por objetivo específico" }, actividades: { type: "array", items: nivelFila, description: "Actividades principales (máximo 5)" } }, required: ["fin", "proposito", "componentes", "actividades"] },
      `Construye la matriz de marco lógico del proyecto: fin (objetivo de desarrollo al que contribuye), propósito (objetivo general), componentes (objetivos específicos o productos) y actividades. ${t ? "MODO TUTOR: en indicadores, medios y supuestos no escribas la respuesta; escribe la pregunta que el estudiante debe responder." : "Propón indicadores SMART; donde falte un dato real escribe [dato por confirmar]."}

DOCUMENTO:
${doc.texto}`);
    registrar("Marco lógico", t ? "con preguntas guía (Tutor)" : "propuesta (Coautor)", "modelo");
    const filasDatos = [["Fin", d.fin], ["Propósito", d.proposito]].concat((d.componentes || []).map((x, k) => [`Componente ${k + 1}`, x])).concat((d.actividades || []).map((x, k) => [`Actividad ${k + 1}`, x])).filter(([, x]) => x);
    const c = el("div", "inv-cuerpo");
    c.appendChild(etiqueta("modelo", t ? "preguntas guía · modo Tutor" : "propuesta · verifícala"));
    filasDatos.forEach(([n, x]) => {
      const caja = el("div", "prioridad");
      caja.appendChild(el("b", "", `${n}. ${x.resumen}`));
      caja.appendChild(el("small", "av-nota", "Indicador: " + x.indicadores));
      caja.appendChild(el("small", "av-nota", "Verificación: " + x.medios));
      caja.appendChild(el("small", "av-nota", "Supuestos: " + x.supuestos));
      c.appendChild(caja);
    });
    const acc = el("div", "inv-acciones");
    const b = el("button", "boton secundario", t ? "Insertar la matriz para completarla" : "Insertar la matriz en Word");
    b.onclick = () => H().ejecutar(async () => {
      const filas = [["Nivel", "Resumen narrativo", "Indicadores", "Medios de verificación", "Supuestos"]].concat(filasDatos.map(([n, x]) => [n, x.resumen].concat(t ? ["[por completar]", "[por completar]", "[por completar]"] : [x.indicadores, x.medios, x.supuestos])));
      await insertarTabla("Matriz de marco lógico", filas, t ? "Nota. Completa las celdas con las preguntas guía que te dio Romus." : "Nota. Propuesta inicial: ajusta los indicadores a tu línea base.");
      H().ui.confirmar("Agregué la matriz de marco lógico al final del documento.");
    });
    acc.appendChild(b); c.appendChild(acc);
    tarjeta("Marco lógico", c);
    H().ui.hablar(t ? "Armé tu marco lógico con los objetivos que escribiste y una pregunta guía para cada celda." : "Te propongo la matriz de marco lógico. Revisa los indicadores.");
  }

  /* =====================================================================
     6. Plan de gestión de datos y kit de convocatoria (plantillas, sin IA)
     ===================================================================== */
  const PGD = [
    ["Descripción de los datos", "Qué datos producirás o reutilizarás, en qué formato y de qué tamaño aproximado."],
    ["Documentación y metadatos", "Cómo describirás los datos para que otro los entienda: libro de códigos, diccionario de variables, protocolo."],
    ["Almacenamiento y seguridad", "Dónde se guardan durante el proyecto, quién tiene acceso y cómo se hace la copia de seguridad."],
    ["Aspectos éticos y legales", "Consentimiento, anonimización, Ley 1581 de 2012 (datos personales), derechos de autor y licencias."],
    ["Preservación y acceso abierto", "Repositorio donde quedarán los datos al final (institucional, Zenodo, OSF), licencia y periodo de embargo."],
    ["Responsables y recursos", "Quién gestiona los datos y qué costos tiene hacerlo."]
  ];
  const RUBROS = ["Personal", "Equipos", "Software", "Materiales e insumos", "Salidas de campo", "Servicios técnicos", "Bibliografía", "Publicaciones y divulgación", "Viajes y eventos", "Administración"];
  const PRODUCTOS = [["Artículo en revista indexada", "Generación de nuevo conocimiento"], ["Ponencia en evento académico", "Apropiación social del conocimiento"], ["Conjunto de datos abierto", "Generación de nuevo conocimiento"], ["Dirección de trabajo de grado", "Formación de recurso humano"], ["Guía, cartilla o protocolo", "Desarrollo tecnológico e innovación"]];
  /** Calculadora de presupuesto por rubros: suma contrapartida y solicitado, porcentajes y alertas de topes usuales. */
  function calculadoraPresupuesto(el) {
    const clave = "romus.presupuesto." + (H().claveDoc ? H().claveDoc() : "doc");
    let val = {}; try { val = JSON.parse(localStorage.getItem(clave) || "{}"); } catch (e) { val = {}; }
    const caja = el("details", "inv-mas presupuesto"); caja.open = true;
    caja.appendChild(el("summary", "", "Calcular el presupuesto"));
    const tb = el("table", "tabla-mini presupuesto-tabla");
    const cab = el("tr"); ["Rubro", "Contrapartida", "Solicitado", "%"].forEach(t => cab.appendChild(el("th", "", t))); tb.appendChild(cab);
    const filas = {};
    const num = (x) => { const n = Number(String(x || "").replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".")); return isFinite(n) ? n : 0; };
    const fmt = (n) => "$" + Math.round(n).toLocaleString("es-CO");
    RUBROS.forEach(r => {
      const tr = el("tr"); tr.appendChild(el("td", "", r));
      const ins = ["c", "s"].map(k => { const td = el("td"); const i = el("input", "ajuste"); i.inputMode = "numeric"; i.setAttribute("aria-label", `${r}: ${k === "c" ? "contrapartida" : "solicitado"}`); i.value = (val[r] && val[r][k]) || ""; i.oninput = recalcular; td.appendChild(i); tr.appendChild(td); return i; });
      const pc = el("td", "num", ""); tr.appendChild(pc);
      filas[r] = { c: ins[0], s: ins[1], pc }; tb.appendChild(tr);
    });
    const tot = el("tr", "total"); const tC = el("td", "num"), tS = el("td", "num"), tT = el("td", "num"); tot.append(el("td", "", "Total"), tC, tS, tT); tb.appendChild(tot);
    const envoltura = el("div", "scroll-x"); envoltura.appendChild(tb); caja.appendChild(envoltura);
    const resumen = el("p", "inv-nota"); caja.appendChild(resumen);
    const alertas = el("ul", "reporte-lista"); caja.appendChild(alertas);
    function recalcular() {
      let C = 0, S = 0; const v = {};
      RUBROS.forEach(r => { const c = num(filas[r].c.value), sv = num(filas[r].s.value); C += c; S += sv; v[r] = { c: filas[r].c.value, s: filas[r].s.value, total: c + sv }; });
      const T = C + S;
      RUBROS.forEach(r => { filas[r].pc.textContent = T ? Math.round(v[r].total / T * 100) + " %" : ""; });
      tC.textContent = fmt(C); tS.textContent = fmt(S); tT.textContent = T ? "100 %" : "";
      resumen.textContent = T ? `Total del proyecto ${fmt(T)}: pides ${fmt(S)} (${Math.round(S / T * 100)} %) y tu institución pone ${fmt(C)} (${Math.round(C / T * 100)} %).` : "Escribe los valores en pesos; los totales y porcentajes se calculan solos.";
      alertas.innerHTML = "";
      const avisa = (t) => alertas.appendChild(el("li", "falta", t));
      if (T) {
        if (v.Personal.total / T > 0.7) avisa("Personal supera el 70 % del total: muchas convocatorias ponen un tope; revisa los términos de referencia.");
        if (v["Administración"].total / T > 0.1) avisa("Administración supera el 10 %: suele tener tope.");
        if (v.Equipos.total / T > 0.3) avisa("Equipos supera el 30 %: justifica por qué no se pueden alquilar o usar los de la institución.");
        if (C === 0) avisa("No hay contrapartida: casi todas las convocatorias la piden o la puntúan.");
      }
      try { localStorage.setItem(clave, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ }
      ultimoPresupuesto = { v, C, S, T };
    }
    recalcular();
    return caja;
  }
  let ultimoPresupuesto = null;
  async function convocatoria(partes) {
    const { tarjeta, el, registrar } = H();
    const n = Inv.nivel();
    if (!partes) {
      const c = el("div", "inv-cuerpo asesor");
      c.appendChild(el("p", "guia-resumen", n.id === "posdoctorado" ? "Inserto en tu documento las piezas que piden casi todas las convocatorias, con una guía en cada apartado." : "Inserto en tu documento el plan de gestión de datos, cada vez más exigido en doctorados y convocatorias."));
      const opts = [["pgd", "Plan de gestión de datos", true], ["presupuesto", "Presupuesto por rubros", n.id === "posdoctorado"], ["productos", "Productos esperados e indicadores", n.id === "posdoctorado"]];
      const checks = {};
      opts.forEach(([id, txt, def]) => { const l = el("label", "av-check"); const ch = el("input"); ch.type = "checkbox"; ch.checked = def; checks[id] = ch; l.append(ch, el("span", "", " " + txt)); c.appendChild(l); });
      const b = el("button", "boton primario", "Insertar en el documento");
      b.onclick = () => { const sel = Object.keys(checks).filter(k => checks[k].checked); if (sel.length) H().ejecutar(() => convocatoria(sel)); };
      c.appendChild(b);
      if (n.id === "posdoctorado" || (Inv.rol && Inv.rol().id === "investigador")) c.appendChild(calculadoraPresupuesto(el));
      c.appendChild(el("p", "inv-nota", "Los rubros y la tipología de productos siguen el uso común en convocatorias colombianas; ajústalos a los términos de referencia de la tuya."));
      tarjeta(n.id === "posdoctorado" ? "Kit de convocatoria" : "Plan de gestión de datos", c);
      return;
    }
    await Word.run(async (ctx) => {
      const body = ctx.document.body;
      const tit = (t, nivelT) => { const p = body.insertParagraph(t, "End"); p.styleBuiltIn = nivelT || "Heading1"; return p; };
      const guia = (t) => { const p = body.insertParagraph(t, "End"); p.styleBuiltIn = "Normal"; p.font.italic = true; p.font.color = "#5C6370"; };
      const tabla = (filas) => { try { const p = body.insertParagraph("", "End"); p.insertTable(filas.length, filas[0].length, "After", filas); } catch (e) { filas.forEach(f => body.insertParagraph(f.join(" · "), "End")); } };
      if (partes.includes("pgd")) {
        tit("Plan de gestión de datos");
        PGD.forEach(([t, g]) => { tit(t, "Heading2"); guia("Romus · " + g); body.insertParagraph("", "End"); });
      }
      if (partes.includes("presupuesto")) {
        tit("Presupuesto por rubros");
        guia("Romus · Escribe los valores en pesos colombianos y separa lo que pides a la convocatoria de la contrapartida de tu institución.");
        const P = ultimoPresupuesto && ultimoPresupuesto.T ? ultimoPresupuesto : null;
        const $f = (x) => x ? "$" + Math.round(x).toLocaleString("es-CO") : "";
        const nn = (x) => { const k = Number(String(x || "").replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".")); return isFinite(k) ? k : 0; };
        tabla([["Rubro", "Descripción y justificación", "Contrapartida", "Solicitado", "Total"]].concat(RUBROS.map(r => P ? [r, "", $f(nn(P.v[r].c)), $f(nn(P.v[r].s)), $f(P.v[r].total)] : [r, "", "", "", ""])).concat([P ? ["Total", "", $f(P.C), $f(P.S), $f(P.T)] : ["Total", "", "", "", ""]]));
      }
      if (partes.includes("productos")) {
        tit("Productos esperados");
        guia("Romus · Cada producto necesita un indicador verificable y un beneficiario. Borra los que no apliquen.");
        tabla([["Producto", "Tipo", "Indicador", "Beneficiario"]].concat(PRODUCTOS.map(([p, t]) => [p, t, "", ""])));
      }
      await ctx.sync();
    });
    registrar("Kit de convocatoria", partes.join(", "), "plantilla");
    H().ui.confirmar("Agregué al final del documento: " + partes.map(p => ({ pgd: "plan de gestión de datos", presupuesto: "presupuesto por rubros", productos: "productos esperados" })[p]).join(", ") + ".");
  }

  /* ---------- Comandos de voz ---------- */
  function comando(n) {
    const ex = (fn) => () => H().ejecutar(fn);
    if (/^(matriz de )?trazabilidad|^(revisa|haz|dame)( la)? (trazabilidad|matriz de operacionalizacion)/.test(n)) return ex(trazabilidad);
    if (/(mapa de (la )?brecha|vacio de conocimiento|busca(me)? (el|los) vacios?)/.test(n)) return () => brecha();
    if (/(argumento de (la|mi) tesis|hilo (de la|del) (tesis|argumento))/.test(n)) return ex(argumento);
    if (/(plan de publicacion|donde publico|en que revistas?)/.test(n)) return () => publicacion();
    if (/marco logico/.test(n)) return ex(marcoLogico);
    if (/(plan de gestion de datos|kit de convocatoria|presupuesto por rubros)/.test(n)) return () => convocatoria();
    return null;
  }

  return { trazabilidad, brecha, argumento, publicacion, marcoLogico, convocatoria, comando };
})();
