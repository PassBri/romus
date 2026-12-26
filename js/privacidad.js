/* Romus · Protección de datos personales.
   Antes de enviar texto a una IA en la nube, cambia correos, teléfonos, documentos de identidad y los nombres que la
   persona indicó por marcas como [CORREO-1]. Al volver la respuesta, pone los datos originales: en Word no se nota.
   Lo que NO hace: descubrir por sí solo nombres de personas, direcciones o diagnósticos. Tampoco actúa sobre el audio.
   Con una IA instalada en el propio equipo no hace falta y no se aplica. */
window.Privacidad = (function () {
  const deMarca = new Map(), aMarca = new Map(), cuenta = {};
  const RE_MARCA = /\[(?:CORREO|TELEFONO|DOCUMENTO|PERSONA)-\d+\]/g;
  const INSTRUCCION = "Las marcas como [PERSONA-1], [CORREO-1], [TELEFONO-1] o [DOCUMENTO-1] ocultan datos personales. Cópialas tal cual cuando las necesites; no preguntes por ellas ni intentes adivinar el dato.";

  function marca(tipo, valor) {
    const k = tipo + "|" + valor;
    if (!aMarca.has(k)) { cuenta[tipo] = (cuenta[tipo] || 0) + 1; const m = `[${tipo}-${cuenta[tipo]}]`; aMarca.set(k, m); deMarca.set(m, valor); }
    return aMarca.get(k);
  }
  const RE_CORREO = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
  // El número va después de su rótulo: así no se confunden con cifras del estudio.
  const NUMERO = "((?:\\s|n[.°ºo]*(?=\\s*\\d)|n[uú]mero|#|:|\\.)*)(\\d[\\d. -]{4,14}\\d)(?!\\d)";
  const RE_DOC = [new RegExp("(^|[^\\p{L}\\d])(C\\.?\\s?C\\.?|T\\.?\\s?I\\.?|C\\.?\\s?E\\.?|DNI|CURP|NUIP)" + NUMERO, "gu"),
    new RegExp("(^|[^\\p{L}\\d])(c[ée]dula(?: de (?:ciudadan[ií]a|extranjer[ií]a))?|tarjeta de identidad|documento de identidad|identificaci[oó]n|pasaporte|c[oó]digo (?:estudiantil|de estudiante)|historia cl[ií]nica)" + NUMERO, "giu")];
  // Celular colombiano, o cualquier teléfono con indicativo internacional. No toca los DOI (van después de «/» o «.»).
  const RE_TEL = [/(^|[^\w./+-])((?:\+?57[\s-]?)?3\d{2}[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2})(?![\w-])/g, /(^|[^\w./-])(\+\d{1,3}[\s-]?(?:\(?\d{1,4}\)?[\s-]?){2,5}\d{2,4})(?![\w-])/g];
  const digitos = (t) => t.replace(/\D/g, "").length;

  const nombres = () => String(Config.get().nombresProtegidos || "").split(/[\n;,]+/).map(x => x.trim()).filter(x => x.length > 2).sort((a, b) => b.length - a.length);
  let cache = { de: null, re: null };
  function reNombres() {
    const de = Config.get().nombresProtegidos || "";
    if (cache.de !== de) { const xs = nombres(); cache = { de, re: xs.length ? new RegExp("(^|[^\\p{L}])(" + xs.map(x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+")).join("|") + ")(?!\\p{L})", "giu") : null }; }
    return cache.re;
  }
  function taparTexto(t) {
    if (typeof t !== "string" || t.length < 3) return t;
    t = t.replace(RE_CORREO, (m) => marca("CORREO", m));
    RE_DOC.forEach(re => { t = t.replace(re, (m, a, rotulo, sep, n) => digitos(n) >= 6 ? a + rotulo + sep + marca("DOCUMENTO", n) : m); });
    RE_TEL.forEach(re => { t = t.replace(re, (m, a, n) => digitos(n) >= 8 ? a + marca("TELEFONO", n) : m); });
    const re = reNombres(); if (re) t = t.replace(re, (m, a, n) => a + marca("PERSONA", n));
    return t;
  }
  const destaparTexto = (t) => typeof t === "string" ? t.replace(RE_MARCA, (m) => deMarca.has(m) ? deMarca.get(m) : m) : t;
  /** Aplica una función a cada texto de una estructura. No entra en lo que el proveedor exige recibir intacto. */
  const INTACTO = new Set(["_crudo", "crudo", "signature", "id", "tool_use_id", "type", "name", "role", "cache_control"]);
  function recorrer(x, fn) {
    if (typeof x === "string") return fn(x);
    if (Array.isArray(x)) return x.map(y => recorrer(y, fn));
    if (x && typeof x === "object") {
      if (/thinking/.test(x.type || "")) return x;
      const o = {}; Object.keys(x).forEach(k => { o[k] = INTACTO.has(k) ? x[k] : recorrer(x[k], fn); }); return o;
    }
    return x;
  }

  const esLocal = (perfil) => /^https?:\/\/(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\]|[^/:]+\.local\b)/i.test(perfil && perfil.url || "");
  const activa = (perfil) => Config.get().protegerDatos !== false && !esLocal(perfil);

  /** Cuerpo de una petición sin datos personales. La instrucción va siempre, para no cambiar el comienzo a mitad de un pedido. */
  function tapar(cuerpo) {
    const c = Object.assign({}, cuerpo, { messages: recorrer(cuerpo.messages || [], taparTexto) });
    const s = recorrer(cuerpo.system || "", taparTexto);
    c.system = Array.isArray(s) ? [{ type: "text", text: INSTRUCCION }].concat(s) : INSTRUCCION + "\n\n" + s;
    const vistos = new Set(); recorrer([c.messages, s], (t) => { (t.match(RE_MARCA) || []).forEach(m => { if (deMarca.has(m)) vistos.add(m); }); return t; });
    return { cuerpo: c, datos: vistos.size };
  }
  const destapar = (contenido) => recorrer(contenido, destaparTexto);
  /** Para consultas a buscadores: el dato personal se quita, no se reemplaza. */
  const borrar = (t) => taparTexto(String(t || "")).replace(RE_MARCA, " ").replace(/\s+/g, " ").trim();

  return { activa, tapar, destapar, borrar, esLocal, _tapar: taparTexto };
})();
