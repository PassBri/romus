/* Romus · Catálogo único de herramientas.
   El mismo catálogo alimenta: la caja de herramientas del panel (pestaña Investigar),
   las sugerencias por etapa de «Mi proyecto» y los botones de la pestaña «Romus» de la cinta de Word.
   Cada herramienta: id, grupo, nombre, descripción, ícono (trazos SVG 24×24) y acción
   (texto de comando para Romus o función). */
window.Herramientas = (function () {
  const H = () => Inv._h;
  const cmd = (t) => () => window.__VozDoc && __VozDoc.manejarComando(t, "boton");
  const run = (fn) => () => H().ejecutar(fn);
  const pref = (t, voz) => () => { const ui = H().ui; if (ui.prefijar) ui.prefijar(t); ui.hablar(voz); };

  const ICO = {
    bombillo: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
    estructura: '<path d="M4 5h16M4 10h10M8 15h12M8 20h8"/>',
    coherencia: '<circle cx="5" cy="12" r="2"/><circle cx="12" cy="6" r="2"/><circle cx="19" cy="12" r="2"/><circle cx="12" cy="18" r="2"/><path d="M6.5 10.5l4-3M13.5 7.5l4 3M17.5 13.5l-4 3M10.5 16.5l-4-3"/>',
    rubrica: '<path d="M5 20V10M10 20V4M15 20v-7M20 20V8"/>',
    libro: '<path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M9 7h6M9 11h4"/>',
    biblioteca: '<path d="M4 4h3v16H4zM9 4h3v16H9z"/><path d="M14.5 4.8l2.9-.8 4 15.5-2.9.8z"/>',
    sincita: '<path d="M5 6h14v9H9l-4 4z"/><path d="M10 9.5l4 3M14 9.5l-4 3"/>',
    matriz: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 9h18M3 14h18M9 4v16"/>',
    muestra: '<circle cx="8" cy="8" r="2.5"/><circle cx="16" cy="8" r="2.5"/><path d="M3.5 19c.5-3 2.3-5 4.5-5s4 2 4.5 5M11.5 19c.5-3 2.3-5 4.5-5s4 2 4.5 5"/>',
    instrumento: '<path d="M9 4h6v3H9z"/><path d="M7 5H5v16h14V5h-2"/><path d="M8 11h2M12 11h4M8 15h2M12 15h4"/>',
    validacion: '<path d="M3 12.5l4 4 7-8"/><path d="M11 15.5l1 1 9-10"/>',
    etica: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M12 15s-3.5-2-3.5-4a1.8 1.8 0 0 1 3.5-.6 1.8 1.8 0 0 1 3.5.6c0 2-3.5 4-3.5 4z"/>',
    spss: '<path d="M4 4v16h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
    atlas: '<path d="M4 7l4-3h12v12l-3 4H4z"/><path d="M8 4v12h12M8 16l-4 4"/>',
    discusion: '<path d="M12 4v16M5 8h14"/><path d="M5 8l-2.5 6h5zM19 8l-2.5 6h5z"/><path d="M8 20h8"/>',
    conclusiones: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
    resumen: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h4"/>',
    apa: '<path d="M4 20L9.5 5h1L16 20M6.2 14.5h7.6"/><path d="M17 5h3.5l-2.5 5"/>',
    revisor: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/><path d="M8 10.5l1.8 1.8 3.2-3.6"/>',
    formato: '<path d="M4 20V4h16"/><path d="M4 20L20 4"/><path d="M8 20v-2M12 20v-3M16 20v-2M4 8h2M4 12h3M4 16h2"/>',
    referencia: '<path d="M6 10.5C6 8 7.5 6.5 10 6v2c-1.2.4-2 1.2-2 2.5h2V16H6zM14 10.5c0-2.5 1.5-4 4-4.5v2c-1.2.4-2 1.2-2 2.5h2V16h-4z"/>',
    existen: '<path d="M5 4h10l4 4v12H5z"/><path d="M14 4v5h5M8.5 14.5l2 2 4.5-4.5"/>',
    observaciones: '<path d="M4 4h16v11H9l-5 4z"/><path d="M8 8h8M8 11.5h5"/>',
    acta: '<path d="M6 3h12v18H6z"/><path d="M9 7h6M9 10.5h6"/><path d="M9 17c1-1.5 1.8-1.5 2.5 0s1.5 1.5 3.5-1"/>',
    sustentacion: '<circle cx="12" cy="7" r="3"/><path d="M6 21v-2a6 6 0 0 1 12 0v2M3 11h3M18 11h3M4.5 7.5l2 1M19.5 7.5l-2 1"/>',
    diapositivas: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M12 16v4M8 20h8M7 12l3-3 2.5 2 4-4"/>',
    articulo: '<path d="M4 5h13v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v10a2 2 0 0 1-3 0M7 9h7M7 12.5h7M7 16h4"/>',
    reporte: '<path d="M7 4h10v17H7z"/><path d="M10 4V2.5h4V4"/><path d="M9.5 9l1.2 1.2L13 8M9.5 14l1.2 1.2L13 13M14.5 9.5h1M14.5 14.5h1"/>',
    usoia: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
    guia: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 0 1 5 .9c0 1.8-2.5 2.2-2.5 3.9M12 17.2v.3"/>',
    teoria: '<path d="M12 22V12M12 12C9 12 6 10 6 6c3 0 6 2 6 6zM12 12c3 0 6-2 6-6-3 0-6 2-6 6zM12 15c-2.5 0-4.5-1.5-5-4M12 15c2.5 0 4.5-1.5 5-4"/>',
    tutorial: '<path d="M3 8l9-4 9 4-9 4z"/><path d="M7 10v5c3 2 7 2 10 0v-5M21 8v6"/>',
    lecturas: '<path d="M4 5h5v14H4zM10 5h4v14h-4z"/><path d="M16 6l3-1 2 13-3 1z"/>',
    director: '<rect x="3" y="4" width="13" height="10" rx="1"/><path d="M6 8h7M6 11h4"/><circle cx="19" cy="9" r="2"/><path d="M15.5 20c.3-2.5 1.6-4 3.5-4s3.2 1.5 3.5 4"/>',
    comite: '<circle cx="12" cy="7" r="2.5"/><circle cx="5" cy="10" r="2"/><circle cx="19" cy="10" r="2"/><path d="M7.5 20c0-3 2-5.5 4.5-5.5s4.5 2.5 4.5 5.5M1.5 19c0-2.3 1.5-4 3.5-4 .9 0 1.7.3 2.3.9M22.5 19c0-2.3-1.5-4-3.5-4-.9 0-1.7.3-2.3.9"/>',
    asesor: '<path d="M12 3l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L4.8 8.3l5-.7z"/>',
    proyecto: '<rect x="3" y="5" width="18" height="16" rx="1.5"/><path d="M3 10h18M8 3v4M16 3v4M7 14h3M7 17h6"/>',
    tallerIdea: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/><path d="M10 9.5l1.5 1.5 3-3"/>',
    crear: '<path d="M14 4c3 0 6 3 6 6l-7 7-6-6z"/><path d="M7 11l-3 1 2 2M13 17l-1 3-2-2M9 15l-4 4"/><circle cx="15" cy="9" r="1.3"/>',
    // Documento y voz
    hablar: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
    modovoz: '<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/><circle cx="12" cy="12" r="3.2"/>',
    burbuja: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="15.5" cy="13.5" r="3"/>',
    leer: '<path d="M4 10v4h3l4 4V6L7 10H4zM15 9a4 4 0 0 1 0 6M17.5 6.5a7.5 7.5 0 0 1 0 11"/>',
    leersel: '<path d="M4 10v4h3l4 4V6L7 10H4zM15 9a4 4 0 0 1 0 6"/><path d="M19 4v4M17 6h4"/>',
    corregir: '<path d="M4 12.5l5 5L20 6.5"/>',
    revisar: '<path d="M5 5h14v10H9l-5 4z"/>',
    resumir: '<path d="M5 7h14M5 12h10M5 17h6"/>',
    explicar: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    simplificar: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    formal: '<path d="M3 9l9-5 9 5-9 5zM7 11.5V16c3 2 7 2 10 0v-4.5"/>',
    dictar: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 20h14"/>',
    mas: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    pendiente: '<path d="M7 4H5v16h2M17 4h2v16h-2"/><path d="M10 9h4M10 13h4M10 17h2"/><circle cx="16.5" cy="17" r=".6"/>',
    fidelidad: '<path d="M4 6h7v12H4zM13 6h7v12h-7"/><path d="M6 10h3M6 13h3M15 10h3M15 13h3"/><path d="M10.5 3.5l1.5 1.5 1.5-1.5"/>',
    etapas: '<circle cx="5" cy="6" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="18" r="2"/><path d="M7 6h3a2 2 0 0 1 2 2v2M14 12h3a2 2 0 0 1 2 2v2"/>',
    nivel: '<path d="M2.5 9L12 4.5 21.5 9 12 13.5z"/><path d="M6.5 11v4.5c1.6 1.6 3.4 2.4 5.5 2.4s3.9-.8 5.5-2.4V11M21.5 9v5"/>',
    enfoque: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    conectar: '<path d="M9 3v4M15 3v4M7 7h10v4a5 5 0 0 1-10 0z"/><path d="M12 16v5"/>',
    carpeta: '<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 10v6M9 13h6"/>',
    preguntadoc: '<path d="M6 3h9l4 4v6"/><path d="M6 3v18h6"/><path d="M14 15h7v5h-3l-2 2v-2h-2z"/>',
    buscadoc: '<path d="M6 3h9l4 4v4"/><path d="M6 3v18h5"/><circle cx="16" cy="16" r="3.2"/><path d="M18.4 18.4L21 21"/>',
    extraer: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 14h7M9 17h4"/><path d="M15 3v4h4"/>',
    etiqueta: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.4"/>',
    reportedoc: '<path d="M5 3h14v18H5z"/><path d="M8 8h3M8 12h8M8 16h8"/><circle cx="15" cy="8" r="1.5"/>',
    contrastar: '<path d="M4 7h13l-3-3M20 17H7l3 3"/>',
    sintesis: '<path d="M14 4l6 6-9 9H5v-6z"/><path d="M12 6l6 6"/>',
    estudiar: '<path d="M3 6.5C5 5 8 5 12 7c4-2 7-2 9-.5V19c-2-1.5-5-1.5-9 .5-4-2-7-2-9-.5z"/><path d="M12 7v12.5"/>',
    cita: '<path d="M5 11h4v6H4v-4c0-3 1-5 4-6M14 11h4v6h-5v-4c0-3 1-5 4-6"/>',
    cronometro: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5M18.5 6.5l1.5-1.5"/>',
    traza: '<circle cx="5" cy="5" r="2"/><circle cx="19" cy="12" r="2"/><circle cx="5" cy="19" r="2"/><path d="M7 5h4a3 3 0 0 1 3 3v1a3 3 0 0 0 3 3M17 12a3 3 0 0 0-3 3v1a3 3 0 0 1-3 3H7"/>',
    brecha: '<path d="M3 20h18"/><path d="M5 20v-6M9 20V9M13 20v-3M17 20V6"/><path d="M12 13.5l2-2M14 13.5l-2-2"/>',
    argumento: '<path d="M5 4h14v4H5zM5 16h14v4H5z"/><path d="M12 8v8M9 12h6"/>',
    publicar: '<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4"/><path d="M12 17v-7M9 13l3-3 3 3"/>',
    marco: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 9h18M3 14h18M8 4v16"/><path d="M12 11.5h5"/>',
    convocatoria: '<path d="M4 7h16v13H4z"/><path d="M9 7V4h6v3"/><path d="M8 12h8M8 15.5h5"/><circle cx="17" cy="16" r="1.2"/>',
    voces: '<circle cx="6" cy="8" r="2.2"/><circle cx="18" cy="8" r="2.2"/><circle cx="12" cy="6" r="2.2"/><path d="M2.5 19c.4-3 1.8-4.6 3.5-4.6M21.5 19c-.4-3-1.8-4.6-3.5-4.6M8 19c.4-3.4 2-5.2 4-5.2s3.6 1.8 4 5.2"/>',
    sesion: '<circle cx="9" cy="8" r="3"/><path d="M3.5 20c.5-3.5 2.6-5.5 5.5-5.5s5 2 5.5 5.5"/><path d="M14 4h7v5h-3l-2 2V9h-2z"/>',
    brujula: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    lapiz: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    ayuda: '<circle cx="12" cy="12" r="9.5"/><path d="M9.5 9.2a2.6 2.6 0 0 1 5 .9c0 1.8-2.5 2.2-2.5 3.9"/><circle cx="12" cy="17.2" r=".6"/>'
  };

  /* Íconos de línea para las tarjetas del asesor (antes eran emojis, que cambian entre Windows y Mac). */
  const DE_EMOJI = { "🚀": "crear", "🗓️": "proyecto", "👥": "comite", "🧑‍🏫": "sesion", "🌱": "tutorial", "💡": "bombillo", "🧱": "estructura", "🔎": "revisor", "🔍": "revisor", "📊": "spss", "📐": "formato", "📝": "observaciones", "🎓": "sustentacion", "🌳": "teoria", "👩‍🏫": "director", "🧰": "etapas", "❓": "guia", "🧭": "brujula", "✍️": "lapiz", "🧾": "referencia", "✅": "existen", "📜": "instrumento", "💬": "preguntadoc", "🏷️": "etiqueta", "📑": "reportedoc", "⇄": "contrastar" };
  /** <i> con el ícono de línea equivalente al emoji (o el texto tal cual si no hay equivalente). */
  function icono(e, etiqueta) {
    const i = document.createElement(etiqueta || "i");
    const k = DE_EMOJI[e] || (ICO[e] ? e : null);
    if (k) { i.className = "ico-linea"; i.setAttribute("aria-hidden", "true"); i.innerHTML = `<svg viewBox="0 0 24 24">${ICO[k]}</svg>`; }
    else i.textContent = e;
    return i;
  }
  /** Cambia los emojis que queden en el HTML fijo (tarjetas grandes) por íconos de línea. */
  function iconosFijos(raiz) { (raiz || document).querySelectorAll(".inv-grande > i").forEach(i => { const k = DE_EMOJI[i.textContent.trim()]; if (k) i.replaceWith(icono(i.textContent.trim())); }); }

  const GRUPOS = { nivel: "Para tu nivel", planear: "Planear", fundamentar: "Fundamentar", documentos: "Mis documentos (como ATLAS.ti)", disenar: "Diseñar y recolectar", analizar: "Analizar datos", escribir: "Escribir resultados", apa: "Normas APA 7", entregar: "Entregar y sustentar", aprender: "Aprender", docentes: "Para directores y jurados" };
  // [grupo, id, nombre, descripción, ícono, acción, niveles (opcional: solo se muestra en esos niveles)]
  const LISTA = [
    ["nivel", "trazabilidad", "Trazabilidad", "Cada objetivo, de la variable o categoría al resultado", "traza", run(() => Avanzado.trazabilidad()), ["maestria", "doctorado"]],
    ["nivel", "brecha", "Mapa de la brecha", "Tendencias, subtemas y vacíos con obras reales", "brecha", () => Avanzado.brecha(), ["maestria", "doctorado", "posdoctorado"]],
    ["nivel", "argumento", "Argumento de la tesis", "Tesis central y aporte de cada capítulo", "argumento", run(() => Avanzado.argumento()), ["doctorado", "posdoctorado"]],
    ["nivel", "publicacion", "Plan de publicación", "Revistas reales de tu tema y artículos posibles", "publicar", () => Avanzado.publicacion(), ["maestria", "doctorado", "posdoctorado"]],
    ["nivel", "marcologico", "Marco lógico", "Fin, propósito, componentes, indicadores y supuestos", "marco", run(() => Avanzado.marcoLogico()), ["especializacion", "posdoctorado"]],
    ["nivel", "convocatoria", "Datos y convocatoria", "Plan de gestión de datos, presupuesto y productos", "convocatoria", () => Avanzado.convocatoria(), ["doctorado", "posdoctorado"]],
    ["planear", "ruta", "Etapas de mi tesis", "La ruta según tu nivel y enfoque", "etapas", () => Asesor.rutaTesis()],
    ["planear", "comite", "Comité de asesores", "Asesor, experto, jurado y par revisan y debaten contigo", "comite", run(() => Comite.iniciar())],
    ["planear", "informe", "Informe con evidencia", "Informe de avance: cada afirmación con su fragmento del documento", "reportedoc", run(() => Evidencia.informe())],
    ["planear", "voces", "Voces de tu tesis", "Participantes, institución y evaluadores opinan (simulado)", "voces", () => Evidencia.voces()],
    ["planear", "tallerIdea", "Taller de la idea", "Tu tesis en una frase, comparada con lo publicado y puesta a prueba", "tallerIdea", () => Idea.abrir()],
    ["planear", "idear", "Idear", "De la idea al problema, la pregunta y los objetivos", "bombillo", pref("Ayúdame a idear un proyecto sobre ", "Escribe o dime tu idea en una frase.")],
    ["planear", "estructura", "Estructura", "Los apartados de tu trabajo según el nivel", "estructura", cmd("inserta la estructura")],
    ["planear", "coherencia", "Coherencia", "¿Problema, pregunta, objetivos y método encajan?", "coherencia", cmd("revisa la coherencia")],
    ["planear", "rubrica", "Rúbrica", "Qué tan completo está para tu nivel", "rubrica", cmd("evalúa con la rúbrica")],
    ["fundamentar", "literatura", "Buscar literatura", "Fuentes reales, también en español", "libro", pref("Busca literatura sobre ", "Dime el tema y busco fuentes reales.")],
    ["fundamentar", "biblioteca", "Mi biblioteca", "Fuentes guardadas, fichas e importación de Zotero", "biblioteca", () => Biblio.abrir()],
    ["fundamentar", "matriz", "Matriz de antecedentes", "Con tus fichas de lectura", "matriz", () => Biblio.todas().some(x => x.ficha) ? Biblio.matriz() : Biblio.abrir()],
    ["fundamentar", "fidelidad", "¿Dicen lo que cito?", "Compara tus citas con el resumen de cada fuente", "fidelidad", run(() => Biblio.citaFuente())],
    ["fundamentar", "pendientes", "Datos por confirmar", "Completa los [datos por confirmar] con su fuente", "pendiente", () => Biblio.porConfirmar()],
    ["fundamentar", "sincita", "Frases sin cita", "Lo que el jurado preguntaría «¿según quién?»", "sincita", run(() => Biblio.sinRespaldo())],
    ["documentos", "docs", "Mis documentos", "Carga PDF, Word o PowerPoint y trabaja sobre ellos", "carpeta", () => Archivos.abrir()],
    ["documentos", "docspreguntar", "Preguntar a mis documentos", "Respuestas con citas verificadas", "preguntadoc", () => Archivos.preguntar()],
    ["documentos", "docsbuscar", "Buscar en mis documentos", "Palabras o frases, sin IA", "buscadoc", () => Archivos.buscar()],
    ["documentos", "docsextraer", "Extraer información", "Ficha, datos, conceptos, citas o matriz", "extraer", () => Archivos.extraer()],
    ["documentos", "docscodigos", "Codificar", "Códigos y citas como en ATLAS.ti", "etiqueta", () => Archivos.codigosVista()],
    ["documentos", "docscontrastar", "Contrastar documentos", "Consensos, contradicciones y vacíos", "contrastar", () => Archivos.contrastar()],
    ["documentos", "docssintesis", "Redactar desde mis documentos", "Estado del arte o marco teórico con citas verificadas", "sintesis", () => Archivos.sintetizar()],
    ["documentos", "docsestudiar", "Estudiar un documento", "Explicación por nivel y preguntas de comprensión", "estudiar", () => Archivos.estudiar()],
    ["documentos", "docsreporte", "Reporte de códigos", "Citas por código, Word, Excel y .qdpx", "reportedoc", () => Archivos.reporte()],
    ["disenar", "muestra", "Tamaño de muestra", "Cálculo exacto y párrafo para tu método", "muestra", () => Instrumentos.muestra()],
    ["disenar", "instrumento", "Instrumento", "Cuestionario, guion de entrevista o ficha documental", "instrumento", run(() => Instrumentos.instrumento())],
    ["disenar", "validacion", "Validación por jueces", "V de Aiken y Lawshe", "validacion", () => Instrumentos.validacion()],
    ["disenar", "etica", "Ética", "Consentimientos, asentimiento y carta", "etica", run(() => Instrumentos.etica())],
    ["analizar", "spss", "SPSS o R", "Sintaxis y resultados en APA verificados", "spss", () => Datos.inicio("cuanti")],
    ["analizar", "atlas", "ATLAS.ti", "Libro de códigos y hallazgos con citas verificadas", "atlas", () => Datos.inicio("cuali")],
    ["escribir", "discusion", "Discusión", "Tus resultados frente a los antecedentes", "discusion", run(() => Escritura.discusion())],
    ["escribir", "conclusiones", "Conclusiones", "¿Cada objetivo tiene su conclusión?", "conclusiones", run(() => Escritura.conclusiones())],
    ["escribir", "resumen", "Resumen y abstract", "Con palabras clave y extensión correcta", "resumen", run(() => Escritura.resumen())],
    ["apa", "apaasesor", "Asesor APA 7", "Dudas de citas y referencias", "apa", () => APA.asesor()],
    ["apa", "aparevisor", "Revisor APA 7", "Revisa todo el documento y corrige lo seguro", "revisor", run(() => APA.revisor())],
    ["apa", "apaformato", "Formato APA 7", "Fuente, interlineado, títulos, portada, índice", "formato", () => Formato.tarjetaOpciones()],
    ["apa", "apacita", "Generar cita", "Paráfrasis, textual, de autor, cita de cita, corporativa…", "cita", () => APA.generadorCitas()],
    ["apa", "apareferencia", "Generar referencia", "Libro, artículo, tesis, web, ley, IA…", "referencia", () => APA.generador()],
    ["entregar", "reporte", "Guías de reporte", "STROBE, CONSORT, PRISMA o COREQ: lo que pide una revista", "reporte", run(() => Reporte.abrir())],
    ["entregar", "existen", "¿Mis fuentes existen?", "Verifica citas y referencias", "existen", cmd("verifica las referencias")],
    ["entregar", "observaciones", "Observaciones", "Matriz de respuesta al jurado o asesor", "observaciones", run(() => Revision.observaciones())],
    ["entregar", "acta", "Acta de asesoría", "Con compromisos y firmas", "acta", () => Revision.acta()],
    ["entregar", "sustentacion", "Simulacro de sustentación", "Romus hace de jurado por voz", "sustentacion", cmd("simulacro de sustentación")],
    ["entregar", "diapositivas", "Presentación", "PowerPoint con notas del orador y gráficos", "diapositivas", run(() => Presentacion.crear())],
    ["entregar", "articulo", "Tesis → artículo", "Borrador IMRyD y revistas", "articulo", run(() => Escritura.articulo())],
    ["entregar", "usoia", "Transparencia", "Declaración de uso de IA y registro de tus búsquedas", "usoia", () => Inv.transparencia()],
    ["aprender", "guia", "Guía", "Dudas de metodología", "guia", cmd("abre la guía")],
    ["aprender", "teoria", "Teoría", "Libro de Brian Suárez", "teoria", cmd("abre la teoría")],
    ["aprender", "tutorial", "Tutorial", "Investigar paso a paso", "tutorial", cmd("modo tutorial")],
    ["aprender", "lecturas", "Biblioteca de metodología", "Lee o escucha cada tema del proceso", "lecturas", () => { const u = new URL("biblioteca.html", location.href).href; if (window.Conexion && Conexion.abrirEnlace) Conexion.abrirEnlace(u); else window.open(u, "_blank"); }],
    ["docentes", "director", "Modo director", "Informe de revisión de un estudiante", "director", run(() => Revision.director())]
  ];
  const TODAS = LISTA.map(([grupo, id, nombre, desc, ico, accion, niveles]) => ({ grupo, id, nombre, desc, ico, accion, niveles }));
  /** ¿La herramienta aplica al nivel actual? Las generales aplican a todos. */
  const delNivel = (t) => !t.niveles || !window.Inv || t.niveles.includes(Inv.nivel().id);
  const porId = (id) => TODAS.find(t => t.id === id);
  function ejecutar(id) { const t = porId(id); if (t) t.accion(); }
  const svg = (ico) => `<svg viewBox="0 0 24 24">${ICO[ico] || ""}</svg>`;

  function boton(t) {
    const b = document.createElement("button");
    b.className = "herr"; b.title = t.desc; b.dataset.herr = t.id;
    b.innerHTML = `<i>${svg(t.ico)}</i><span><b></b><small></small></span>`;
    b.querySelector("b").textContent = t.nombre; b.querySelector("small").textContent = t.desc;
    b.onclick = () => ejecutar(t.id);
    return b;
  }
  /** Vista de la caja: «etapa» (principiante: solo lo de tu etapa) o «todas». */
  function vista() { try { return Config.get().vistaHerramientas || "etapa"; } catch (e) { return "etapa"; } }
  function grupoEn(cont, titulo, xs) {
    const grupo = document.createElement("div"); grupo.className = "etapa-grupo";
    const tit = document.createElement("b"); tit.textContent = titulo; grupo.appendChild(tit);
    const grid = document.createElement("div"); grid.className = "herramientas-etapa";
    xs.forEach(t => grid.appendChild(boton(t)));
    grupo.appendChild(grid); cont.appendChild(grupo);
  }
  function cambiarVista(cont, v) { try { Config.set({ vistaHerramientas: v }); } catch (e) { /* sin almacenamiento */ } pintar(cont); }
  /** Pinta la caja de herramientas. En vista «etapa» muestra solo lo de la etapa actual; en «todas», todo agrupado. */
  function pintar(cont) {
    if (!cont) return;
    cont.innerHTML = "";
    const visibles = TODAS.filter(delNivel);
    const sum = document.getElementById("sumHerramientas");
    const pie = (texto, v) => { const b = document.createElement("button"); b.className = "enlace-sutil herr-vista"; b.type = "button"; b.textContent = texto; b.onclick = () => cambiarVista(cont, v); cont.appendChild(b); };
    if (vista() === "etapa" && window.Asesor && Asesor.avance) {
      if (sum) sum.textContent = "Herramientas para tu etapa";
      const espera = document.createElement("p"); espera.className = "inv-nota"; espera.textContent = "Buscando las herramientas de tu etapa…"; cont.appendChild(espera);
      Asesor.avance().then(a => {
        cont.innerHTML = "";
        const deRol = grupoRol(cont);
        const xs = paraEtapa(a.actual.id).filter(t => !deRol.includes(t));
        grupoEn(cont, "Tu etapa: " + a.actual.nombre, xs);
        const nivelXs = visibles.filter(t => t.grupo === "nivel" && !xs.includes(t));
        if (nivelXs.length) grupoEn(cont, "Para " + Inv.nivel().nombre.toLowerCase(), nivelXs);
        pie(`Ver todas las herramientas (${visibles.length})`, "todas");
      }).catch(() => cambiarVista(cont, "todas"));
      return;
    }
    if (sum) sum.textContent = `Todas las herramientas (${visibles.length})`;
    grupoRol(cont);
    Object.keys(GRUPOS).forEach(g => {
      const xs = visibles.filter(t => t.grupo === g); if (!xs.length) return;
      grupoEn(cont, g === "nivel" ? "Para " + (window.Inv ? Inv.nivel().nombre.toLowerCase() : "tu nivel") : GRUPOS[g], xs);
    });
    pie("Ver solo las de mi etapa", "etapa");
  }
  /** Herramientas que van primero según el rol (no dependen del nivel). */
  const PARA_ROL = {
    director: { titulo: "Para revisar a tus estudiantes", ids: ["director", "informe", "rubrica", "coherencia", "aparevisor", "existen", "observaciones", "acta"] },
    investigador: { titulo: "Para tu investigación", ids: ["reporte", "articulo", "publicacion", "brecha", "convocatoria", "existen", "fidelidad", "comite"] }
  };
  function grupoRol(cont) {
    const r = window.Inv && Inv.rol ? Inv.rol().id : "estudiante";
    const g = PARA_ROL[r]; if (!g) return [];
    const xs = g.ids.map(porId).filter(Boolean);
    if (xs.length) grupoEn(cont, g.titulo, xs);
    return xs;
  }
  /** Herramientas recomendadas para cada etapa del método Kuetz. */
  const POR_ETAPA = {
    tema: ["ruta", "idear", "tallerIdea", "literatura", "estructura"],
    planteamiento: ["tallerIdea", "coherencia", "pendientes", "sincita", "rubrica"],
    fundamentacion: ["docs", "docscontrastar", "docssintesis", "biblioteca"],
    metodologia: ["muestra", "instrumento", "etica", "coherencia"],
    campo: ["validacion", "etica", "spss", "atlas"],
    resultados: ["spss", "atlas", "docscodigos", "aparevisor"],
    discusion: ["discusion", "conclusiones", "resumen", "reporte", "apaformato"],
    sustentacion: ["sustentacion", "diapositivas", "observaciones", "articulo"]
  };
  /* Herramientas de nivel que se suman a cada etapa (solo si aplican al nivel actual). */
  const POR_ETAPA_NIVEL = {
    planteamiento: ["marcologico", "brecha"],
    fundamentacion: ["brecha"],
    metodologia: ["trazabilidad", "marcologico", "convocatoria"],
    campo: ["trazabilidad"],
    resultados: ["trazabilidad"],
    discusion: ["argumento"],
    sustentacion: ["argumento", "publicacion"]
  };
  function paraEtapa(etapa) {
    const base = (POR_ETAPA[etapa] || []).map(porId).filter(Boolean);
    const extra = (POR_ETAPA_NIVEL[etapa] || []).map(porId).filter(t => t && delNivel(t) && !base.includes(t));
    return extra.concat(base).slice(0, 6);
  }

  /* ---------- Cinta de opciones de Word ---------- */
  // Funciones de la pestaña «Romus» que no son herramientas de investigación (las define app.js).
  const CINTA_EXTRA = ["Hablar", "ModoVoz", "Burbuja", "Leer", "LeerSel", "Corregir", "Revisar", "Resumir", "Explicar", "Simplificar", "Formal", "Dictar", "Ayuda", "Asesor", "MiProyecto", "Crear"];
  const nombreFuncion = (id) => "romus" + id.charAt(0).toUpperCase() + id.slice(1);

  return { TODAS, GRUPOS, ICO, icono, iconosFijos, delNivel, porId, ejecutar, pintar, boton, paraEtapa, nombreFuncion, CINTA_EXTRA, svg };
})();
