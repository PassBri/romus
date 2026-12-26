/* Romus · Comité de asesores (método Kuetz, versión multiagente).
   Idea tomada del motor de aulas multiagente de OpenMAIC (THU-MAIC, licencia MIT, github.com/THU-MAIC/OpenMAIC):
   un «director» decide quién habla en cada ronda, cada miembro responde desde su papel sin repetir a los demás,
   y la ronda termina devolviéndote la palabra con una pregunta. Aquí los miembros no son profesor y compañeros:
   son un comité de tesis, y su exigencia cambia con el nivel (pregrado a posdoctorado) y el enfoque.
   Trabaja con lo que Romus ya tiene: tu documento de Word (evidencia literal verificada y comentarios en el margen),
   las herramientas del catálogo (cada miembro puede recomendarte una y abrirla con un toque), la voz y la bitácora
   de «Mi proyecto» (el acta del comité queda como una sesión más, con sus tareas). */
window.Comite = (function () {
  const H = () => Inv._h;
  const $ = (id) => document.getElementById(id);
  const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[¿?¡!.,;:«»"“”()]/g, " ").replace(/\s+/g, " ").trim();
  const CLAVE = "romus.comite.v1";

  /* ---------- Miembros del comité ---------- */
  // Las herramientas que cada miembro puede recomendar salen del catálogo de Romus (js/herramientas.js).
  const MIEMBROS = {
    asesor: {
      nombre: "Asesor Kuetz", color: "acento",
      persona: "Eres el asesor metodológico del comité y aplicas el método Kuetz. Cuidas la coherencia entre problema, pregunta, objetivos y método, y siempre dejas claro cuál es el siguiente paso concreto. Eres cercano, exigente y práctico.",
      herramientas: ["ruta", "tallerIdea", "coherencia", "estructura", "rubrica", "informe", "idear", "muestra", "instrumento", "validacion", "etica", "spss", "atlas"]
    },
    experto: {
      nombre: "Experto temático", color: "cian",
      persona: "Eres el experto en el tema del trabajo. Te fijas en el marco teórico, los antecedentes, los conceptos y el vacío de conocimiento. Propones autores o líneas teóricas solo como pistas para buscar, nunca como citas inventadas, y recomiendas buscar literatura real.",
      herramientas: ["literatura", "biblioteca", "matriz", "fidelidad", "sincita", "docs", "docspreguntar", "docscontrastar", "docssintesis"]
    },
    jurado: {
      nombre: "Jurado", color: "oro",
      persona: "Eres el jurado lector. Lees como lo hará el jurado real en la sustentación: buscas debilidades, afirmaciones sin respaldo, decisiones metodológicas sin justificar y límites no declarados. Eres justo: reconoces lo que está bien, pero no dejas pasar lo que no se sostiene.",
      herramientas: ["sustentacion", "voces", "existen", "coherencia", "rubrica", "aparevisor", "sincita", "conclusiones", "discusion"]
    },
    par: {
      nombre: "Par tesista", color: "magenta",
      persona: "Eres un compañero que está haciendo su propio trabajo de grado. Haces las preguntas que el estudiante no se atreve a hacer, traduces lo técnico a palabras sencillas, das ejemplos cotidianos y compartes trucos prácticos. Hablas corto y con calidez.",
      herramientas: ["guia", "tutorial", "lecturas", "apaasesor", "apacita", "apareferencia", "docsestudiar"]
    }
  };
  const RELATOR = "Relator";

  /* ---------- El comité cambia con el nivel ---------- */
  const NIVEL_COMITE = {
    pregrado: { lider: "asesor", palabras: 55, nombres: {},
      enfasis: "Prioriza claridad y viabilidad. Una idea por intervención, con palabras sencillas. El jurado es amable y señala solo lo más importante. El par tesista participa mucho." },
    especializacion: { lider: "asesor", palabras: 60, nombres: { experto: "Experto del campo" },
      enfasis: "Prioriza la aplicabilidad: la necesidad real de la organización o comunidad, la intervención y cómo se medirá su efecto." },
    maestria: { lider: "asesor", palabras: 70, nombres: {},
      enfasis: "Prioriza el rigor metodológico y un estado del arte actualizado. El jurado pide justificar cada decisión metodológica." },
    doctorado: { lider: "jurado", palabras: 80, nombres: { par: "Colega doctorando" },
      enfasis: "Prioriza el aporte original, el posicionamiento epistemológico y la discusión con la frontera del conocimiento. Usa preguntas socráticas; no des las respuestas." },
    posdoctorado: { lider: "experto", palabras: 80, nombres: { jurado: "Par evaluador", par: "Colega investigador" },
      enfasis: "Prioriza el impacto, la transferencia, la financiación y la viabilidad del plan. El par evaluador lee como en una convocatoria competitiva." }
  };
  function conf() { const n = Inv.nivel(); return Object.assign({ nivel: n, enfoque: Inv.enfoque() }, NIVEL_COMITE[n.id] || NIVEL_COMITE.maestria); }
  function nombreDe(id, c) { return (c || conf()).nombres[id] || (MIEMBROS[id] || {}).nombre || id; }
  const tutor = () => (Config.get().modoAyuda || "tutor") === "tutor";

  /* ---------- Estado de la sesión ---------- */
  let st = null; // { modo, inicio, hilo: [{quien, texto, ...}], opciones, pregunta, ocupado, voz }

  function activo() { return !!(st && $("comiteHilo")); }

  function guardarHistorial(registro) {
    try {
      const todo = JSON.parse(localStorage.getItem(CLAVE) || "{}");
      const k = H().claveDoc();
      todo[k] = (todo[k] || []).concat([registro]).slice(-20);
      localStorage.setItem(CLAVE, JSON.stringify(todo));
    } catch (e) { /* sin almacenamiento */ }
  }

  /* ---------- Contexto que ven el director y los miembros ---------- */
  async function contexto() {
    const doc = await H().documentoNumerado();
    let a = null; try { a = await Asesor.avance(); } catch (e) { /* sin documento */ }
    const titulos = doc.parrafos.filter(p => Doc.esTitulo(p.estilo) && p.texto.trim()).map(p => `[${p.i}] ${p.texto.trim()}`);
    return { doc, avance: a, esquema: titulos.join("\n") || "(sin títulos)" };
  }
  function hiloComoTexto(max) {
    return st.hilo.slice(-(max || 14)).map(t => t.quien === "usuario" ? `- Estudiante: «${t.texto}»` : `- ${t.nombre}: «${t.texto}»`).join("\n") || "(Aún no ha hablado nadie.)";
  }
  function hablaronEstaRonda(ronda) {
    return st.hilo.filter(t => t.ronda === ronda && t.quien !== "usuario");
  }

  /* ---------- Director: decide quién habla (puerto de las reglas de OpenMAIC) ---------- */
  async function dirigir(entrada, ctx, c) {
    const ids = Object.keys(MIEMBROS);
    const lista = ids.map(id => `- id: "${id}", nombre: "${nombreDe(id, c)}"${id === c.lider ? " (lidera en este nivel)" : ""}`).join("\n");
    const d = await H().pedirHerramienta("dirigir_comite", "Decide qué miembros del comité hablan en esta ronda y qué aporta cada uno.",
      { type: "object", properties: {
        turnos: { type: "array", items: { type: "object", properties: {
          miembro: { type: "string", enum: ids },
          instruccion: { type: "string", description: "Qué debe aportar este miembro, en máximo 20 palabras. No redactes su intervención." } },
          required: ["miembro", "instruccion"] }, description: "1 a 3 turnos en orden. Prefiere 1 o 2." },
        cerrar: { type: "boolean", description: "true solo si el estudiante se despide, dice que ya terminó o pide cerrar la sesión" }
      }, required: ["turnos"] },
      `Eres el DIRECTOR de un comité de tesis que asesora a un estudiante dentro de Word. No hablas con el estudiante: decides quién del comité habla ahora.
Nivel: ${c.nivel.nombre} (${c.nivel.producto}). Enfoque: ${c.enfoque.nombre}. ${c.enfasis}
${ctx.avance ? `Etapa estimada: ${ctx.avance.actual.nombre} (avance ${ctx.avance.porc} %).` : ""}

Miembros:
${lista}

Reglas de turno:
1. Ante una pregunta sustantiva o al iniciar la revisión, habla primero quien lidera en este nivel; si su papel no encaja con lo que se pregunta, el miembro cuyo papel sí encaje.
2. Nunca repitas un miembro en la misma ronda.
3. Cada turno debe añadir algo NUEVO: una pregunta, una objeción, un ejemplo, una pista de literatura o el siguiente paso. Nunca pidas re-explicar lo que otro ya dijo.
4. El par tesista no da la primera explicación de fondo: reacciona después de un experto.
5. Termina cuando el estudiante ya tiene algo claro que pensar o hacer. Más turnos no es mejor.
6. Si el estudiante se despide o pide cerrar, devuelve turnos vacíos y cerrar = true.

Estructura del documento (títulos):
${ctx.esquema}

Conversación hasta ahora:
${hiloComoTexto()}

Lo último que dijo el estudiante: «${entrada}»`);
    const vistos = new Set();
    const turnos = (d.turnos || []).filter(t => MIEMBROS[t.miembro] && !vistos.has(t.miembro) && vistos.add(t.miembro)).slice(0, 3);
    return { turnos, cerrar: !!d.cerrar };
  }

  /* ---------- Un miembro interviene ---------- */
  async function intervenir(turno, ultimo, entrada, ctx, c, ronda) {
    const m = MIEMBROS[turno.miembro];
    const nombre = nombreDe(turno.miembro, c);
    const herr = m.herramientas.filter(id => window.Herramientas && Herramientas.porId(id));
    const previos = hablaronEstaRonda(ronda);
    const pares = previos.length ? `En esta ronda ya hablaron:\n${previos.map(t => `- ${t.nombre}: «${t.texto}»`).join("\n")}\nNo saludes, no repitas lo que dijeron: aporta desde TU papel (puedes apoyarte en ellos o discrepar con respeto).` : "Eres el primero en hablar en esta ronda.";
    const props = {
      texto: { type: "string", description: `Lo que dices en voz alta al estudiante. Máximo ${c.palabras} palabras, frases cortas, sin markdown, sin listas.` },
      evidencia: { type: "string", description: "Fragmento LITERAL del documento al que te refieres (máximo 20 palabras), o vacío" },
      comentario_word: { type: "string", description: "Si tu observación debe quedar en el margen de Word junto a la evidencia, escríbela aquí (máximo 40 palabras); si no, vacío" },
      herramienta: { type: "string", description: `Id de UNA herramienta de Romus que el estudiante debería usar ahora para avanzar, o vacío. Úsala solo si de verdad ayuda. Ids posibles: ${herr.map(id => `${id} (${Herramientas.porId(id).nombre})`).join(", ")}` }
    };
    const req = ["texto"];
    if (ultimo) {
      props.pregunta = { type: "string", description: "Cierra devolviéndole la palabra al estudiante: UNA pregunta corta que se desprenda de lo que dijiste" };
      props.opciones = { type: "array", items: { type: "string" }, description: "Si la pregunta se puede responder eligiendo, 2 a 4 opciones cortas (máx. 60 caracteres) y excluyentes; si es abierta, vacío" };
      req.push("pregunta");
    }
    const d = await H().pedirHerramienta("intervencion_comite", `Intervención de ${nombre} en el comité de tesis.`,
      { type: "object", properties: props, required: req },
      `${m.persona}
Hablas como «${nombre}» en un comité de tesis de nivel ${c.nivel.nombre} (${c.nivel.producto}), enfoque ${c.enfoque.nombre.toLowerCase()}. ${c.enfasis}
${tutor() ? "MODO TUTOR: no redactes apartados por el estudiante; guía con indicaciones, preguntas y ejemplos breves." : "Puedes sugerir una redacción breve si ayuda de verdad."}
Habla solo por ti: nunca hables en nombre de otro miembro del comité.
El director te pide: ${turno.instruccion}
${pares}

Conversación:
${hiloComoTexto()}

Lo último que dijo el estudiante: «${entrada}»

DOCUMENTO:
${ctx.doc.texto}`);
    const i = d.evidencia ? H().verificar(d.evidencia, ctx.doc.parrafos) : -1;
    return {
      quien: turno.miembro, nombre, ronda, texto: String(d.texto || "").trim(),
      evidencia: i >= 0 ? d.evidencia : "", parrafo: i,
      // Un comentario solo se deja si su evidencia existe de verdad en el documento.
      comentario: i >= 0 && d.comentario_word && !st.hilo.some(t => t.parrafo === i && t.comentario === String(d.comentario_word).trim()) ? String(d.comentario_word).trim() : "",
      herramienta: herr.includes(String(d.herramienta || "").trim()) ? String(d.herramienta).trim() : "",
      pregunta: ultimo ? String(d.pregunta || "").trim() : "",
      opciones: ultimo ? (d.opciones || []).map(o => String(o).trim()).filter(Boolean).slice(0, 4) : []
    };
  }

  /* ---------- Una ronda completa ---------- */
  async function ronda(entrada) {
    if (!st || st.ocupado) return;
    st.ocupado = true;
    const ui = H().ui;
    ui.ocupar(true, "El comité delibera…");
    try {
      const c = conf();
      const ctx = await contexto();
      st.hilo.push({ quien: "usuario", texto: entrada, ronda: st.rondas + 1 });
      st.rondas++;
      st.opciones = []; st.pregunta = "";
      pintar();
      const plan = await dirigir(entrada, ctx, c);
      if (plan.cerrar || !plan.turnos.length) { st.ocupado = false; ui.ocupar(false); return cerrar(); }
      for (let k = 0; k < plan.turnos.length; k++) {
        if (!st) return;
        const t = await intervenir(plan.turnos[k], k === plan.turnos.length - 1, entrada, ctx, c, st.rondas);
        if (!st) return;
        st.hilo.push(t);
        if (t.pregunta) { st.pregunta = t.pregunta; st.opciones = t.opciones; }
        pintar();
        decir(`${t.nombre}. ${t.texto}${t.pregunta ? " " + t.pregunta : ""}`);
      }
      H().registrar("Comité de asesores", `Ronda ${st.rondas}: ${plan.turnos.map(t => nombreDe(t.miembro, c)).join(", ")}`, "modelo");
    } finally {
      if (st) st.ocupado = false;
      ui.ocupar(false);
      if (st) pintar();
    }
  }

  // La voz va en cola: mientras un miembro habla, el siguiente ya se está pensando.
  let cola = Promise.resolve();
  function decir(texto) { const ui = H().ui; cola = cola.then(() => ui.hablar(texto)).catch(() => {}); }

  /* ---------- Panel ---------- */
  function pintar() {
    if (!st) return;
    const { tarjeta, el, etiqueta, irA } = H();
    const c = conf();
    const caja = el("div", "inv-cuerpo comite");
    const cab = el("div", "comite-miembros");
    Object.keys(MIEMBROS).forEach(id => { const s = el("span", "comite-chip c-" + MIEMBROS[id].color, nombreDe(id, c)); if (id === c.lider) { s.title = "Lidera en este nivel"; s.classList.add("lider"); } cab.appendChild(s); });
    caja.appendChild(cab);
    caja.appendChild(el("p", "inv-nota", `${c.nivel.nombre} · ${c.enfoque.nombre} · ${tutor() ? "modo Tutor" : "modo Coautor"}`));

    const hilo = el("div", "comite-hilo"); hilo.id = "comiteHilo";
    st.hilo.forEach(t => {
      if (t.quien === "usuario") { hilo.appendChild(el("div", "comite-turno usuario", t.texto)); return; }
      const b = el("div", "comite-turno c-" + MIEMBROS[t.quien].color);
      b.appendChild(el("b", "", t.nombre));
      b.appendChild(el("span", "", t.texto));
      if (t.pregunta) b.appendChild(el("span", "comite-pregunta", t.pregunta));
      const pie = el("div", "comite-pie");
      pie.appendChild(etiqueta(t.parrafo >= 0 ? "documento" : "modelo"));
      if (t.parrafo >= 0) { const ir = el("button", "enlace-sutil", "Ver en el documento"); ir.onclick = () => irA(t.parrafo); pie.appendChild(ir); }
      const hr = t.herramienta && window.Herramientas && Herramientas.porId(t.herramienta);
      if (hr) { const bh = el("button", "enlace-sutil", "Abrir: " + hr.nombre); bh.title = hr.desc; bh.onclick = () => Herramientas.ejecutar(hr.id); pie.appendChild(bh); }
      b.appendChild(pie);
      hilo.appendChild(b);
    });
    if (st.ocupado) hilo.appendChild(el("div", "comite-turno pensando", "El comité está deliberando…"));
    caja.appendChild(hilo);

    if (!st.ocupado && st.opciones.length) {
      const ops = el("div", "inv-acciones comite-opciones");
      st.opciones.forEach(o => { const b = el("button", "boton secundario comite-opcion", o); b.onclick = () => responder(o); ops.appendChild(b); });
      caja.appendChild(ops);
    }
    const fila = el("div", "comite-entrada");
    const inp = el("input"); inp.type = "text"; inp.id = "comiteEntrada"; inp.placeholder = st.ocupado ? "Espera a que terminen…" : "Respóndele al comité (o habla)"; inp.disabled = st.ocupado;
    const env = el("button", "boton primario", "Responder"); env.disabled = st.ocupado;
    const enviar = () => { const v = inp.value.trim(); if (v) responder(v); };
    env.onclick = enviar; inp.addEventListener("keydown", (e) => { if (e.key === "Enter") enviar(); });
    fila.append(inp, env); caja.appendChild(fila);

    const acc = el("div", "inv-acciones");
    const coms = st.hilo.filter(t => t.comentario && !t.comentado);
    if (coms.length) { const bC = el("button", "boton secundario", `Dejar ${coms.length === 1 ? "la observación" : `las ${coms.length} observaciones`} en Word`); bC.onclick = () => H().ejecutar(comentarEnWord); acc.appendChild(bC); }
    const bA = el("button", "boton secundario", "Cerrar y levantar acta"); bA.disabled = st.ocupado || st.rondas < 1; bA.onclick = () => cerrar();
    const bS = el("button", "enlace-sutil", "Salir sin acta"); bS.onclick = () => salir();
    acc.append(bA, bS); caja.appendChild(acc);
    caja.appendChild(el("p", "inv-nota", "Habla sin decir «Ok Romus»: lo que digas va al comité. Di «cierra el comité» para terminar con acta."));

    tarjeta("Comité de asesores", caja);
    hilo.scrollTop = hilo.scrollHeight;
    if (!st.ocupado) setTimeout(() => { const i = $("comiteEntrada"); if (i && document.activeElement !== i && !Voz.escuchando) i.focus({ preventScroll: true }); }, 0);
  }

  async function comentarEnWord() {
    if (!st) return;
    const pend = st.hilo.filter(t => t.comentario && !t.comentado);
    if (!pend.length) return;
    const r = await Doc.comentar(pend.map(t => ({ parrafo: t.parrafo, fragmento: t.evidencia, comentario: `Romus · Comité (${t.nombre}): ${t.comentario}` })));
    pend.forEach(t => { t.comentado = true; });
    H().ui.agregarMensaje("ia", r.texto);
    pintar();
  }

  /* ---------- Entrada, cierre y acta ---------- */
  function responder(texto) {
    if (!st) return;
    if (st.ocupado) { H().ui.agregarMensaje("sistema", "El comité todavía está hablando; responde cuando termine."); return; }
    H().ejecutar(() => ronda(texto));
  }

  /** Recibe lo que el usuario dice o escribe mientras el comité está en pantalla. */
  async function recibir(texto) {
    if (!st) return false;
    const limpio = String(texto).replace(/^\s*(ok|okey|oye|hola)?[\s,]*r[oó]mus[\s,.:]*/i, "").trim();
    const n = norm(limpio);
    if (!n) return true;
    if (/^(cierra|cerrar|termina|terminar|levanta|levantar|finaliza)( el| la)? (comite|sesion|reunion|acta)( con acta)?$|^levanta el acta$/.test(n)) { await cerrar(); return true; }
    if (/^(sal|salir|cancela|cancelar)( del| el)? comite$/.test(n)) { salir(); return true; }
    if (/^(repite|repitelo|otra vez|no escuche)$/.test(n)) {
      const u = st.hilo.filter(t => t.quien !== "usuario").pop();
      if (u) decir(`${u.nombre}. ${u.texto}${u.pregunta ? " " + u.pregunta : ""}`);
      return true;
    }
    if (st.opciones.length) { // «la dos», «opción 1»…
      const k = { uno: 0, una: 0, primera: 0, "1": 0, dos: 1, segunda: 1, "2": 1, tres: 2, tercera: 2, "3": 2, cuatro: 3, cuarta: 3, "4": 3 };
      const m = n.match(/^(la |opcion )?(uno|una|primera|1|dos|segunda|2|tres|tercera|3|cuatro|cuarta|4)$/);
      if (m && st.opciones[k[m[2]]]) { responder(st.opciones[k[m[2]]]); return true; }
    }
    responder(limpio);
    return true;
  }

  async function cerrar() {
    if (!st) return;
    if (st.ocupado) { H().ui.agregarMensaje("sistema", "Espera a que el comité termine esta ronda."); return; }
    if (!st.hilo.some(t => t.quien !== "usuario")) return salir();
    const { pedirHerramienta, tarjeta, el, etiqueta, registrar } = H();
    const ui = H().ui;
    ui.ocupar(true, "Levantando el acta…");
    st.ocupado = true;
    try {
      const c = conf();
      let a = null; try { a = await Asesor.avance(); } catch (e) { /* sin documento */ }
      const d = await pedirHerramienta("acta_comite", "Acta de la sesión del comité de tesis.",
        { type: "object", properties: {
          resumen: { type: "string", description: "Qué se trabajó y el estado del proyecto, 2 o 3 frases" },
          acuerdos: { type: "array", items: { type: "string" }, description: "2 a 4 acuerdos o conclusiones del comité" },
          tareas: { type: "array", items: { type: "object", properties: { tarea: { type: "string" }, plazo_dias: { type: "integer" } }, required: ["tarea"] }, description: "3 a 5 tareas concretas para el estudiante, sacadas de lo que dijo el comité" },
          cierre: { type: "string", description: "Una frase final de ánimo, sincera y sin exagerar, para decir en voz alta" }
        }, required: ["resumen", "acuerdos", "tareas"] },
        `Eres el ${RELATOR.toLowerCase()} del comité de tesis (nivel ${c.nivel.nombre}, enfoque ${c.enfoque.nombre.toLowerCase()}). Levanta el acta SOLO con lo que se dijo en la sesión; no agregues temas nuevos.

Sesión:
${hiloComoTexto(40)}`);
      const tareas = (d.tareas || []).map(t => ({ tarea: t.tarea, plazo_dias: t.plazo_dias || 0, hecho: false }));
      // El acta entra a la bitácora de «Mi proyecto» como una sesión más: la próxima asesoría revisa estas tareas.
      try {
        const p = Asesor.proyecto();
        p.sesiones = (p.sesiones || []).concat([{ fecha: new Date().toISOString(), tipo: "comite", avance: "Sesión con el comité de asesores.", palabras: a ? a.totalPal : 0, etapa: a ? a.actual.id : "", diagnostico: "Comité de asesores: " + d.resumen, prioridades: (d.acuerdos || []).map(x => ({ titulo: x, porque: "", como: "" })), preguntas: [], tareas }]).slice(-30);
        Asesor.guardarProyecto(p);
      } catch (e) { /* sin almacenamiento */ }
      guardarHistorial({ fecha: new Date().toISOString(), nivel: c.nivel.id, enfoque: c.enfoque.id, hilo: st.hilo.map(t => ({ quien: t.quien, nombre: t.nombre || "Estudiante", texto: t.texto, pregunta: t.pregunta || "" })), acta: d });
      registrar("Acta del comité de asesores", d.resumen, "modelo");
      const pendientes = st.hilo.filter(t => t.comentario && !t.comentado);
      st = null;

      const caja = el("div", "inv-cuerpo asesor");
      caja.appendChild(etiqueta("modelo", "acta del comité"));
      caja.appendChild(el("p", "guia-resumen", d.resumen));
      caja.appendChild(el("div", "inv-sub", "Acuerdos"));
      const ul = el("ul", "guia-puntos"); (d.acuerdos || []).forEach(x => ul.appendChild(el("li", "", x))); caja.appendChild(ul);
      caja.appendChild(el("div", "inv-sub", "Tareas para la próxima sesión"));
      const ol = el("ol", "guia-puntos"); tareas.forEach(t => ol.appendChild(el("li", "", t.tarea + (t.plazo_dias ? ` · ${t.plazo_dias} días` : "")))); caja.appendChild(ol);
      caja.appendChild(el("p", "inv-nota", "Quedó en la bitácora de «Mi proyecto». En tu próxima sesión de asesoría, Romus revisará estas tareas."));
      const acc = el("div", "inv-acciones");
      if (pendientes.length) {
        const bC = el("button", "boton secundario", `Dejar ${pendientes.length === 1 ? "la observación" : `las ${pendientes.length} observaciones`} en Word`);
        bC.onclick = () => H().ejecutar(async () => { const r = await Doc.comentar(pendientes.map(t => ({ parrafo: t.parrafo, fragmento: t.evidencia, comentario: `Romus · Comité (${t.nombre}): ${t.comentario}` }))); bC.disabled = true; ui.agregarMensaje("ia", r.texto); });
        acc.appendChild(bC);
      }
      if (window.Revision && Revision.acta) { const bA = el("button", "boton secundario", "Acta de asesoría en Word"); bA.onclick = () => Revision.acta(); acc.appendChild(bA); }
      const bP = el("button", "boton secundario", "Ver mi proyecto"); bP.onclick = () => H().ejecutar(Asesor.miProyecto); acc.appendChild(bP);
      const bN = el("button", "boton primario", "Nueva sesión del comité"); bN.onclick = () => iniciar(); acc.appendChild(bN);
      caja.appendChild(acc);
      tarjeta("Acta del comité", caja);
      decir(`El comité cierra la sesión. ${d.resumen} ${d.cierre || ""}`);
    } finally {
      if (st) st.ocupado = false;
      ui.ocupar(false);
    }
  }

  function salir() {
    st = null;
    const caja = $("invResultado"); if (caja) { caja.innerHTML = ""; caja.classList.add("oculto"); }
    H().ui.agregarMensaje("sistema", "Salimos del comité. Di «Ok Romus, reúne al comité» cuando quieras volver.");
  }

  /** Abre el comité. modo: "revision" (revisan tu avance) o "consulta" (le llevas una pregunta). */
  async function iniciar(consulta) {
    if (Config.faltaClave && Config.faltaClave()) throw Object.assign(new Error("Para reunir al comité necesito una IA conectada. Ve a Ajustes → Conectar IA."), { sinClave: true });
    const ps = await Doc.leerParrafos();
    const llenos = ps.filter(p => p.texto.trim()).length;
    st = { modo: consulta ? "consulta" : "revision", inicio: Date.now(), hilo: [], opciones: [], pregunta: "", ocupado: false, rondas: 0 };
    if (!consulta && llenos < 3) {
      // Sin documento todavía: el comité escucha la idea antes de revisar nada.
      st.hilo.push({ quien: "asesor", nombre: nombreDe("asesor"), ronda: 0, texto: "Tu documento aún está casi vacío. Cuéntanos tu idea o tu duda y el comité te ayuda a darle forma.", parrafo: -1, evidencia: "", comentario: "", herramienta: "idear", pregunta: "¿Sobre qué quieres investigar?", opciones: [] });
      st.pregunta = "¿Sobre qué quieres investigar?";
      pintar();
      decir(`${nombreDe("asesor")}. Tu documento aún está casi vacío. Cuéntanos tu idea o tu duda y el comité te ayuda a darle forma. ¿Sobre qué quieres investigar?`);
      return;
    }
    pintar();
    await ronda(consulta || "Revisen mi avance: díganme qué está bien, qué le falta y qué hago ahora.");
  }
  function reabrir() { if (st) pintar(); else return iniciar(); }

  /* ---------- Comandos de voz ---------- */
  function comando(n, original) {
    const tarea = (fn) => async () => { try { await fn(); } catch (e) { H().ui.mostrarError(e); } };
    if (/^((reune|reunir|convoca|convocar|llama|llamar|abre|abrir|inicia|iniciar|activa|quiero)( a| al| el| mi| a mi)? )?comite( de (asesores|tesis|asesoria))?$/.test(n)) return tarea(() => st ? reabrir() : iniciar());
    if (/^(vuelve|volver|regresa|regresar) al comite$/.test(n)) return tarea(reabrir);
    const m = String(original || n).match(/^\s*(?:preg[uú]ntale|preguntale|pregunta|consulta|cons[uú]ltale|dile)\s+al\s+comit[eé]\s+(.{4,})$/i);
    if (m) return tarea(() => iniciar(m[1].replace(/[.]+$/, "")));
    return null;
  }

  return { activo, iniciar, reabrir, recibir, cerrar, salir, comando, MIEMBROS, NIVEL_COMITE };
})();
