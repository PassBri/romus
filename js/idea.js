/* Romus · Taller de la idea (método Kuetz).
   Lo que comparten las tesis que cambiaron su campo (Shannon, Nash, de Broglie, Curie…): una sola idea que se dice
   en una frase, distinta de lo publicado y que se puede poner a prueba. Este taller no escribe esa idea por ti:
   la somete a prueba hasta que resista.
   1. Escribes tu tesis en una frase: «Después de mi trabajo se sabrá que…».
   2. Romus busca en OpenAlex los trabajos más cercanos (obras reales, con su resumen).
   3. La IA juzga la frase con criterios fijos (una sola idea, precisa, distinta de lo publicado, refutable, útil
      y alineada con tu documento) y te devuelve una pregunta por cada criterio que no resiste.
   4. Reescribes y vuelves a probar. Las versiones quedan en «Mi proyecto»; cuando resiste, puedes guardarla
      como tesis central del proyecto o llevarla al Comité de asesores.
   Sigue la política del asesor (nivel, enfoque y modo Tutor/Coautor) a través de Inv._h.pedirHerramienta:
   en modo Tutor solo pregunta; en Coautor puede proponer reformulaciones como borrador. */
window.Idea = (function () {
  const H = () => Inv._h;
  const tutor = () => Inv.modoTutor ? Inv.modoTutor() : true;
  const OA = "https://api.openalex.org/works";
  const INICIO = "Después de mi trabajo se sabrá que ";

  const CRITERIOS = {
    una: ["Una sola idea", "La frase afirma una cosa, no varias unidas con «y»."],
    precisa: ["Precisa", "Dice qué, en quiénes y dónde, sin palabras vagas como «mejorar» o «analizar»."],
    nueva: ["Distinta de lo publicado", "Dice algo que los trabajos más cercanos no dicen ya."],
    refutable: ["Se puede poner a prueba", "Existe un resultado o un argumento que la desmentiría."],
    importa: ["Le importa a alguien", "Se sabe quién usaría el resultado y para qué."],
    alineada: ["Coincide con tu documento", "Tu pregunta y tus objetivos apuntan a esta misma idea."]
  };
  const ESTADOS = { resiste: ["si", "Resiste"], debil: ["no", "Débil"], falla: ["no", "No resiste"] };
  /** Lo que se exige como aporte en cada nivel (la frase de pregrado no tiene que ser inédita en el mundo). */
  const APORTE = {
    pregrado: "Basta un aporte claro en un contexto concreto (una institución, una población, una aplicación); no se exige novedad mundial.",
    especializacion: "El aporte es aplicado: una solución o una mejora medible en una organización o práctica concreta.",
    maestria: "Se exige un aporte al estado del arte: un contexto, una relación o un método poco estudiado, justificado frente a la literatura.",
    doctorado: "Se exige un aporte original al conocimiento: algo que los trabajos más cercanos no dicen, defendible ante expertos del campo.",
    posdoctorado: "Se exige un aporte original con impacto: que otros grupos puedan usar, financiar o transferir."
  };
  /** Cómo se refuta según el enfoque. */
  const REFUTAR = {
    cuantitativo: "qué resultado (dato, diferencia, correlación) probaría que la idea es falsa",
    cualitativo: "qué hallazgo en el campo obligaría a cambiar la interpretación",
    mixto: "qué dato o qué hallazgo obligaría a abandonar o cambiar la idea",
    teorico: "qué argumento, texto o contraejemplo la debilitaría"
  };

  /* ---------- Estado (vive en «Mi proyecto», que viaja con el .docx) ---------- */
  function leer() {
    try { const p = Asesor.proyecto(); return Object.assign({ frase: "", palabras: "", versiones: [] }, p.idea || {}); }
    catch (e) { return { frase: "", palabras: "", versiones: [] }; }
  }
  function guardar(cambios) {
    try { const p = Asesor.proyecto(); p.idea = Object.assign(leer(), cambios); Asesor.guardarProyecto(p); } catch (e) { /* sin proyecto */ }
  }

  /* ---------- Trabajos cercanos en OpenAlex ---------- */
  async function cercanas(consulta) {
    const params = new URLSearchParams({
      search: consulta, "per-page": "10",
      select: "id,doi,display_name,publication_year,authorships,primary_location,biblio,cited_by_count,type,abstract_inverted_index"
    });
    params.set("filter", "type:article|review|book-chapter|book|dissertation");
    const r = await Fuentes.pedir(OA + "?" + params.toString());
    if (!r.ok) throw new Error("OpenAlex respondió " + r.status);
    const j = await r.json();
    return (j.results || []).filter(w => w.display_name && (w.authorships || []).length);
  }
  async function palabrasClave(frase) {
    const d = await H().pedirHerramienta("palabras_clave", "Palabras clave en inglés para buscar los trabajos más cercanos a una idea.",
      { type: "object", properties: { consulta: { type: "string", description: "3 a 6 palabras clave en inglés, sin comillas ni operadores" } }, required: ["consulta"] },
      `Idea de investigación: «${frase}». Devuelve las palabras clave en inglés que mejor encuentran trabajos que estudien LO MISMO (mismo fenómeno y misma población), no el tema general.`);
    return String(d.consulta || "").trim();
  }

  /* =====================================================================
     Pantalla de inicio
     ===================================================================== */
  function abrir(frase) {
    if (frase) return H().ejecutar(() => probar(frase));
    const { tarjeta, el } = H();
    const st = leer();
    const c = el("div", "inv-cuerpo");
    c.appendChild(el("p", "guia-resumen", "Las tesis que cambiaron su campo se pueden decir en una frase. Escribe la tuya: qué sabrá el mundo después de tu trabajo que hoy no sabe. Romus la compara con los trabajos publicados más cercanos y la pone a prueba con seis criterios; tú la reescribes hasta que resista."));
    c.appendChild(el("p", "inv-nota", "Romus no escribe la idea por ti: te dice dónde flaquea y te pregunta. " + (Inv.nivel ? APORTE[Inv.nivel().id] || "" : "")));
    formulario(c, st.frase || INICIO, st.palabras);
    if (st.versiones.length) c.appendChild(historial(st.versiones));
    tarjeta("Taller de la idea", c);
  }

  function formulario(c, frase, palabras) {
    const { el } = H();
    const l = el("label", "campo-pro"); l.appendChild(el("span", "", "Tu tesis en una frase"));
    const ta = el("textarea"); ta.className = "ajuste"; ta.rows = 3; ta.value = frase || INICIO; ta.setAttribute("aria-label", "Tu tesis en una frase");
    l.appendChild(ta); c.appendChild(l);
    const l2 = el("label", "campo-pro"); l2.appendChild(el("span", "", "Palabras para buscar trabajos cercanos (opcional, mejor en inglés)"));
    const inp = el("input"); inp.type = "text"; inp.className = "ajuste"; inp.value = palabras || ""; inp.placeholder = "Si lo dejas vacío, Romus las propone"; inp.setAttribute("aria-label", "Palabras para buscar trabajos cercanos");
    l2.appendChild(inp); c.appendChild(l2);
    const acc = el("div", "inv-acciones");
    const b = el("button", "boton primario", "Poner a prueba");
    b.onclick = () => {
      const v = ta.value.trim();
      if (v.replace(INICIO.trim(), "").trim().length < 15) { ta.focus(); H().ui.hablar("Completa la frase: qué se sabrá después de tu trabajo."); return; }
      H().ejecutar(() => probar(v, inp.value.trim()));
    };
    acc.appendChild(b); c.appendChild(acc);
    setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 50);
    return ta;
  }

  function historial(versiones) {
    const { el } = H();
    const d = el("details", "inv-cobertura");
    d.appendChild(el("summary", "", `Versiones anteriores (${versiones.length})`));
    const ol = el("ol", "guia-puntos");
    versiones.slice().reverse().forEach(v => ol.appendChild(el("li", "", `${v.frase} · ${v.resisten} de ${v.total} criterios (${String(v.fecha).slice(0, 10)})`)));
    d.appendChild(ol);
    return d;
  }

  /* =====================================================================
     La prueba
     ===================================================================== */
  async function probar(frase, palabras) {
    const { documentoNumerado, pedirHerramienta, verificar, apa, registrar, PRIORIDAD } = H();
    const ui = H().ui;
    frase = String(frase || "").trim();
    if (frase.length < 20) throw new Error("Escribe tu idea en una frase completa: «Después de mi trabajo se sabrá que…».");
    const n = Inv.nivel(), e = Inv.enfoque();

    // 1. Los trabajos más cercanos (si OpenAlex no responde, se sigue sin ellos y se dice).
    let obras = [], errorOA = "";
    try {
      ui.ocupar(true, "Buscando los trabajos más cercanos…");
      if (!palabras) palabras = await palabrasClave(frase);
      obras = palabras ? await cercanas(palabras) : [];
    } catch (err) { errorOA = err && err.message ? err.message : "sin conexión"; }
    const lista = obras.map((w, k) => {
      const res = Inv._resumenDe ? Inv._resumenDe(w.abstract_inverted_index).slice(0, 500) : "";
      return `[${k + 1}] ${w.display_name} (${w.publication_year}; ${w.cited_by_count} citas). ${res ? "Resumen: " + res : "SIN RESUMEN: solo puedes juzgarla por el título."}`;
    }).join("\n");

    // 2. Lo que dice el documento (si ya hay texto).
    let doc = null;
    try { doc = await documentoNumerado(PRIORIDAD.planteamiento); } catch (err) { doc = null; }
    const conDoc = !!(doc && doc.parrafos.filter(p => p.texto.trim()).length >= 4);
    const ids = Object.keys(CRITERIOS).filter(id => id !== "alineada" || conDoc);
    const enf = /cualitativo/.test(e.id) ? "cualitativo" : /mixto/.test(e.id) ? "mixto" : /teorico/.test(e.id) ? "teorico" : "cuantitativo";

    ui.ocupar(true, "Poniendo a prueba tu idea…");
    const props = {
      criterios: { type: "array", items: { type: "object", properties: {
        id: { type: "string", enum: ids },
        estado: { type: "string", enum: Object.keys(ESTADOS), description: "resiste = cumple sin reparos; debil = cumple a medias; falla = no cumple" },
        comentario: { type: "string", description: "Por qué, en una frase, refiriéndote a palabras concretas de la frase del estudiante" },
        pregunta: { type: "string", description: "Una pregunta socrática para que el estudiante repare este criterio (vacía si resiste)" },
        obras: { type: "array", items: { type: "integer" }, description: "Solo en «nueva»: números [n] de las obras que ya dicen algo parecido" },
        evidencia: { type: "string", description: "Solo en «alineada»: fragmento LITERAL del documento (máx. 25 palabras) que muestra la pregunta u objetivo, o vacío" }
      }, required: ["id", "estado", "comentario"] }, description: `Exactamente ${ids.length}, uno por criterio: ${ids.join(", ")}` },
      cercanas: { type: "array", items: { type: "object", properties: {
        obra: { type: "integer", description: "Número [n] de la obra" },
        ya_dice: { type: "string", description: "Lo que esa obra ya establece, en una frase" },
        diferencia: { type: "string", description: "Qué tendría que hacer distinta la idea del estudiante respecto a esta obra, en una frase" }
      }, required: ["obra", "ya_dice"] }, description: "Las 3 obras más parecidas a la idea (ninguna si no hay obras)" },
      siguiente: { type: "string", description: "La única pregunta que el estudiante debería trabajar ahora, la más importante" }
    };
    if (!tutor()) props.reformulaciones = { type: "array", items: { type: "string" }, description: "2 reformulaciones de la frase que resistirían mejor; borradores que el estudiante debe adaptar, sin inventar datos" };
    const d = await pedirHerramienta("prueba_idea", "Pone a prueba la idea central de una tesis con criterios fijos.",
      { type: "object", properties: props, required: ["criterios", "siguiente"] },
      `Eres un jurado exigente y justo. Pon a prueba la idea central de este trabajo de ${n.nombre} (${n.producto}), enfoque ${e.nombre.toLowerCase()}.

IDEA DEL ESTUDIANTE: «${frase}»

Criterios (juzga cada uno por separado):
${ids.map(id => `- ${id}: ${CRITERIOS[id][0]}. ${CRITERIOS[id][1]}`).join("\n")}

Reglas:
1. Para «nueva» usa SOLO las obras listadas. ${APORTE[n.id] || ""} Si no hay obras, marca «nueva» como «debil» y di que no pudiste compararla.
2. Para «refutable» pregunta ${REFUTAR[enf]}.
3. No reescribas la idea en los comentarios ni en las preguntas: el autor es el estudiante.
4. Sé concreto: cita palabras de la frase. Nada de elogios genéricos.

TRABAJOS MÁS CERCANOS EN OPENALEX${palabras ? " (búsqueda: " + palabras + ")" : ""}:
${lista || "(ninguno: " + (errorOA ? "OpenAlex no respondió" : "la búsqueda no dio resultados") + ")"}
${conDoc ? "\nPLANTEAMIENTO DEL DOCUMENTO:\n" + doc.texto : ""}`);

    // 3. Validar lo que devolvió la IA.
    const vistos = new Set();
    const criterios = (d.criterios || []).filter(x => ids.includes(x.id) && !vistos.has(x.id) && vistos.add(x.id)).map(x => {
      const nums = (x.obras || []).filter(k => k >= 1 && k <= obras.length);
      const i = x.evidencia && conDoc ? verificar(x.evidencia, doc.parrafos) : -1;
      return { id: x.id, estado: ESTADOS[x.estado] ? x.estado : "debil", comentario: String(x.comentario || "").trim(), pregunta: String(x.pregunta || "").trim(), obras: nums, parrafo: i };
    });
    // Un criterio que la IA olvidó no cuenta como superado.
    ids.filter(id => !vistos.has(id)).forEach(id => criterios.push({ id, estado: "debil", comentario: "La revisión no se pronunció sobre este criterio; revísalo tú.", pregunta: "", obras: [], parrafo: -1 }));
    criterios.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
    // Sin obras no se puede afirmar que la idea sea distinta de lo publicado.
    const nueva = criterios.find(x => x.id === "nueva");
    if (nueva && !obras.length && nueva.estado === "resiste") { nueva.estado = "debil"; nueva.comentario = "No pude compararla con trabajos publicados. " + nueva.comentario; }
    const cerca = (d.cercanas || []).filter(x => x.obra >= 1 && x.obra <= obras.length).slice(0, 3);
    const resisten = criterios.filter(x => x.estado === "resiste").length;

    const st = leer();
    const versiones = st.versiones.concat([{ fecha: new Date().toISOString(), frase, resisten, total: criterios.length }]).slice(-12);
    guardar({ frase, palabras: palabras || "", versiones });
    registrar("Taller de la idea", `${resisten}/${criterios.length} · ${frase}`, obras.length ? "fuente" : "modelo");

    pintar({ frase, palabras, obras, errorOA, criterios, cerca, resisten, siguiente: String(d.siguiente || "").trim(), reformulaciones: tutor() ? [] : (d.reformulaciones || []).filter(Boolean).slice(0, 2), versiones: st.versiones });
    ui.hablar(resisten === criterios.length
      ? "Tu idea resiste los seis criterios. Puedes guardarla como tesis central del proyecto."
      : `Tu idea resiste ${resisten} de ${criterios.length} criterios. ${String(d.siguiente || "").trim()}`);
  }

  /* =====================================================================
     Resultado
     ===================================================================== */
  function pintar(r) {
    const { tarjeta, el, etiqueta, irA, apa } = H();
    const c = el("div", "inv-cuerpo");
    c.appendChild(etiqueta(r.obras.length ? "fuente" : "modelo", r.obras.length ? "obras reales de OpenAlex; el juicio es de la IA" : "juicio de la IA, sin obras para comparar"));
    c.appendChild(el("p", "guia-resumen", `«${r.frase}»`));
    const todas = r.resisten === r.criterios.length;
    c.appendChild(el("p", "inv-nota", todas
      ? `Resiste los ${r.criterios.length} criterios. Antes de darla por buena, léela en voz alta a tu asesor: si la entiende a la primera, está lista.`
      : `Resiste ${r.resisten} de ${r.criterios.length} criterios. Trabaja primero la pregunta de abajo y vuelve a probar.`));
    if (r.siguiente && !todas) {
      const s = el("div", "prioridad");
      s.appendChild(el("b", "", "Lo más importante ahora"));
      s.appendChild(el("span", "", r.siguiente));
      c.appendChild(s);
    }

    const ul = el("ul", "traza");
    r.criterios.forEach(x => {
      const [cls, nombre] = ESTADOS[x.estado];
      const li = el("li", cls);
      const t = el("div", "idea-criterio");
      t.appendChild(el("span", "", `${nombre} · ${CRITERIOS[x.id][0]}: ${x.comentario}`));
      if (x.pregunta && x.estado !== "resiste") t.appendChild(el("small", "", "Piénsalo: " + x.pregunta));
      if (x.obras.length) t.appendChild(el("small", "", "Ya se parece a: " + x.obras.map(k => { const a = apa(r.obras[k - 1]); return a.cita || r.obras[k - 1].display_name; }).join("; ")));
      li.appendChild(t);
      if (x.parrafo >= 0) { const b = el("button", "enlace-sutil", "Ver"); b.onclick = () => irA(x.parrafo); li.appendChild(b); }
      ul.appendChild(li);
    });
    c.appendChild(ul);

    if (r.cerca.length) {
      c.appendChild(el("div", "inv-sub", "Los trabajos más cercanos a tu idea"));
      r.cerca.forEach(x => {
        const w = r.obras[x.obra - 1]; const a = apa(w);
        const caja = el("div", "prioridad");
        caja.appendChild(el("b", "", a.texto || w.display_name));
        caja.appendChild(el("span", "", "Ya dice: " + x.ya_dice));
        if (x.diferencia) caja.appendChild(el("small", "av-nota", "Para distinguirte: " + x.diferencia));
        c.appendChild(caja);
      });
      c.appendChild(el("p", "inv-nota", "Lee al menos el resumen completo de estas obras antes de afirmar que tu idea es nueva."));
    } else {
      c.appendChild(el("p", "inv-nota", r.errorOA
        ? `No pude consultar OpenAlex (${r.errorOA}), así que no comparé tu idea con trabajos publicados. Vuelve a probar con conexión.`
        : "No encontré trabajos cercanos con esas palabras. Prueba otras, idealmente en inglés: que no aparezcan no prueba que tu idea sea nueva."));
    }

    if (r.reformulaciones.length) {
      c.appendChild(el("div", "inv-sub", "Borradores para inspirarte (modo Coautor)"));
      const ol = el("ol", "guia-puntos");
      r.reformulaciones.forEach(t => ol.appendChild(el("li", "", t)));
      c.appendChild(ol);
      c.appendChild(el("p", "inv-nota", "Son borradores: adáptalos con tus palabras y tus datos."));
    }

    c.appendChild(el("div", "inv-sub", "Reescribe y vuelve a probar"));
    formulario(c, r.frase, r.palabras);

    const acc = el("div", "inv-acciones");
    if (todas) {
      const bg = el("button", "boton secundario", "Guardar como tesis central del proyecto");
      bg.onclick = () => {
        try {
          const p = Asesor.proyecto();
          const texto = "Tesis central: " + r.frase;
          if (!(p.decisiones || []).some(x => x.texto === texto)) p.decisiones = (p.decisiones || []).concat([{ fecha: new Date().toISOString().slice(0, 10), texto: texto.slice(0, 240) }]).slice(-25);
          Asesor.guardarProyecto(p);
          H().ui.confirmar("Guardé tu tesis central en las decisiones del proyecto.");
        } catch (e) { H().ui.hablar("No pude guardar en Mi proyecto."); }
      };
      acc.appendChild(bg);
    }
    if (window.Comite) {
      const bc = el("button", "boton secundario", "Llevar mi idea al comité");
      bc.onclick = () => H().ejecutar(() => Comite.iniciar(`Esta es la idea central de mi tesis: «${r.frase}». ¿Es original y defendible? ¿Qué la debilita?`));
      acc.appendChild(bc);
    }
    c.appendChild(acc);
    if (r.versiones.length) c.appendChild(historial(r.versiones));
    tarjeta("Taller de la idea", c);
  }

  /* ---------- Comandos de voz ---------- */
  function comando(n, original) {
    if (/taller de (la|mi) idea/.test(n) || /^(pon|poner|someter?) a prueba (mi|la) idea$/.test(n) || /^(prueba|probar) mi idea$/.test(n)) return () => abrir();
    const m = String(original || n).match(/^\s*(?:pon a prueba|prueba)\s+(?:mi idea|la idea)\s*[:,]\s*(.{20,})$/i);
    if (m) return () => abrir(m[1].replace(/[.]+$/, ""));
    return null;
  }

  return { abrir, probar, comando, CRITERIOS };
})();
