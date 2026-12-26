/* VozDoc IA — conexión con la API de Claude (Anthropic) y definición de herramientas. */
window.IA = (function () {

  const ESTILOS_RESPUESTA = {
    natural: "Estilo pedido: natural y cálido, como una conversación con un colega experto. Respuestas habladas de unas 2 a 4 frases, salvo que pidan más.",
    profesional: "Estilo pedido: profesional y preciso, con vocabulario formal y tono sobrio, como un editor académico. Respuestas habladas de unas 2 a 4 frases, salvo que pidan más.",
    breve: "Estilo pedido: muy breve. Responde con una o dos frases como máximo; nada de explicaciones que no se pidieron.",
    detallado: "Estilo pedido: detallado y didáctico. Explica con ejemplos cuando ayuden; respuestas habladas de hasta unas 180 palabras."
  };

  function estiloUsuario() {
    const c = (window.Config && Config.get()) || {};
    let t = "\n\n" + (ESTILOS_RESPUESTA[c.estiloRespuesta] || ESTILOS_RESPUESTA.natural);
    const extra = (c.instrucciones || "").trim();
    if (extra) t += "\n\nINSTRUCCIONES PERSONALES DEL USUARIO (síguelas siempre, salvo que contradigan una orden concreta):\n" + extra;
    try { if (window.Inv && Inv.politica) t += "\n\n" + Inv.politica(); } catch (e) { /* sin módulo de investigación */ }
    return t;
  }

  const SISTEMA_CORRECTOR = `Eres un corrector profesional de textos. Revisas documentos en español según la norma de la RAE y la ASALE (y documentos en otros idiomas según su propia norma).

Recibirás párrafos numerados como [n]. Devuelve, con la herramienta "aplicar_correcciones", cada error encontrado:
- parrafo: el número del párrafo.
- original: copia literal EXACTA del fragmento con error, tal como aparece (mismas tildes, mayúsculas y signos). Lo más corto posible, pero que aparezca una sola vez dentro del párrafo (añade palabras vecinas si hace falta). Máximo 200 caracteres. Nunca incluyas saltos de línea.
- correccion: el texto que debe reemplazar exactamente al fragmento original.
- motivo: explicación muy breve en español (por ejemplo: "tilde diacrítica", "concordancia de número", "coma antes de pero").

Reglas:
- No corrijas nombres propios, citas textuales, referencias bibliográficas, URL, código ni términos técnicos válidos.
- No reescribas lo que ya está correcto ni cambies el sentido.
- Si no hay errores, devuelve la lista vacía.`;

  const NIVELES = {
    ortografia: "Nivel de revisión: solo errores objetivos de ortografía, tildes, puntuación, mayúsculas, concordancia y gramática.",
    estilo: "Nivel de revisión: errores objetivos y además mejoras de estilo y claridad (redundancias, muletillas, frases confusas), sin cambiar el sentido ni el registro del autor."
  };

  const esquemaCorreccion = {
    type: "object",
    properties: {
      parrafo: { type: "integer" },
      original: { type: "string" },
      correccion: { type: "string" },
      motivo: { type: "string" }
    },
    required: ["parrafo", "original", "correccion", "motivo"]
  };

  const CORREGIR = {
    name: "aplicar_correcciones",
    description: "Aplica reemplazos puntuales dentro de párrafos concretos conservando el formato.",
    input_schema: { type: "object", properties: { correcciones: { type: "array", items: esquemaCorreccion }, resumen: { type: "string" } }, required: ["correcciones"] }
  };

  /* ===================== Respuestas de herramientas: validar y reparar ===================== */
  /** Ajusta los datos de una herramienta a su esquema: corrige tipos, descarta elementos inválidos
      y devuelve qué campos obligatorios faltan. Así un modelo descuidado no rompe a Romus. */
  function ajustarAEsquema(datos, esquema, ruta) {
    const faltan = [];
    const ajustar = (v, e, r, item) => {
      if (!e) return v;
      const tipo = e.type;
      if (tipo === "object") {
        if (!v || typeof v !== "object" || Array.isArray(v)) return undefined;
        const o = {};
        Object.keys(v).forEach(k => { o[k] = v[k]; });
        Object.entries(e.properties || {}).forEach(([k, sub]) => {
          const x = ajustar(v[k], sub, r ? r + "." + k : k, item);
          if (x === undefined) delete o[k]; else o[k] = x;
        });
        for (const k of e.required || []) {
          const x = o[k];
          // Dentro de una lista, un texto vacío es válido (p. ej., «sugerencia» de un eslabón coherente);
          // en el nivel superior, un texto obligatorio vacío cuenta como faltante.
          if (x === undefined || x === null || (!item && typeof x === "string" && !x.trim())) { faltan.push(r ? r + "." + k : k); }
        }
        return o;
      }
      if (tipo === "array") {
        let a = v;
        if (a == null) return undefined;
        if (!Array.isArray(a)) a = (typeof a === "string" && (!e.items || e.items.type === "string")) ? a.split(/\n+/).map(x => x.replace(/^\s*[-•*\d.)]+\s*/, "").trim()).filter(Boolean) : [];
        if (!e.items) return a;
        const antes = faltan.length;
        const sal = [];
        a.forEach(x => {
          const marca = faltan.length;
          const y = ajustar(x, e.items, null, true);
          const incompleto = faltan.length > marca;
          faltan.length = marca; // un elemento incompleto se descarta, no hace fallar todo
          if (y !== undefined && !incompleto) sal.push(y);
        });
        faltan.length = antes;
        return sal;
      }
      if (tipo === "string") { if (v == null) return undefined; if (typeof v === "string") return v; if (typeof v === "number" || typeof v === "boolean") return String(v); if (Array.isArray(v)) return v.filter(x => typeof x === "string" || typeof x === "number").join("\n"); return undefined; }
      if (tipo === "number" || tipo === "integer") { const n = typeof v === "number" ? v : Number(String(v == null ? "" : v).replace(",", ".")); if (!isFinite(n)) return undefined; return tipo === "integer" ? Math.round(n) : n; }
      if (tipo === "boolean") { if (typeof v === "boolean") return v; if (v === "true" || v === "si" || v === "sí") return true; if (v === "false" || v === "no") return false; return undefined; }
      return v;
    };
    const d = ajustar(datos, esquema, ruta || "");
    if (d === undefined) return { datos: {}, faltan: (esquema.required || []).slice() };
    return { datos: d, faltan };
  }

  /** Pide a la IA una herramienta concreta; reintenta una vez si no la usa o si la respuesta viene incompleta. */
  async function pedirHerramienta(sistema, nombre, descripcion, esquema, mensaje, signal, maxTokens) {
    const mensajes = [{ role: "user", content: mensaje }];
    let ultimo = null;
    for (let intento = 0; intento < 2; intento++) {
      const r = await llamar({
        system: [{ type: "text", text: sistema }], messages: mensajes,
        tools: [{ name: nombre, description: descripcion, input_schema: esquema }],
        tool_choice: { type: "tool", name: nombre }, max_tokens: maxTokens || 6000
      }, signal);
      const ll = llamadasDeHerramienta(r).find(x => x.nombre === nombre);
      if (!ll) { ultimo = "sin-herramienta"; mensajes.push({ role: "user", content: `Responde SOLO usando la herramienta «${nombre}», con todos sus campos.` }); continue; }
      const a = ajustarAEsquema(ll.datos, esquema);
      if (!a.faltan.length) return a.datos;
      ultimo = a.faltan;
      mensajes.push({ role: "user", content: `Tu respuesta anterior no incluyó: ${a.faltan.join(", ")}. Vuelve a responder con la herramienta «${nombre}» y completa todos los campos obligatorios.` });
    }
    if (ultimo === "sin-herramienta") throw new Error("La IA no devolvió el resultado esperado. Prueba de nuevo o elige un modelo más capaz en Ajustes.");
    throw new Error(`La IA respondió incompleto (faltó: ${ultimo.slice(0, 4).join(", ")}). Prueba de nuevo o elige un modelo más capaz en Ajustes.`);
  }

  /* ===================== Conexión con el proveedor ===================== */

  function describirError(status, mensaje, prov) {
    const quien = prov ? prov.nombre : "la IA";
    if (status === 401) return `La clave de ${quien} no es válida. Revísala en Ajustes.`;
    if (status === 403) return `Tu clave de ${quien} no tiene permiso para este modelo o esta acción.`;
    if (status === 404) return `El modelo o la dirección no existen en ${quien}. Revisa el modelo en Ajustes (usa «Cargar modelos»).`;
    if (status === 429) return `${quien}: se alcanzó el límite de uso. Espera un momento e inténtalo de nuevo.`;
    if (status === 529 || status === 503 || status === 502) return `${quien} está saturado. Inténtalo de nuevo en unos segundos.`;
    if (status >= 500) return `${quien} tuvo un problema temporal (error ${status}). Inténtalo de nuevo en unos minutos; si sigue igual, cambia de modelo en Ajustes.`;
    if (/credit|balance|quota|billing|insufficient/i.test(mensaje || "")) return `Tu cuenta de ${quien} no tiene saldo o cuota disponible.`;
    return `Error de ${quien} (${status}): ${mensaje || "sin detalle"}`;
  }

  function errorDeConexion(prov, perfil) {
    const local = /localhost|127\.0\.0\.1/.test(perfil.url || "");
    if (local) return `No pude conectar con ${prov.nombre} en ${perfil.url}. Verifica que esté abierto y que permita conexiones desde Word (Ollama: OLLAMA_ORIGINS=* · LM Studio: «Enable CORS»).`;
    return `No pude conectar con ${prov.nombre}. Revisa tu internet y la dirección de la API. Algunos proveedores no aceptan llamadas directas desde el navegador (CORS); en ese caso usa OpenRouter o un servidor intermedio.`;
  }

  function base(url) { return (url || "").trim().replace(/\/+$/, "").replace(/\/(chat\/completions|messages)$/, ""); }

  function cabeceras(prov, perfil) {
    if (prov.tipo === "anthropic") {
      return {
        "content-type": "application/json",
        "x-api-key": perfil.apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true"
      };
    }
    const h = { "content-type": "application/json" };
    if (perfil.apiKey) h.authorization = "Bearer " + perfil.apiKey;
    if (prov.id === "openrouter") { h["X-Title"] = "Romus para Word"; }
    return h;
  }

  async function pedir(url, opciones, prov, perfil) {
    for (let intento = 0; intento < 3; intento++) {
      let r;
      try { r = await fetch(url, opciones); }
      catch (e) {
        if (e.name === "AbortError") throw e;
        throw new Error(errorDeConexion(prov, perfil));
      }
      if (r.ok) return r.json();
      let mensaje = "";
      try { const j = await r.json(); mensaje = (j.error && (j.error.message || j.error)) || j.message || ""; if (typeof mensaje !== "string") mensaje = JSON.stringify(mensaje); } catch (e) { /* ignorar */ }
      if ([429, 529, 503, 502, 500, 504].includes(r.status) && intento < 2) {
        await new Promise(res => setTimeout(res, 2500 * (intento + 1)));
        continue;
      }
      const err = new Error(describirError(r.status, mensaje, prov));
      err.status = r.status; err.detalle = mensaje;
      throw err;
    }
  }

  /* --- Traducción entre el formato de Claude (interno) y el compatible con OpenAI --- */

  function aTextoSistema(system) {
    if (!system) return "";
    if (typeof system === "string") return system;
    return system.map(b => b.text).join("\n\n");
  }

  /* Los modelos recientes de Claude (Opus y Sonnet 5.5 en adelante, Fable 5.1 en adelante) rechazan que se les obligue
     a usar una herramienta (tool_choice «tool» o «any»): se les pide en las instrucciones. Lo mismo se recuerda para
     cualquier otro modelo que lo rechace. */
  const SIN_FORZAR = {}; // modelo → true
  const RE_SIN_FORZAR = /claude-(?:opus|sonnet)-(?:5-[5-9]|[6-9])|claude-(?:fable|mythos)-(?:5-[1-9]|[6-9])/;
  const RECHAZA_FORZAR = /tool_choice/i;
  const forzada = (c) => !!(c.tool_choice && /^(tool|any)$/.test(c.tool_choice.type));
  function sinForzar(c) {
    const orden = c.tool_choice.type === "tool"
      ? `Responde llamando a la herramienta «${c.tool_choice.name}», con todos sus campos. No contestes con texto suelto.`
      : "Responde siempre llamando a una o varias herramientas. No contestes con texto suelto.";
    const system = Array.isArray(c.system) ? c.system.concat({ type: "text", text: orden }) : (c.system ? c.system + "\n\n" : "") + orden;
    return Object.assign({}, c, { system, tool_choice: { type: "auto" } });
  }

  const ESFUERZO_GEMINI = {}; // modelo → "none" | "low" | "" (sin parámetro), según lo que acepte
  const ES_RAZONAMIENTO = /reasoning|thinking|budget/i;

  function aOpenAI(cuerpo, perfil, prov) {
    const mensajes = [];
    const sis = aTextoSistema(cuerpo.system);
    if (sis) mensajes.push({ role: "system", content: sis });
    (cuerpo.messages || []).forEach(m => {
      if (typeof m.content === "string") { mensajes.push({ role: m.role, content: m.content }); return; }
      const texto = m.content.filter(b => b.type === "text").map(b => b.text).join("\n");
      if (m.role === "assistant") {
        // El turno se devuelve tal como llegó: Gemini 3 exige su «thought_signature» y otros modelos su razonamiento.
        if (m._crudo) { mensajes.push(m._crudo); return; }
        const usos = m.content.filter(b => b.type === "tool_use");
        const x = { role: "assistant", content: texto || null };
        if (usos.length) x.tool_calls = usos.map(u => ({ id: u.id, type: "function", function: { name: u.name, arguments: JSON.stringify(u.input || {}) } }));
        mensajes.push(x); return;
      }
      m.content.filter(b => b.type === "tool_result").forEach(b => mensajes.push({ role: "tool", tool_call_id: b.tool_use_id, content: typeof b.content === "string" ? b.content : JSON.stringify(b.content) }));
      if (texto) mensajes.push({ role: m.role, content: texto });
    });
    const p = { model: perfil.modelo, messages: mensajes };
    // Gemini «piensa» antes de responder y eso lo hace lento; para órdenes cortas se le pide razonar lo mínimo.
    if (prov.id === "gemini") {
      const r = ESFUERZO_GEMINI[perfil.modelo];
      if (r !== "") p.reasoning_effort = r || (cuerpo.razonar ? "low" : "none");
    }
    const tope = cuerpo.max_tokens || 8000;
    if (prov.id === "openai") p.max_completion_tokens = tope; else p.max_tokens = tope;
    if (cuerpo.tools) {
      p.tools = cuerpo.tools.map(t => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.input_schema } }));
      const tc = cuerpo.tool_choice;
      if (tc && tc.type === "tool") p.tool_choice = { type: "function", function: { name: tc.name } };
      else if (tc && tc.type === "any") p.tool_choice = "required";
      else if (tc && tc.type === "none") p.tool_choice = "none";
    }
    return p;
  }

  function desdeOpenAI(j) {
    const eleccion = (j.choices && j.choices[0]) || {};
    const msg = eleccion.message || {};
    const content = [];
    if (msg.content) content.push({ type: "text", text: typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content) });
    (msg.tool_calls || []).forEach((tc, k) => {
      if (!tc.id) tc.id = "llamada_" + Date.now().toString(36) + "_" + k;
      let input = {};
      try { input = JSON.parse((tc.function && tc.function.arguments) || "{}"); } catch (e) { input = extraerJSON(tc.function.arguments) || {}; }
      content.push({ type: "tool_use", id: tc.id, name: tc.function.name, input });
    });
    const crudo = { role: "assistant", content: msg.content == null ? null : msg.content };
    ["tool_calls", "reasoning_content", "reasoning_details", "extra_content"].forEach(k => { if (msg[k] != null) crudo[k] = msg[k]; });
    return { content, crudo, stop_reason: eleccion.finish_reason === "length" ? "max_tokens" : eleccion.finish_reason === "content_filter" ? "refusal" : eleccion.finish_reason };
  }

  /* --- Modo básico: para modelos sin soporte de herramientas se piden las acciones en JSON --- */

  function resumirHerramientas(tools) {
    return tools.map(t => `- ${t.name}: ${t.description} Campos: ${JSON.stringify(t.input_schema.properties)}`).join("\n");
  }

  function aModoBasico(cuerpo) {
    const tools = cuerpo.tools || [];
    const obligada = cuerpo.tool_choice && cuerpo.tool_choice.type === "tool" ? cuerpo.tool_choice.name : null;
    const instrucciones = `\n\nFORMATO DE RESPUESTA OBLIGATORIO: responde SOLO con un objeto JSON válido, sin texto antes ni después y sin bloques de código, con esta forma:\n{"acciones":[{"herramienta":"<nombre>","datos":{...}}]}\n` +
      (obligada ? `Usa únicamente la herramienta "${obligada}".\n` : `Cuando ya puedas contestarle al usuario, usa {"herramienta":"responder","datos":{"texto":"tu respuesta"}}.\n`) +
      `Herramientas disponibles:\n${resumirHerramientas(tools)}`;
    const c = Object.assign({}, cuerpo);
    c.system = aTextoSistema(cuerpo.system) + instrucciones;
    delete c.tools; delete c.tool_choice;
    // Sin herramientas nativas, los pasos anteriores del agente viajan como texto.
    c.messages = (cuerpo.messages || []).map(m => typeof m.content === "string" ? { role: m.role, content: m.content } : {
      role: m.role, content: m.content.map(b => b.type === "text" ? b.text
        : b.type === "tool_use" ? JSON.stringify({ acciones: [{ herramienta: b.name, datos: b.input }] })
        : b.type === "tool_result" ? `RESULTADO DE LA HERRAMIENTA:\n${b.content}` : "").filter(Boolean).join("\n\n")
    });
    return c;
  }

  function extraerJSON(texto) {
    if (!texto) return null;
    const limpio = texto.replace(/```(?:json)?/gi, "").trim();
    try { return JSON.parse(limpio); } catch (e) { /* buscar el primer objeto */ }
    const i = limpio.indexOf("{"), f = limpio.lastIndexOf("}");
    if (i >= 0 && f > i) { try { return JSON.parse(limpio.slice(i, f + 1)); } catch (e) { return null; } }
    return null;
  }

  function desdeModoBasico(respuesta) {
    const texto = textoLibre(respuesta);
    const j = extraerJSON(texto);
    if (j && Array.isArray(j.acciones)) {
      return { content: j.acciones.filter(a => a && a.herramienta).map((a, k) => ({ type: "tool_use", id: "basico_" + Date.now().toString(36) + "_" + k, name: a.herramienta, input: a.datos || {} })) };
    }
    if (j && Array.isArray(j.correcciones)) return { content: [{ type: "tool_use", name: "aplicar_correcciones", input: j }] };
    return { content: [{ type: "text", text: texto }] };
  }

  const NO_SOPORTA_HERRAMIENTAS = /tool|function.?call|not support|unsupported|unknown parameter|required/i;

  /** Llama al proveedor activo, sin datos personales. Recibe y devuelve siempre el formato interno (estilo Claude).
      «crudo» es la respuesta tal como llegó: así se devuelve en el turno siguiente. */
  async function llamar(cuerpo, signal, perfilForzado) {
    if (!Privacidad.activa(perfilForzado || Config.perfil())) return enviar(cuerpo, signal, perfilForzado);
    const t = Privacidad.tapar(cuerpo);
    const r = await enviar(t.cuerpo, signal, perfilForzado);
    return Object.assign({}, r, { content: Privacidad.destapar(r.content), protegidos: t.datos });
  }
  async function enviar(cuerpo, signal, perfilForzado) {
    const perfil = perfilForzado || Config.perfil();
    const prov = Config.proveedorDe(perfil);
    if (Config.faltaClave(perfil)) {
      const e = new Error(`Falta la clave de API de ${prov.nombre}. Ábrela en Ajustes (ícono de engranaje).`);
      e.sinClave = true;
      throw e;
    }
    if (!base(perfil.url) || !perfil.modelo) throw new Error("Falta la dirección de la API o el modelo en Ajustes.");

    const basico = perfil.modoBasico && cuerpo.tools;
    let c = basico ? aModoBasico(cuerpo) : cuerpo;
    const blando = forzada(c) && (SIN_FORZAR[perfil.modelo] || RE_SIN_FORZAR.test(perfil.modelo));
    if (blando) c = sinForzar(c);
    // Si el modelo rechaza la herramienta obligatoria, se recuerda y se repite pidiéndola en las instrucciones.
    const reintentarSinForzar = (e) => {
      if (blando || !forzada(c) || ![400, 404, 422].includes(e.status) || !RECHAZA_FORZAR.test(e.detalle || "")) return false;
      SIN_FORZAR[perfil.modelo] = true; return true;
    };

    let respuesta;
    if (prov.tipo === "anthropic") {
      const peticion = Object.assign({ model: perfil.modelo }, c);
      // Los modelos actuales razonan antes de responder y ese razonamiento cuenta dentro del tope.
      peticion.max_tokens = Math.max(16000, c.max_tokens || 0);
      if (/claude-(3|haiku-4|sonnet-4-|opus-4-[01])/.test(perfil.modelo) && c.max_tokens) peticion.max_tokens = c.max_tokens;
      delete peticion.razonar;
      peticion.messages = (peticion.messages || []).map(m => ({ role: m.role, content: m._crudo ? m._crudo.content : m.content }));
      try {
        respuesta = await pedir(base(perfil.url) + "/messages", { method: "POST", signal, headers: cabeceras(prov, perfil), body: JSON.stringify(peticion) }, prov, perfil);
      } catch (e) {
        if (reintentarSinForzar(e)) return enviar(cuerpo, signal, perfilForzado);
        throw e;
      }
      respuesta.crudo = { role: "assistant", content: respuesta.content };
    } else {
      try {
        const j = await pedir(base(perfil.url) + "/chat/completions", { method: "POST", signal, headers: cabeceras(prov, perfil), body: JSON.stringify(aOpenAI(c, perfil, prov)) }, prov, perfil);
        respuesta = desdeOpenAI(j);
      } catch (e) {
        // Gemini: si el modelo no acepta ese nivel de razonamiento, se prueba el siguiente y se recuerda.
        if (prov.id === "gemini" && e.status === 400 && ES_RAZONAMIENTO.test(e.detalle || "")) {
          const actual = ESFUERZO_GEMINI[perfil.modelo];
          if (actual !== "") {
            ESFUERZO_GEMINI[perfil.modelo] = actual === "low" ? "" : "low";
            return enviar(cuerpo, signal, perfilForzado);
          }
        }
        if (reintentarSinForzar(e)) return enviar(cuerpo, signal, perfilForzado);
        // Si el modelo no admite herramientas, se reintenta automáticamente en modo básico.
        if (!basico && cuerpo.tools && e.status === 400 && NO_SOPORTA_HERRAMIENTAS.test(e.detalle || "")) {
          const r = await enviar(cuerpo, signal, Object.assign({}, perfil, { modoBasico: true }));
          if (!perfilForzado) { Config.perfil().modoBasico = true; Config.guardar(); } // recordarlo para la próxima vez
          return r;
        }
        throw e;
      }
    }
    if (respuesta.stop_reason === "refusal") throw new Error(`${prov.nombre} no quiso responder esta petición. Escríbela de otra forma o prueba con otra IA.`);
    if (basico) return desdeModoBasico(respuesta);
    // Algunos modelos responden en texto con JSON aunque se les pidan herramientas.
    if (cuerpo.tools && !llamadasDeHerramienta(respuesta).length) {
      const alt = desdeModoBasico(respuesta);
      if (llamadasDeHerramienta(alt).length) return alt;
    }
    return respuesta;
  }

  /** Lista los modelos disponibles del proveedor. */
  async function listarModelos(perfil) {
    const prov = Config.proveedorDe(perfil);
    const j = await pedir(base(perfil.url) + "/models", { method: "GET", headers: cabeceras(prov, perfil) }, prov, perfil);
    const lista = (j.data || j.models || []).map(m => (m.id || m.name || "").replace(/^models\//, "")).filter(Boolean);
    return Array.from(new Set(lista)).sort();
  }

  function llamadasDeHerramienta(respuesta) {
    return (respuesta.content || []).filter(b => b.type === "tool_use").map(b => ({ id: b.id, nombre: b.name, datos: b.input || {} }));
  }

  function textoLibre(respuesta) {
    return (respuesta.content || []).filter(b => b.type === "text").map(b => b.text).join("\n").trim();
  }

  /** Revisión por lotes: devuelve las correcciones de un grupo de párrafos. */
  async function revisarLote({ textoLote, nivel, signal }) {
    const respuesta = await llamar({
      system: SISTEMA_CORRECTOR + "\n\n" + (NIVELES[nivel] || NIVELES.ortografia),
      messages: [{ role: "user", content: "Revisa estos párrafos:\n\n" + textoLote }],
      tools: [CORREGIR],
      tool_choice: { type: "tool", name: "aplicar_correcciones" }
    }, signal);
    const llamada = llamadasDeHerramienta(respuesta)[0];
    return (llamada && Array.isArray(llamada.datos.correcciones)) ? llamada.datos.correcciones : [];
  }

  /** Prueba la conexión y la calidad: pide corregir una frase con errores conocidos. */
  async function probarConexion(perfil) {
    const t0 = performance.now();
    const texto = "[0] Ayer fuimos aver la pelicula y nos gusto mucho a todos.";
    const respuesta = await llamar({
      system: SISTEMA_CORRECTOR + "\n\n" + NIVELES.ortografia,
      messages: [{ role: "user", content: "Revisa estos párrafos:\n\n" + texto }],
      tools: [CORREGIR],
      tool_choice: { type: "tool", name: "aplicar_correcciones" },
      max_tokens: 1500
    }, undefined, perfil);
    const segundos = (performance.now() - t0) / 1000;
    const llamada = llamadasDeHerramienta(respuesta)[0];
    const correcciones = (llamada && Array.isArray(llamada.datos.correcciones)) ? llamada.datos.correcciones : [];
    const validas = correcciones.filter(c => c.original && texto.includes(c.original) && c.original !== c.correccion);
    return { segundos, total: correcciones.length, validas: validas.length, herramientas: !!llamada };
  }

  return { estiloUsuario, revisarLote, probarConexion, listarModelos, llamar, herramientasDe: llamadasDeHerramienta, textoLibre, ajustarAEsquema, pedirHerramienta };
})();
