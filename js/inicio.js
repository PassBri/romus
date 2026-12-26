/* Romus · Inicio sencillo (estilo chat).
   Como en ChatGPT, Claude o Copilot en Word: una bienvenida con pocas sugerencias según tu etapa,
   una sola caja para escribir o hablar, y un botón «+» que abre todas las herramientas con buscador.
   No reemplaza nada: usa los mismos comandos (__VozDoc.manejarComando) y el mismo catálogo (Herramientas). */
window.InicioSencillo = (function () {
  const $ = (id) => document.getElementById(id);
  const el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
  const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICO = {
    mas: '<path d="M12 5v14M5 12h14"/>',
    buscar: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    chispa: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>'
  };

  const comando = (t) => { if (window.__VozDoc) __VozDoc.manejarComando(t, "boton"); };
  const prefijar = (t) => { try { Inv._h.ui.prefijar(t); } catch (e) { const x = $("txtComando"); if (x) { x.value = t; x.focus(); } } };
  const herramienta = (id) => { cerrarHoja(); if (window.Herramientas) Herramientas.ejecutar(id); };

  /* ---------- Sugerencias según el rol y la etapa (sin IA) ---------- */
  async function sugerencias() {
    const rol = window.Inv && Inv.rol ? Inv.rol().id : "estudiante";
    if (rol === "director") return [
      ["Revisar el trabajo de mi estudiante", "Rúbrica, APA, coherencia e informe con concepto", () => herramienta("director")],
      ["¿Las fuentes existen?", "Cruza citas y referencias con OpenAlex", () => herramienta("existen")],
      ["Informe con evidencia", "Cada afirmación con su fragmento del documento", () => herramienta("informe")],
      ["Acta de asesoría", "Con compromisos y firmas", () => herramienta("acta")]
    ];
    if (rol === "investigador") return [
      ["¿Mi artículo cumple la guía de reporte?", "STROBE, CONSORT, PRISMA o COREQ", () => herramienta("reporte")],
      ["¿Dónde publico?", "Revistas reales de tu tema, acceso abierto y APC", () => herramienta("publicacion")],
      ["Mapa de la brecha", "Tendencias y vacíos con obras reales", () => herramienta("brecha")],
      ["Revisar citas y referencias", "Existencia, APA 7 y años que no coinciden", () => herramienta("existen")]
    ];
    let a = null; try { a = window.Asesor && Asesor.avance ? await Asesor.avance() : null; } catch (e) { a = null; }
    if (!a || a.totalPal < 30) return [
      ["Tengo una idea y no sé cómo plantearla", "Te guío a pregunta, problema y objetivos", () => prefijar("Ayúdame a idear un proyecto sobre ")],
      ["Empezar mi documento", "La estructura de tu nivel con una guía en cada apartado", () => comando("inserta la estructura")],
      ["Buscar literatura", "Fuentes reales, también en español", () => prefijar("Busca literatura sobre ")],
      ["No sé nada de investigación", "Te enseño desde cero, paso a paso", () => comando("modo tutorial")]
    ];
    const etapa = a.actual.id;
    const porEtapa = {
      tema: ["Pon a prueba mi idea", "Tu tesis en una frase frente a lo publicado", () => herramienta("tallerIdea")],
      planteamiento: ["¿Mi planteamiento es coherente?", "Problema, pregunta, objetivos y método", () => comando("revisa la coherencia")],
      fundamentacion: ["Buscar antecedentes", "Fuentes reales para tu marco teórico", () => prefijar("Busca literatura sobre ")],
      metodologia: ["Calcular mi muestra", "Fórmula exacta y párrafo para tu método", () => herramienta("muestra")],
      campo: ["Validar mi instrumento", "V de Aiken y Lawshe con tus jueces", () => herramienta("validacion")],
      resultados: ["Analizar mis datos", "SPSS, R o ATLAS.ti con cada dato verificado", () => herramienta(Inv.enfoque().id === "cualitativo" ? "atlas" : "spss")],
      discusion: ["Escribir la discusión", "Tus resultados frente a los antecedentes", () => herramienta("discusion")],
      sustentacion: ["Practicar la sustentación", "Romus hace de jurado", () => comando("simulacro de sustentación")]
    };
    return [
      porEtapa[etapa] || porEtapa.planteamiento,
      ["¿Qué me falta?", `Vas en ${a.actual.nombre.toLowerCase()} · ${a.porc} %`, () => { if (window.Asesor) Inv._h.ejecutar(() => Asesor.sesion()); }],
      ["Revisar citas y APA 7", "Corrige lo seguro y explica lo demás", () => herramienta("aparevisor")],
      ["Corregir la ortografía", "Con control de cambios", () => comando("corrige la ortografía")]
    ];
  }

  /* ---------- Bienvenida ---------- */
  let bienvenida = null;
  function saludo() {
    const h = new Date().getHours();
    return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
  }
  async function pintarBienvenida() {
    if (!bienvenida) return;
    const rol = window.Inv && Inv.rol ? Inv.rol() : { id: "estudiante" };
    const titulo = bienvenida.querySelector(".ch-titulo");
    titulo.textContent = `${saludo()}. ¿En qué trabajamos hoy?`;
    const ctx = bienvenida.querySelector(".ch-contexto");
    try { ctx.textContent = rol.id === "estudiante" ? `${Inv.nivel().nombre} · ${Inv.enfoque().nombre.toLowerCase()} · modo ${Inv.modoTutor() ? "Tutor" : "Coautor"}` : `${rol.nombre} · ${Inv.nivel().nombre}`; } catch (e) { ctx.textContent = ""; }
    const lista = bienvenida.querySelector(".ch-sugerencias");
    const xs = await sugerencias();
    lista.innerHTML = "";
    xs.forEach(([t, d, fn]) => {
      const b = el("button", "ch-sug"); b.type = "button";
      b.innerHTML = svg(ICO.chispa);
      const tx = el("span"); tx.append(el("b", "", t), el("small", "", d)); b.appendChild(tx);
      b.onclick = fn; lista.appendChild(b);
    });
  }
  function crearBienvenida() {
    const reg = document.querySelector(".seccion.registro");
    if (!reg || $("bienvenidaChat")) return;
    bienvenida = el("section", "seccion bienvenida-chat"); bienvenida.id = "bienvenidaChat";
    bienvenida.dataset.pestana = "inicio"; bienvenida.setAttribute("aria-label", "Bienvenida");
    bienvenida.append(el("h1", "ch-titulo", "¿En qué trabajamos hoy?"), el("p", "ch-contexto", ""));
    const lista = el("div", "ch-sugerencias"); bienvenida.appendChild(lista);
    const pie = el("p", "ch-pie");
    const bT = el("button", "enlace-sutil", "Ver todas las herramientas"); bT.type = "button"; bT.onclick = () => abrirHoja();
    pie.append(el("span", "", "Escribe abajo o di «Ok Romus». "), bT);
    bienvenida.appendChild(pie);
    reg.parentNode.insertBefore(bienvenida, reg);
    // Si el panel no está en Inicio, la bienvenida respeta la pestaña activa.
    if ((document.body.dataset.pestana || "inicio") !== "inicio") bienvenida.classList.add("fuera-pestana");
  }
  /** ¿La conversación está vacía? (solo el mensaje de sistema inicial). */
  function chatVacio() { return !document.querySelector("#conversacion .mensaje:not(.sistema)"); }
  function actualizar() { document.body.classList.toggle("chat-vacio", chatVacio()); }

  /* ---------- Hoja de herramientas («+») ---------- */
  let hoja = null, botonMas = null;
  function crearHoja() {
    const caja = document.querySelector(".compositor .caja");
    if (!caja || $("hojaHerramientas")) return;
    botonMas = el("button", "boton-mas"); botonMas.type = "button"; botonMas.id = "btnMas";
    botonMas.setAttribute("aria-label", "Herramientas"); botonMas.title = "Herramientas (todas, con buscador)";
    botonMas.setAttribute("aria-haspopup", "dialog"); botonMas.setAttribute("aria-expanded", "false"); botonMas.setAttribute("aria-controls", "hojaHerramientas");
    botonMas.innerHTML = svg(ICO.mas);
    botonMas.onclick = () => (hoja && !hoja.hidden ? cerrarHoja() : abrirHoja());
    caja.insertBefore(botonMas, caja.firstChild);

    hoja = el("div", "hoja-herramientas"); hoja.id = "hojaHerramientas"; hoja.hidden = true;
    hoja.setAttribute("role", "dialog"); hoja.setAttribute("aria-label", "Herramientas");
    const bus = el("label", "hoja-buscar"); bus.innerHTML = svg(ICO.buscar);
    const inp = el("input"); inp.type = "search"; inp.id = "buscarHerramienta"; inp.placeholder = "Buscar: muestra, APA, comité, brecha…"; inp.setAttribute("aria-label", "Buscar herramienta"); inp.autocomplete = "off";
    bus.appendChild(inp); hoja.appendChild(bus);
    const lista = el("div", "hoja-lista"); hoja.appendChild(lista);
    inp.oninput = () => pintarLista(lista, inp.value);
    hoja.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); cerrarHoja(true); } });
    document.querySelector(".compositor").insertBefore(hoja, document.querySelector(".compositor").firstChild);
    document.addEventListener("pointerdown", (e) => { if (hoja && !hoja.hidden && !hoja.contains(e.target) && e.target !== botonMas && !botonMas.contains(e.target)) cerrarHoja(); });
  }
  const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  function pintarLista(lista, q) {
    lista.innerHTML = "";
    const nq = norm(q).trim();
    const coincide = (t) => !nq || norm(t.nombre + " " + t.desc).includes(nq);
    // Con tu documento: las acciones rápidas de siempre
    const rapidas = [...document.querySelectorAll(".seccion.comandos .chip[data-cmd]")].map(b => ({ nombre: b.querySelector("span") ? b.querySelector("span").textContent : b.textContent, desc: b.title.replace(/^Di: /, "Di: "), cmd: b.dataset.cmd, svg: (b.querySelector("svg") || {}).outerHTML || "" }));
    const grupo = (titulo, xs, fn) => {
      xs = xs.filter(coincide); if (!xs.length) return;
      lista.appendChild(el("div", "hoja-grupo", titulo));
      xs.forEach(t => {
        const b = el("button", "hoja-item"); b.type = "button";
        b.innerHTML = t.svg || (window.Herramientas ? Herramientas.svg(t.ico) : "");
        const tx = el("span"); tx.append(el("b", "", t.nombre), el("small", "", t.desc)); b.appendChild(tx);
        b.onclick = () => fn(t); lista.appendChild(b);
      });
    };
    if ($("btnAbrirBurbuja")) rapidas.push({ nombre: "Burbuja flotante", desc: "Romus en una ventanita sobre Word", accion: () => $("btnAbrirBurbuja").click(), svg: svg('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="15.5" cy="13.5" r="3"/>') });
    grupo("Con tu documento", rapidas, (t) => { cerrarHoja(); if (t.accion) t.accion(); else comando(t.cmd); });
    if (window.Herramientas) {
      const vis = Herramientas.TODAS.filter(Herramientas.delNivel);
      Object.keys(Herramientas.GRUPOS).forEach(g => grupo(g === "nivel" ? "Para " + Inv.nivel().nombre.toLowerCase() : Herramientas.GRUPOS[g], vis.filter(t => t.grupo === g), (t) => herramienta(t.id)));
    }
    if (!lista.children.length) {
      lista.appendChild(el("p", "inv-nota", "No encontré esa herramienta. Pídeselo a Romus con tus palabras: escribe lo que necesitas y pulsa Enter."));
    }
  }
  function abrirHoja() {
    if (!hoja) return;
    pintarLista(hoja.querySelector(".hoja-lista"), "");
    hoja.hidden = false; botonMas.setAttribute("aria-expanded", "true");
    const inp = $("buscarHerramienta"); inp.value = ""; setTimeout(() => inp.focus(), 30);
  }
  function cerrarHoja(devolverFoco) {
    if (!hoja || hoja.hidden) return;
    hoja.hidden = true; botonMas.setAttribute("aria-expanded", "false");
    if (devolverFoco) botonMas.focus();
  }

  /* ---------- Perfil (rol, nivel, enfoque) plegado en Investigar ---------- */
  function abrirPerfil() {
    if (window.RomusUI) RomusUI.irPestana("investigar");
    const d = $("invPerfil"); if (d) d.open = true;
    const s = $("selRol") || $("selNivel"); if (s) { s.focus(); s.scrollIntoView({ block: "center" }); }
  }
  function pintarPerfil() {
    const t = $("invPerfilTxt"); if (!t) return;
    try { const r = Inv.rol ? Inv.rol() : { id: "estudiante", nombre: "Estudiante" }; t.textContent = `${r.nombre} · ${Inv.nivel().nombre} · ${Inv.enfoque().nombre}`; } catch (e) { t.textContent = "Tu perfil"; }
  }

  /* ---------- Contexto bajo la caja ---------- */
  function pintarContexto() {
    let chip = $("chipContexto");
    const pie = document.querySelector(".pie-compositor");
    if (!pie) return;
    if (!chip) {
      chip = el("button", "chip-contexto"); chip.id = "chipContexto"; chip.type = "button"; chip.title = "Cambiar rol, nivel, enfoque o modo";
      chip.onclick = () => abrirPerfil();
      pie.insertBefore(chip, $("chipIA"));
    }
    try {
      const r = Inv.rol ? Inv.rol() : { id: "estudiante" };
      chip.textContent = (r.id === "estudiante" ? "" : r.nombre + " · ") + `${Inv.nivel().nombre} · ${Inv.modoTutor() ? "Tutor" : "Coautor"}`;
    } catch (e) { chip.textContent = ""; }
  }

  function iniciar() {
    crearBienvenida(); crearHoja(); pintarContexto(); pintarPerfil(); actualizar();
    pintarBienvenida().catch(() => {});
    const conv = $("conversacion");
    if (conv && window.MutationObserver) { const mo = new MutationObserver(actualizar); mo.observe(conv, { childList: true }); }
    // Al cambiar rol, nivel, enfoque o modo, se actualizan las sugerencias y el contexto.
    ["selRol", "selNivel", "selEnfoque"].forEach(id => { const s = $(id); if (s) s.addEventListener("change", () => setTimeout(() => { pintarBienvenida().catch(() => {}); pintarContexto(); pintarPerfil(); }, 50)); });
    document.addEventListener("romus:pestana", (e) => { if (e.detail === "inicio") { pintarBienvenida().catch(() => {}); pintarContexto(); } });
  }

  return { iniciar, abrirHoja, cerrarHoja, pintarBienvenida, sugerencias, abrirPerfil, pintarPerfil };
})();
