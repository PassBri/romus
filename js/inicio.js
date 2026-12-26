/* Romus · Inicio sencillo (estilo chat).
   Como en ChatGPT, Claude o Copilot en Word: una bienvenida con tres sugerencias según tu etapa,
   una sola caja para escribir o hablar, y un botón «+» con lo esencial y un buscador de todas las herramientas.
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

  /** Se lo pide al agente; sin IA conectada, usa la herramienta equivalente que funciona con reglas. */
  const pedir = (t, sinIA) => { if (Config.faltaClave() && sinIA) return sinIA(); if (window.__VozDoc) __VozDoc.manejarComando(t, "texto"); };

  /* ---------- Tres sugerencias según el rol y la etapa ---------- */
  const FUENTES = ["¿Mis fuentes existen?", "Compruebo cada referencia y cada cita", () => pedir("Comprueba que todas mis referencias existan y que mis citas coincidan con ellas. Dime qué debo corregir.", () => herramienta("existen"))];
  const INVESTIGADO = ["¿Qué se ha investigado sobre…?", "Estudios reales, qué concluyen y qué falta", () => prefijar("¿Qué se ha investigado en los últimos cinco años, y qué falta por estudiar, sobre ")];
  async function sugerencias() {
    const rol = window.Inv && Inv.rol ? Inv.rol().id : "estudiante";
    if (rol === "director") return [
      ["Revisar el trabajo de mi estudiante", "Rúbrica, APA, coherencia e informe con concepto", () => herramienta("director")],
      ["Dejarle comentarios", "Los cinco más importantes, en el margen", () => pedir("Lee el trabajo de mi estudiante y deja los cinco comentarios más importantes en los párrafos que correspondan.", () => herramienta("observaciones"))],
      FUENTES
    ];
    if (rol === "investigador") return [
      INVESTIGADO,
      ["¿Cumple la guía de reporte?", "STROBE, CONSORT, PRISMA o COREQ", () => herramienta("reporte")],
      FUENTES
    ];
    let a = null; try { a = window.Asesor && Asesor.avance ? await Asesor.avance() : null; } catch (e) { a = null; }
    if (!a || a.totalPal < 30) return [
      ["Tengo un tema y no sé cómo plantearlo", "Lo volvemos una pregunta de investigación", () => prefijar("Ayúdame a convertir este tema en una pregunta de investigación: ")],
      INVESTIGADO,
      ["Empezar mi documento", "La estructura de tu nivel, con una guía en cada apartado", () => comando("inserta la estructura")]
    ];
    const etapa = a.actual.id;
    const porEtapa = {
      tema: ["Pon a prueba mi idea", "Tu tesis en una frase frente a lo publicado", () => herramienta("tallerIdea")],
      planteamiento: ["¿Mi planteamiento es coherente?", "Problema, pregunta, objetivos y método", () => comando("revisa la coherencia")],
      fundamentacion: INVESTIGADO,
      metodologia: ["Calcular mi muestra", "Fórmula exacta y párrafo para tu método", () => herramienta("muestra")],
      campo: ["Validar mi instrumento", "V de Aiken y Lawshe con tus jueces", () => herramienta("validacion")],
      resultados: ["Analizar mis datos", "SPSS, R o ATLAS.ti con cada dato verificado", () => herramienta(Inv.enfoque().id === "cualitativo" ? "atlas" : "spss")],
      discusion: ["Escribir la discusión", "Tus resultados frente a los antecedentes", () => herramienta("discusion")],
      sustentacion: ["Practicar la sustentación", "Romus hace de jurado", () => comando("simulacro de sustentación")]
    };
    return [
      ["¿Qué le falta a mi trabajo?", `Vas en ${a.actual.nombre.toLowerCase()} · ${a.porc} %`, () => pedir("Lee mi trabajo y dime las tres cosas más importantes que debo mejorar, en qué párrafo están y cómo.", () => { if (window.Asesor) Inv._h.ejecutar(() => Asesor.sesion()); })],
      porEtapa[etapa] || porEtapa.planteamiento,
      FUENTES
    ];
  }

  /* ---------- Bienvenida ---------- */
  let bienvenida = null;
  async function pintarBienvenida() {
    if (!bienvenida) return;
    const rol = window.Inv && Inv.rol ? Inv.rol() : { id: "estudiante" };
    const titulo = bienvenida.querySelector(".ch-titulo");
    titulo.textContent = "¿En qué trabajamos hoy?";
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
    const bT = el("button", "enlace-sutil", "Ver todas las herramientas"); bT.type = "button"; bT.onclick = () => { abrirHoja(); verTodas = true; pintarLista(hoja.querySelector(".hoja-lista"), ""); };
    pie.append(bT);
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
    botonMas.setAttribute("aria-label", "Herramientas"); botonMas.title = "Herramientas";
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
  const ESENCIALES = ["docs", "aparevisor", "existen", "apaformato", "comite", "sustentacion"];
  let verTodas = false;
  function pintarLista(lista, q) {
    lista.innerHTML = "";
    const nq = norm(q).trim();
    const coincide = (t) => !nq || norm(t.nombre + " " + t.desc).includes(nq);
    const grupo = (titulo, xs, fn) => {
      xs = xs.filter(coincide); if (!xs.length) return;
      if (titulo) lista.appendChild(el("div", "hoja-grupo", titulo));
      xs.forEach(t => {
        const b = el("button", "hoja-item"); b.type = "button";
        b.innerHTML = Herramientas.svg(t.ico);
        const tx = el("span"); tx.append(el("b", "", t.nombre), el("small", "", t.desc)); b.appendChild(tx);
        b.onclick = () => fn(t); lista.appendChild(b);
      });
    };
    const directas = [
      { nombre: "Leer en voz alta", desc: "Todo el documento, desde el cursor o una parte", cmd: "lee el documento", ico: "leer" },
      { nombre: "Corregir la ortografía", desc: "Con control de cambios", cmd: "corrige la ortografía", ico: "corregir" }
    ];
    const voz = [
      { nombre: "Dictar", desc: "Lo que digas se escribe en Word", cmd: "modo dictado", ico: "dictar" },
      { nombre: "Modo voz", desc: "Conversar a pantalla completa", cmd: "modo voz", ico: "voces" },
      { nombre: "Burbuja flotante", desc: "Romus en una ventanita sobre Word", cmd: "abre la burbuja", ico: "ayuda" }
    ];
    const pedirCmd = (t) => { cerrarHoja(); comando(t.cmd); };
    const abrir = (t) => herramienta(t.id);
    const vis = Herramientas.TODAS.filter(Herramientas.delNivel);
    if (nq || verTodas) {
      grupo("Con tu documento", directas, pedirCmd);
      Object.keys(Herramientas.GRUPOS).forEach(g => grupo(g === "nivel" ? "Para " + Inv.nivel().nombre.toLowerCase() : Herramientas.GRUPOS[g], vis.filter(t => t.grupo === g), abrir));
      grupo("Voz", voz, pedirCmd);
    } else {
      grupo("", directas, pedirCmd);
      grupo("", ESENCIALES.map(Herramientas.porId).filter(Boolean), abrir);
      const mas = el("button", "enlace-sutil hoja-todas", `Ver todas (${vis.length + directas.length + voz.length})`); mas.type = "button";
      mas.onclick = () => { verTodas = true; pintarLista(lista, ""); const b = lista.querySelector(".hoja-item"); if (b) b.focus(); };
      lista.appendChild(mas);
    }
    if (!lista.children.length) {
      lista.appendChild(el("p", "inv-nota", "No encontré esa herramienta. Pídeselo a Romus con tus palabras: escribe lo que necesitas y pulsa Enter."));
    }
  }
  function abrirHoja() {
    if (!hoja) return;
    verTodas = false;
    pintarLista(hoja.querySelector(".hoja-lista"), "");
    hoja.hidden = false; botonMas.setAttribute("aria-expanded", "true");
    const inp = $("buscarHerramienta"); inp.value = ""; setTimeout(() => inp.focus(), 30);
  }
  function cerrarHoja(devolverFoco) {
    if (!hoja || hoja.hidden) return;
    hoja.hidden = true; botonMas.setAttribute("aria-expanded", "false");
    if (devolverFoco) botonMas.focus();
  }

  /* ---------- Perfil (rol, nivel, enfoque) plegado en «Mi proyecto» ---------- */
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
