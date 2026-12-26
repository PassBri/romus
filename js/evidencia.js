/* Romus · Informe con evidencia y Voces de tu tesis.
   Ideas tomadas (reescritas, sin copiar código) del motor de informes de MiroFish (github.com/666ghj/MiroFish):
   - El informe se hace en dos fases: primero un plan de 2 a 5 apartados y luego cada apartado por separado.
   - Antes de escribir un apartado se parte la pregunta en subpreguntas y se buscan en el documento los párrafos
     que las responden; solo esos párrafos llegan a la IA.
   - Ninguna afirmación se queda sin su fragmento literal: lo que no se puede comprobar en el documento se descarta.
   - «Voces de tu tesis»: las personas y grupos que la investigación toca (participantes, institución, evaluador,
     financiador…) opinan sobre el proyecto desde su lugar. Son opiniones simuladas para anticipar objeciones,
     nunca datos ni sustituto del trabajo de campo, y lo dicen siempre en pantalla.
   Sigue la política del asesor (nivel, enfoque y modo Tutor/Coautor) a través de Inv._h.pedirHerramienta. */
window.Evidencia = (function () {
  const H = () => Inv._h;
  const tutor = () => Inv.modoTutor ? Inv.modoTutor() : true;

  /* ---------- Búsqueda local de párrafos (sin IA) ---------- */
  const VACIAS = new Set("para como sobre entre desde hasta donde cuando cual cuales este esta estos estas cada todo toda todos todas tiene tienen puede pueden debe deben mismo misma otro otra otros otras porque aunque tambien además ademas segun según durante mediante trabajo documento tesis apartado capitulo capítulo".split(" "));
  const raiz = (w) => w.slice(0, 6);
  function palabras(t) { return Array.from(new Set(H().norm(t).replace(/[^a-zñ0-9 ]/g, " ").split(" ").filter(w => w.length >= 5 && !VACIAS.has(w)).map(raiz))); }

  /** Párrafos que mejor responden a un conjunto de consultas: puntaje por raíces compartidas, con un pequeño
      premio a los párrafos que están bajo un título que también coincide. Devuelve los índices en orden del documento. */
  function buscarParrafos(parrafos, consultas, max) {
    const claves = consultas.map(palabras).filter(c => c.length);
    if (!claves.length) return [];
    let titulo = [];
    const puntos = [];
    parrafos.forEach(p => {
      const t = p.texto.trim(); if (!t) return;
      const mias = palabras(t);
      if (Doc.esTitulo(p.estilo)) { titulo = mias; return; }
      let s = 0;
      claves.forEach(c => {
        const n = c.filter(w => mias.includes(w)).length;
        if (n) s += n / c.length + (n >= 2 ? 0.5 : 0);
        if (c.some(w => titulo.includes(w))) s += 0.3;
      });
      if (s > 0) puntos.push({ i: p.i, s });
    });
    return puntos.sort((a, b) => b.s - a.s).slice(0, max || 14).map(x => x.i).sort((a, b) => a - b);
  }
  function lineas(parrafos, indices) {
    const por = new Map(parrafos.map(p => [p.i, p]));
    return indices.map(i => por.get(i)).filter(Boolean).map(p => `[${p.i}] ${p.texto.trim()}`).join("\n");
  }
  function esquemaDe(parrafos) {
    return parrafos.filter(p => Doc.esTitulo(p.estilo) && p.texto.trim()).map(p => `[${p.i}] ${p.texto.trim()}`).join("\n") || "(sin títulos)";
  }

  /* =====================================================================
     1. Informe de avance con evidencia
     ===================================================================== */
  const VALORES = { fortaleza: ["si", "Fortaleza"], debilidad: ["no", "Debilidad"], vacio: ["no", "Vacío"] };

  async function informe() {
    const { documentoNumerado, pedirHerramienta, tarjeta, el, etiqueta, verificar, irA, registrar, ui } = H();
    const doc = await documentoNumerado();
    const llenos = doc.parrafos.filter(p => p.texto.trim());
    if (llenos.length < 8) throw new Error("El informe con evidencia necesita algo de texto: escribe al menos el planteamiento y los objetivos.");
    const n = Inv.nivel(), e = Inv.enfoque();

    // Fase 1: el plan del informe.
    ui.ocupar(true, "Planeando el informe…");
    const plan = await pedirHerramienta("plan_informe", "Plan del informe de avance: apartados y qué buscar para cada uno.",
      { type: "object", properties: {
        titulo: { type: "string", description: "Título del informe (máx. 12 palabras)" },
        resumen: { type: "string", description: "En una frase, el estado general del proyecto según lo escrito" },
        apartados: { type: "array", items: { type: "object", properties: {
          titulo: { type: "string", description: "Nombre del apartado del informe" },
          pregunta: { type: "string", description: "La pregunta evaluativa que responde este apartado" },
          consultas: { type: "array", items: { type: "string" }, description: "3 a 5 subpreguntas concretas (quién, qué, cómo, con qué, dónde se responde) para buscar en el documento" }
        }, required: ["titulo", "pregunta", "consultas"] }, description: "2 a 5 apartados, sin subapartados" }
      }, required: ["titulo", "apartados"] },
      `Vas a preparar un informe de avance del proyecto para su director o comité. Primero planea: elige de 2 a 5 apartados que, según el nivel ${n.nombre} (${n.producto}) y el enfoque ${e.nombre.toLowerCase()}, mejor muestren qué está sólido y qué falta. Para cada apartado escribe la pregunta evaluativa y de 3 a 5 subpreguntas concretas con las que buscaremos en el documento.

Títulos del documento:
${esquemaDe(doc.parrafos)}

DOCUMENTO:
${doc.texto}`);
    let apartados = (plan.apartados || []).filter(a => a.titulo).slice(0, 5);
    if (apartados.length < 2) apartados = [
      { titulo: "Planteamiento y objetivos", pregunta: "¿El problema, la pregunta y los objetivos están claros y alineados?", consultas: ["problema de investigación", "pregunta de investigación", "objetivo general y específicos"] },
      { titulo: "Método", pregunta: "¿El método responde a los objetivos?", consultas: ["diseño y enfoque", "población y muestra", "instrumentos y análisis"] },
      { titulo: "Resultados y cierre", pregunta: "¿Qué se ha encontrado y qué falta?", consultas: ["resultados", "discusión", "conclusiones"] }
    ];

    // Fase 2: cada apartado con su propia búsqueda y evidencia literal.
    const hechos = [];
    let usadas = [];
    for (let k = 0; k < apartados.length; k++) {
      const a = apartados[k];
      ui.ocupar(true, `Informe: apartado ${k + 1} de ${apartados.length}…`);
      const consultas = [a.pregunta].concat(a.consultas || []).filter(Boolean).slice(0, 6);
      const indices = buscarParrafos(doc.parrafos, consultas, 16);
      const fuente = indices.length ? lineas(doc.parrafos, indices) : "(No encontré párrafos que respondan estas subpreguntas.)";
      const previos = hechos.map(h => `- ${h.titulo}: ${h.sintesis}`).join("\n");
      const d = await pedirHerramienta("apartado_informe", `Apartado «${a.titulo}» del informe de avance.`,
        { type: "object", properties: {
          afirmaciones: { type: "array", items: { type: "object", properties: {
            texto: { type: "string", description: "Lo que afirmas sobre el proyecto, una frase" },
            valoracion: { type: "string", enum: ["fortaleza", "debilidad", "vacio"], description: "vacio = algo que debería estar y no aparece en los párrafos encontrados" },
            evidencia: { type: "string", description: "Fragmento LITERAL de los párrafos encontrados (máx. 25 palabras). Obligatorio salvo en «vacio»." }
          }, required: ["texto", "valoracion"] }, description: "3 a 6 afirmaciones" },
          sintesis: { type: "string", description: "Conclusión del apartado en 2 frases, solo con lo que respaldan las afirmaciones" },
          siguiente_paso: { type: "string", description: tutor() ? "Qué debería revisar o decidir el estudiante (sin redactarlo por él)" : "El siguiente paso concreto" }
        }, required: ["afirmaciones", "sintesis"] },
        `Escribe el apartado «${a.titulo}» del informe «${plan.titulo || "Informe de avance"}».
Pregunta del apartado: ${a.pregunta}
Subpreguntas: ${(a.consultas || []).join(" · ")}

Reglas:
1. Usa SOLO los párrafos encontrados de abajo. No uses tu conocimiento para afirmar cosas del proyecto.
2. Cada fortaleza o debilidad lleva su fragmento literal. Si algo debería estar y no aparece, márcalo como «vacio» (sin evidencia).
3. No repitas lo que ya dijeron los apartados anteriores.
${previos ? "\nApartados anteriores:\n" + previos + "\n" : ""}
PÁRRAFOS ENCONTRADOS (número entre corchetes):
${fuente}`);
      let descartadas = 0;
      const afirm = (d.afirmaciones || []).map(x => {
        const i = x.evidencia ? verificar(x.evidencia, doc.parrafos) : -1;
        const val = VALORES[x.valoracion] ? x.valoracion : "debilidad";
        if (val !== "vacio" && i < 0) { descartadas++; return null; }
        return { texto: String(x.texto || "").trim(), valoracion: val, evidencia: i >= 0 ? x.evidencia : "", parrafo: i };
      }).filter(x => x && x.texto);
      usadas = usadas.concat(indices);
      hechos.push({ titulo: a.titulo, pregunta: a.pregunta, afirmaciones: afirm, descartadas, sintesis: String(d.sintesis || "").trim(), siguiente: String(d.siguiente_paso || "").trim() });
    }

    // Presentación.
    const comprobadas = hechos.reduce((s, h) => s + h.afirmaciones.filter(x => x.parrafo >= 0).length, 0);
    const descartadas = hechos.reduce((s, h) => s + h.descartadas, 0);
    const consultados = new Set(usadas).size;
    registrar("Informe con evidencia", `${hechos.length} apartados · ${comprobadas} afirmaciones comprobadas`, "modelo");

    const c = el("div", "inv-cuerpo");
    c.appendChild(etiqueta("modelo", "cada afirmación, comprobada en tu documento"));
    c.appendChild(el("p", "guia-resumen", (plan.resumen ? plan.resumen + " " : "") + `${comprobadas} afirmaciones con su fragmento en el documento${descartadas ? `; descarté ${descartadas} que la IA no pudo respaldar` : ""}. Consulté ${consultados} párrafos.`));
    hechos.forEach((h, k) => {
      const caja = el("div", "prioridad");
      caja.appendChild(el("b", "", `${k + 1}. ${h.titulo}`));
      caja.appendChild(el("small", "av-nota", h.pregunta));
      const ul = el("ul", "traza");
      h.afirmaciones.forEach(x => {
        const [cls, nombre] = VALORES[x.valoracion];
        const li = el("li", cls);
        li.appendChild(el("span", "", `${nombre}: ${x.texto}`));
        if (x.parrafo >= 0) { const b = el("button", "enlace-sutil", "Ver"); b.title = "«" + x.evidencia + "»"; b.onclick = () => irA(x.parrafo); li.appendChild(b); }
        ul.appendChild(li);
      });
      if (!h.afirmaciones.length) ul.appendChild(el("li", "no", "No encontré en el documento evidencia suficiente para este apartado."));
      caja.appendChild(ul);
      if (h.sintesis) caja.appendChild(el("small", "av-nota", h.sintesis));
      if (h.siguiente) caja.appendChild(el("small", "av-nota", (tutor() ? "Para revisar: " : "Siguiente paso: ") + h.siguiente));
      c.appendChild(caja);
    });
    const bloques = () => {
      const b = [{ t: "titulo", texto: plan.titulo || "Informe de avance" },
        { texto: `Nivel: ${n.nombre} · Enfoque: ${e.nombre} · Fecha: ${new Date().toLocaleDateString("es-CO")}` }];
      if (plan.resumen) b.push({ texto: plan.resumen });
      hechos.forEach((h, k) => {
        b.push({ t: "h1", texto: `${k + 1}. ${h.titulo}` });
        b.push({ texto: h.pregunta, cursiva: true });
        b.push({ t: "lista", items: h.afirmaciones.map(x => `${VALORES[x.valoracion][1]}: ${x.texto}${x.evidencia ? ` (evidencia: «${x.evidencia}»)` : ""}`) });
        if (h.sintesis) b.push({ texto: h.sintesis });
        if (h.siguiente) b.push({ texto: (tutor() ? "Para revisar: " : "Siguiente paso: ") + h.siguiente });
      });
      b.push({ texto: "Informe preparado con Romus. Cada afirmación cita un fragmento literal del documento; lo que la IA no pudo respaldar se descartó.", cursiva: true, tam: 10 });
      return b;
    };
    if (window.Docx) c.appendChild(Docx.botones(bloques, "Informe de avance.docx", { fuente: "Times New Roman", tam: 12 }, "Abrir el informe en Word"));
    tarjeta(plan.titulo || "Informe de avance", c);
    ui.hablar(`Informe listo: ${hechos.length} apartados y ${comprobadas} afirmaciones comprobadas en tu documento.`);
  }

  /* =====================================================================
     2. Voces de tu tesis: partes interesadas simuladas
     ===================================================================== */
  const POSTURAS = { aliada: "cian", esceptica: "oro", neutral: "magenta", experta: "acento" };
  let voz = null; // { personas, hilo: [{pregunta, respuestas, contraste, revisar}] }

  async function personasDe(doc) {
    const n = Inv.nivel();
    const extra = n.id === "posdoctorado" ? " Incluye un evaluador de convocatoria o financiador." : n.id === "especializacion" ? " Incluye a quien decide en la organización donde se aplica la intervención." : "";
    const d = await H().pedirHerramienta("partes_interesadas", "Personas o grupos a los que esta investigación toca.",
      { type: "object", properties: {
        personas: { type: "array", items: { type: "object", properties: {
          id: { type: "string", description: "Identificador corto en minúsculas" },
          nombre: { type: "string", description: "Nombre de PAPEL, nunca el de una persona real (ej.: «Docente de aula», «Madre de familia», «Comité de ética»)" },
          papel: { type: "string", description: "Quién es y por qué le importa este proyecto, una frase" },
          postura: { type: "string", enum: Object.keys(POSTURAS), description: "Cómo tiende a mirar el proyecto" },
          evidencia: { type: "string", description: "Fragmento LITERAL del documento donde aparece o se le afecta (máx. 20 palabras), o vacío" }
        }, required: ["id", "nombre", "papel", "postura"] }, description: "4 a 6 voces variadas: al menos una aliada, una escéptica y una experta" }
      }, required: ["personas"] },
      `Identifica las personas o grupos que esta investigación estudia, afecta, evalúa o financia. Deben salir del documento (participantes, institución, comunidad) más los evaluadores naturales del nivel ${n.nombre}.${extra} Usa nombres de papel, nunca nombres propios.

DOCUMENTO:
${doc.texto}`);
    const vistos = new Set();
    return (d.personas || []).filter(p => p.nombre && !vistos.has(p.id) && vistos.add(p.id)).slice(0, 6).map(p => {
      const i = p.evidencia ? H().verificar(p.evidencia, doc.parrafos) : -1;
      return { id: String(p.id), nombre: String(p.nombre).trim(), papel: String(p.papel || "").trim(), postura: POSTURAS[p.postura] ? p.postura : "neutral", parrafo: i };
    });
  }

  async function preguntarVoces(pregunta) {
    const { documentoNumerado, pedirHerramienta, verificar, registrar, ui } = H();
    ui.ocupar(true, "Escuchando a las voces de tu tesis…");
    const doc = await documentoNumerado();
    if (!voz || !voz.personas.length) voz = { personas: await personasDe(doc), hilo: [] };
    if (!voz.personas.length) throw new Error("No encontré a quién afecta tu investigación. Escribe primero el problema y la población.");
    const ids = voz.personas.map(p => p.id);
    const consultas = [pregunta].concat(voz.personas.map(p => p.papel));
    const indices = buscarParrafos(doc.parrafos, consultas, 18);
    const d = await pedirHerramienta("voces_tesis", "Qué responden las partes interesadas a la pregunta del estudiante.",
      { type: "object", properties: {
        respuestas: { type: "array", items: { type: "object", properties: {
          persona: { type: "string", enum: ids },
          respuesta: { type: "string", description: "Lo que diría desde su lugar, en primera persona, máximo 60 palabras, sin markdown" },
          evidencia: { type: "string", description: "Fragmento LITERAL del documento al que reacciona (máx. 20 palabras), o vacío" }
        }, required: ["persona", "respuesta"] }, description: "3 voces que de verdad difieran entre sí" },
        contraste: { type: "string", description: "En qué coinciden y en qué chocan, una o dos frases" },
        revisar: { type: "string", description: "Qué debería revisar el estudiante en su tesis a partir de esto, una frase" }
      }, required: ["respuestas", "contraste"] },
      `Simula a las partes interesadas de esta investigación para que el estudiante anticipe objeciones. Cada voz habla desde su papel y sus intereses, con realismo y respeto, sin caricaturas. Elige las 3 voces más distintas para esta pregunta. No inventes datos ni cifras: reacciona a lo que dice el documento.

Voces disponibles:
${voz.personas.map(p => `- ${p.id}: ${p.nombre} (${p.postura}). ${p.papel}`).join("\n")}
${voz.hilo.length ? "\nYa se preguntó: " + voz.hilo.map(h => "«" + h.pregunta + "»").join(", ") + ". No repitas lo dicho." : ""}

Pregunta del estudiante: «${pregunta}»

Párrafos del documento que tocan el tema:
${lineas(doc.parrafos, indices) || "(ninguno)"}

Títulos del documento:
${esquemaDe(doc.parrafos)}`);
    const vistos = new Set();
    const respuestas = (d.respuestas || []).filter(r => ids.includes(r.persona) && !vistos.has(r.persona) && vistos.add(r.persona)).slice(0, 3).map(r => {
      const i = r.evidencia ? verificar(r.evidencia, doc.parrafos) : -1;
      return { persona: r.persona, texto: String(r.respuesta || "").trim(), evidencia: i >= 0 ? r.evidencia : "", parrafo: i };
    });
    voz.hilo.push({ pregunta, respuestas, contraste: String(d.contraste || "").trim(), revisar: String(d.revisar || "").trim() });
    registrar("Voces de tu tesis", pregunta.slice(0, 80), "modelo");
    pintarVoces();
    const p1 = respuestas[0] && voz.personas.find(p => p.id === respuestas[0].persona);
    if (p1) ui.hablar(`${p1.nombre}. ${respuestas[0].texto}`);
  }

  function pintarVoces() {
    const { tarjeta, el, etiqueta, irA } = H();
    const c = el("div", "inv-cuerpo comite");
    c.appendChild(etiqueta("modelo", "opiniones simuladas"));
    c.appendChild(el("p", "inv-nota", "Simulación para anticipar objeciones: no son datos, no reemplazan entrevistas reales ni el trabajo de campo, y no deben citarse en la tesis."));
    const cab = el("div", "comite-miembros");
    voz.personas.forEach(p => { const s = el("span", "comite-chip c-" + POSTURAS[p.postura], p.nombre); s.title = p.papel; cab.appendChild(s); });
    c.appendChild(cab);
    const hilo = el("div", "comite-hilo");
    voz.hilo.forEach(h => {
      hilo.appendChild(el("div", "comite-turno usuario", h.pregunta));
      h.respuestas.forEach(r => {
        const p = voz.personas.find(x => x.id === r.persona) || { nombre: r.persona, postura: "neutral", papel: "" };
        const b = el("div", "comite-turno c-" + POSTURAS[p.postura]);
        b.appendChild(el("b", "", p.nombre));
        b.appendChild(el("span", "", r.texto));
        if (r.parrafo >= 0) { const pie = el("div", "comite-pie"); const ir = el("button", "enlace-sutil", "Ver a qué reacciona"); ir.onclick = () => irA(r.parrafo); pie.appendChild(ir); b.appendChild(pie); }
        hilo.appendChild(b);
      });
      if (h.contraste || h.revisar) {
        const s = el("div", "prioridad");
        if (h.contraste) s.appendChild(el("small", "av-nota", "Coinciden y chocan: " + h.contraste));
        if (h.revisar) s.appendChild(el("small", "av-nota", "Para tu tesis: " + h.revisar));
        hilo.appendChild(s);
      }
    });
    c.appendChild(hilo);
    const fila = el("div", "comite-entrada");
    const inp = el("input"); inp.type = "text"; inp.placeholder = "Pregúntales algo (ej.: ¿qué les preocupa del instrumento?)"; inp.setAttribute("aria-label", "Pregunta para las voces de tu tesis");
    const b = el("button", "boton primario", "Preguntar");
    const ir = () => { const v = inp.value.trim(); if (v) H().ejecutar(() => preguntarVoces(v)); };
    b.onclick = ir; inp.onkeydown = (e) => { if (e.key === "Enter") ir(); };
    fila.append(inp, b); c.appendChild(fila);
    const acc = el("div", "inv-acciones");
    const ult = voz.hilo[voz.hilo.length - 1];
    if (ult && window.Comite) {
      const bc = el("button", "boton secundario", "Llevar esto al comité");
      bc.onclick = () => H().ejecutar(() => Comite.iniciar(`Las partes interesadas de mi tesis plantean esto: ${ult.contraste} ${ult.revisar ? "Debería revisar: " + ult.revisar : ""} ¿Qué me recomiendan?`));
      acc.appendChild(bc);
    }
    const bn = el("button", "enlace-sutil", "Volver a identificar las voces"); bn.onclick = () => { voz = null; abrirVoces(); };
    acc.appendChild(bn); c.appendChild(acc);
    tarjeta("Voces de tu tesis", c);
    hilo.scrollTop = hilo.scrollHeight;
  }

  function abrirVoces(pregunta) {
    if (pregunta) return H().ejecutar(() => preguntarVoces(pregunta));
    if (voz && voz.hilo.length) return pintarVoces();
    const { tarjeta, el } = H();
    const c = el("div", "inv-cuerpo");
    c.appendChild(el("p", "guia-resumen", "Romus identifica a quiénes toca tu investigación (participantes, institución, evaluadores…) y les hace tu pregunta. Responden desde su lugar para que anticipes objeciones antes de la sustentación o del trabajo de campo."));
    c.appendChild(el("p", "inv-nota", "Son opiniones simuladas: sirven para pensar, no son datos."));
    const ops = el("div", "inv-acciones");
    ["¿Qué les preocupa de este proyecto?", "¿Participarían? ¿Qué los haría desconfiar?", "¿Les parece útil lo que propongo?"].forEach(q => { const b = el("button", "boton secundario", q); b.onclick = () => H().ejecutar(() => preguntarVoces(q)); ops.appendChild(b); });
    c.appendChild(ops);
    const fila = el("div", "comite-entrada");
    const inp = el("input"); inp.type = "text"; inp.placeholder = "O escribe tu pregunta"; inp.setAttribute("aria-label", "Pregunta para las voces de tu tesis");
    const b = el("button", "boton primario", "Preguntar");
    const ir = () => { const v = inp.value.trim(); if (v) H().ejecutar(() => preguntarVoces(v)); };
    b.onclick = ir; inp.onkeydown = (e) => { if (e.key === "Enter") ir(); };
    fila.append(inp, b); c.appendChild(fila);
    tarjeta("Voces de tu tesis", c);
  }

  /* ---------- Comandos de voz ---------- */
  function comando(n, original) {
    if (/^(haz|hazme|dame|genera|prepara)?( el| un| mi)? ?informe (de avance|con evidencia)/.test(n) || /^informe (de avance|con evidencia)$/.test(n)) return () => H().ejecutar(informe);
    if (/(voces de (mi|la) tesis|partes interesadas|stakeholders)/.test(n)) return () => abrirVoces();
    const m = String(original || n).match(/^\s*preg[uú]ntale a las voces\s+(.{4,})$/i);
    if (m) return () => abrirVoces(m[1].replace(/[.]+$/, ""));
    return null;
  }

  return { informe, voces: abrirVoces, preguntarVoces, buscarParrafos, comando };
})();
