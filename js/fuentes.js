/* Romus · Fuentes académicas: una sola puerta a las bases abiertas.
   OpenAlex es la principal (resúmenes, citas, retractaciones, español). Si no responde o se agota su cupo gratuito,
   Romus sigue con Crossref. Todo sale con el mismo formato (el de OpenAlex), así APA, citas y biblioteca no cambian. */
window.Fuentes = (function () {
  const OA = "https://api.openalex.org";
  const CR = "https://api.crossref.org/works";
  const CAMPOS = "id,doi,display_name,publication_year,authorships,primary_location,biblio,cited_by_count,open_access,type,abstract_inverted_index,language,is_retracted";
  const TIPOS = "type:article|review|book-chapter|book|dissertation";
  const corto = (id) => String(id || "").replace(/^https:\/\/openalex\.org\//, "");
  const doiLimpio = (d) => String(d || "").trim().toLowerCase().replace(/^(https?:\/\/)?(dx\.)?doi\.org\//, "").replace(/^doi:\s*/, "").replace(/[.,;)\]]+$/, "");

  /** fetch a OpenAlex con la clave gratuita del usuario, si la puso en Ajustes (multiplica por 10 su cupo diario). */
  function pedir(url, opciones) {
    const clave = window.Config && (Config.get().claveOpenAlex || "").trim();
    if (clave && url.startsWith(OA)) url += (url.includes("?") ? "&" : "?") + "api_key=" + encodeURIComponent(clave);
    return fetch(url, opciones);
  }

  async function openalex(ruta, params, signal) {
    const r = await pedir(OA + ruta + "?" + new URLSearchParams(params), { signal });
    if (!r.ok) { const e = new Error(r.status === 429 || r.status === 403 ? "OpenAlex agotó su cupo gratuito por hoy." : `OpenAlex no respondió (${r.status}).`); e.status = r.status; throw e; }
    return r.json();
  }

  /** Resumen de texto → índice invertido, para que una obra de Crossref se use igual que una de OpenAlex. */
  function indice(texto) {
    const t = String(texto || "").replace(/<jats:title>.*?<\/jats:title>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (!t) return null;
    const ii = Object.create(null); t.split(" ").forEach((w, i) => { (ii[w] = ii[w] || []).push(i); });
    return ii;
  }
  const TIPO_CR = { "journal-article": "article", "book-chapter": "book-chapter", book: "book", monograph: "book", "edited-book": "book", dissertation: "dissertation" };
  function desdeCrossref(x) {
    const partes = String(x.page || "").split("-");
    const fecha = (x.issued && x.issued["date-parts"] && x.issued["date-parts"][0]) || [];
    return {
      id: "https://doi.org/" + x.DOI, doi: "https://doi.org/" + x.DOI,
      display_name: ((x.title || [])[0] || "").replace(/<[^>]+>/g, ""), publication_year: fecha[0] || null,
      authorships: (x.author || []).filter(a => a.family || a.name).map(a => ({ author: { display_name: a.family ? (a.given ? a.given + " " : "") + a.family : a.name } })),
      primary_location: { source: { display_name: (x["container-title"] || [])[0] || "", host_organization_name: x.publisher || "" } },
      biblio: { volume: x.volume, issue: x.issue, first_page: partes[0] || "", last_page: partes[1] || "" },
      cited_by_count: x["is-referenced-by-count"] || 0, open_access: {}, type: TIPO_CR[x.type] || "article",
      abstract_inverted_index: indice(x.abstract), language: x.language || "", is_retracted: (x["updated-by"] || []).some(u => u.type === "retraction")
    };
  }
  async function crossref(consulta, desde, n, signal) {
    const p = { query: consulta, rows: String(n), select: "DOI,title,author,issued,container-title,publisher,volume,issue,page,is-referenced-by-count,type,abstract,updated-by" };
    if (desde) p.filter = `from-pub-date:${desde}`;
    const r = await fetch(CR + "?" + new URLSearchParams(p), { signal });
    if (!r.ok) throw new Error(`Las bases académicas no responden ahora (Crossref ${r.status}). Inténtalo en unos minutos.`);
    const m = (await r.json()).message;
    return { obras: (m.items || []).map(desdeCrossref), total: m["total-results"] };
  }
  /** Algunas revistas registran los nombres en mayúsculas («DÍAZ SÁNCHEZ»): así saldrían en la cita. */
  const sinGritar = (n) => n && n.length > 4 && n === n.toUpperCase() ? n.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\s(De|Del|La|Las|Los|Y)(?=\s)/g, (m) => m.toLowerCase()) : n;
  const utiles = (xs) => xs.filter(w => w && w.display_name && (w.authorships || []).length).map(w => {
    w.authorships.forEach(a => { if (a.author) a.author.display_name = sinGritar(a.author.display_name); });
    return w;
  });

  /** Busca obras. opciones: { desde: año, espanol, orden: "relevancia"|"citadas"|"recientes", n } */
  async function buscar(consulta, opciones, signal) {
    const o = opciones || {}, n = o.n || 8;
    consulta = Privacidad.borrar(consulta);
    if (!consulta) throw new Error("Escribe las palabras clave de la búsqueda.");
    const filtro = [TIPOS];
    if (o.desde) filtro.push(`from_publication_date:${o.desde}-01-01`);
    if (o.espanol) filtro.push("language:es");
    const p = { search: consulta, filter: filtro.join(","), "per-page": String(n), select: CAMPOS };
    if (o.orden === "citadas") p.sort = "cited_by_count:desc";
    if (o.orden === "recientes") p.sort = "publication_date:desc";
    const limites = [o.desde ? `desde ${o.desde}` : "", o.espanol ? "solo en español" : "", "artículos, revisiones, libros, capítulos y tesis"].filter(Boolean).join("; ");
    const orden = { citadas: "más citadas", recientes: "más recientes" }[o.orden] || "relevancia";
    try {
      const j = await openalex("/works", p, signal), obras = utiles(j.results || []);
      anotar({ base: "OpenAlex", consulta, limites, orden, total: (j.meta || {}).count, vistas: obras.length });
      return { base: "OpenAlex", obras };
    }
    catch (e) {
      if (e.name === "AbortError") throw e;
      const r = await crossref(consulta, o.desde, n, signal), obras = utiles(r.obras);
      anotar({ base: "Crossref", consulta, limites: o.desde ? `desde ${o.desde}` : "sin límites", orden: "relevancia", total: r.total, vistas: obras.length });
      return { base: "Crossref", obras };
    }
  }

  /** Bola de nieve: quién cita a una obra («citantes») o en qué se apoya («referencias»). */
  async function red(id, direccion, signal) {
    const w = corto(id);
    if (!/^W\d+$/.test(w)) throw new Error("Esta fuente viene de Crossref y no tiene red de citas. Búscala por su título.");
    const j = await openalex("/works", { filter: (direccion === "referencias" ? "cited_by:" : "cites:") + w, sort: "cited_by_count:desc", "per-page": "8", select: CAMPOS }, signal);
    const obras = utiles(j.results || []);
    anotar({ base: "OpenAlex", consulta: `${direccion === "referencias" ? "Referencias de" : "Obras que citan a"} ${w}`, limites: "sin límites", orden: "más citadas", total: (j.meta || {}).count, vistas: obras.length });
    return obras;
  }
  /** Registro de búsquedas (PRISMA-S): con él, otro equipo puede repetirlas. */
  function anotar(x) { try { Inv.registrarBusqueda(x); } catch (e) { /* sin documento */ } }

  return { pedir, buscar, red, desdeCrossref, doiLimpio, corto };
})();
