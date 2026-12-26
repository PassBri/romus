/* Romus · Guías de reporte (sin IA).
   Revisa si el documento cumple los elementos clave de la guía de reporte que corresponde a su diseño:
   STROBE (observacional), CONSORT (ensayo aleatorizado), PRISMA 2020 (revisión sistemática) o COREQ (cualitativo).
   La detección es por palabras clave: dice qué encontró y dónde, y qué no encontró, para que el autor lo confirme. */
window.Reporte = (function () {
  const H = () => Inv._h;

  // [elemento, patrón que lo delata en el texto]
  const GUIAS = {
    strobe: { nombre: "STROBE", para: "estudios observacionales (transversales, de cohorte, de casos y controles, correlacionales)", items: [
      ["El título o el resumen nombra el diseño", /transversal|cohorte|casos y controles|correlacional|observacional|descriptivo/i],
      ["Objetivos o hipótesis explícitos", /objetivo|hip[oó]tesis/i],
      ["Lugar y periodo de recolección", /(periodo|per[ií]odo|entre (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)|durante el (primer|segundo)?\s*(semestre|año)|en 20\d\d)/i],
      ["Criterios de inclusión y exclusión", /criterios? de (inclusi[oó]n|exclusi[oó]n|selecci[oó]n)/i],
      ["Variables definidas (conceptual u operacional)", /definici[oó]n (conceptual|operacional)|operacionaliz|variable (independiente|dependiente)/i],
      ["Instrumentos y su confiabilidad o validez", /(cuestionario|escala|instrumento)[^.]{0,120}(alfa|confiabilidad|validez|omega)|alfa de cronbach/i],
      ["Cómo se controlaron los sesgos", /sesgo/i],
      ["Cómo se calculó el tamaño de la muestra", /tama[nñ]o (de la |muestral|de muestra)|potencia estad[ií]stica|f[oó]rmula para poblaciones/i],
      ["Métodos estadísticos", /regresi[oó]n|correlaci[oó]n de (pearson|spearman)|prueba t|anova|ancova|chi cuadrado|χ2|mann.?whitney|wilcoxon/i],
      ["Datos faltantes", /datos (faltantes|perdidos|ausentes)|valores perdidos|imputaci[oó]n/i],
      ["Participantes en cada etapa (cuántos se invitaron, respondieron, se analizaron)", /(respondieron|participaron|se analizaron|tasa de respuesta|fueron excluidos)/i],
      ["Estimaciones con intervalo de confianza o tamaño del efecto", /intervalo de confianza|IC ?95|\bd de cohen|tama[nñ]o del efecto|η2|eta cuadrad/i],
      ["Limitaciones", /limitaci[oó]n|limitaciones/i],
      ["Generalización (validez externa)", /generaliz|validez externa|transferib/i],
      ["Financiación y conflicto de intereses", /financi|conflicto de inter[eé]s/i]
    ] },
    consort: { nombre: "CONSORT", para: "ensayos aleatorizados", items: [
      ["El título dice que es aleatorizado", /aleatori[sz]ad/i],
      ["Registro del ensayo", /registr(o|ado) (del ensayo|en)|clinicaltrials|isrctn|reped|rpcec/i],
      ["Cómo se generó la secuencia aleatoria", /secuencia aleatoria|generad[ao] (por|con) (computador|software|tabla)|aleatorizaci[oó]n (simple|por bloques|estratificada)/i],
      ["Ocultamiento de la asignación", /ocultamiento|sobres (opacos|sellados)|asignaci[oó]n oculta/i],
      ["Cegamiento", /ciego|cegamiento|enmascaramiento/i],
      ["Intervención descrita con detalle suficiente para replicarla", /(intervenci[oó]n|programa)[^.]{0,80}(sesiones|semanas|minutos|frecuencia|protocolo)/i],
      ["Desenlace principal definido", /desenlace (principal|primario)|variable (principal|de resultado)|resultado primario/i],
      ["Tamaño de la muestra justificado", /tama[nñ]o (de la |muestral|de muestra)|potencia estad[ií]stica/i],
      ["Diagrama de flujo de participantes", /diagrama de flujo|flujo de participantes/i],
      ["Análisis por intención de tratar", /intenci[oó]n de tratar|por protocolo/i],
      ["Tamaño del efecto con su intervalo de confianza", /intervalo de confianza|IC ?95/i],
      ["Daños o efectos adversos", /efectos? adversos?|da[nñ]os|eventos adversos/i],
      ["Limitaciones", /limitaci[oó]n/i],
      ["Protocolo disponible", /protocolo (publicado|disponible|registrado)/i],
      ["Financiación", /financi/i]
    ] },
    prisma: { nombre: "PRISMA 2020", para: "revisiones sistemáticas y metaanálisis", items: [
      ["El título dice que es revisión sistemática o metaanálisis", /revisi[oó]n sistem[aá]tica|metaan[aá]lisis|meta-an[aá]lisis/i],
      ["Protocolo registrado", /prospero|protocolo (registrado|publicado)|osf\.io/i],
      ["Criterios de elegibilidad", /criterios? de (elegibilidad|inclusi[oó]n)/i],
      ["Bases de datos consultadas", /scopus|web of science|pubmed|scielo|eric|psycinfo|redalyc|dialnet|lilacs/i],
      ["Estrategia de búsqueda completa", /estrategia de b[uú]squeda|ecuaci[oó]n de b[uú]squeda|operadores booleanos|\bAND\b.*\bOR\b/i],
      ["Fecha de la última búsqueda", /(b[uú]squeda|consulta)[^.]{0,60}(20\d\d)/i],
      ["Proceso de selección (quiénes cribaron y cómo)", /cribado|tamizaje|dos revisores|de forma independiente|selecci[oó]n de (los )?estudios/i],
      ["Extracción de datos", /extracci[oó]n de (los )?datos|formulario de extracci[oó]n/i],
      ["Riesgo de sesgo de los estudios", /riesgo de sesgo|rob ?2|robins|calidad metodol[oó]gica|newcastle/i],
      ["Método de síntesis", /s[ií]ntesis|metaan[aá]lisis|heterogeneidad|i2|efectos aleatorios/i],
      ["Diagrama de flujo PRISMA", /diagrama (de flujo )?prisma|flujo prisma/i],
      ["Certeza de la evidencia", /grade|certeza de la evidencia/i],
      ["Limitaciones", /limitaci[oó]n/i],
      ["Financiación", /financi/i]
    ] },
    coreq: { nombre: "COREQ", para: "entrevistas y grupos focales (investigación cualitativa)", items: [
      ["Quién es el investigador y su relación con los participantes", /reflexividad|rol del investigador|relaci[oó]n con (los|las) participantes|posicionamiento/i],
      ["Marco metodológico", /teor[ií]a fundamentada|fenomenol|etnogr|narrativ|investigaci[oó]n.acci[oó]n|estudio de caso|an[aá]lisis tem[aá]tico/i],
      ["Cómo se eligió a los participantes", /muestreo (intencional|te[oó]rico|por conveniencia|bola de nieve)|participantes clave|criterios de selecci[oó]n/i],
      ["Número de participantes y quién se negó", /\b\d+ (participantes|entrevistad|mujeres|hombres|docentes|estudiantes)|se negaron|rechazaron participar/i],
      ["Lugar de la recolección", /(entrevistas?|grupos? focal(es)?)[^.]{0,80}(en (la|el|su|sus)|lugar)/i],
      ["Guion de entrevista", /gui[oó]n de entrevista|gu[ií]a de entrevista|preguntas orientadoras/i],
      ["Grabación y transcripción", /grabad|grabaci[oó]n|transcri/i],
      ["Notas de campo", /notas de campo|diario de campo/i],
      ["Duración de las entrevistas", /\d+\s*(a|y)\s*\d+\s*minutos|duraci[oó]n|\d+ minutos/i],
      ["Saturación", /saturaci[oó]n/i],
      ["Cómo se codificó", /codificaci[oó]n|c[oó]digos|categor[ií]as emergentes|libro de c[oó]digos/i],
      ["Software de análisis", /atlas\.?ti|nvivo|maxqda|dedoose|taguette/i],
      ["Verificación con participantes", /devoluci[oó]n|member checking|validaci[oó]n con (los|las) participantes|revisaron (las|sus) transcripciones/i],
      ["Citas de participantes que respaldan los hallazgos", /[«"“][^»"”]{20,}[»"”]\s*\((participante|P\d|E\d|entrevistad)/i],
      ["Consentimiento informado", /consentimiento informado/i]
    ] }
  };

  /** Guía sugerida según el documento y el enfoque. */
  function sugerida(texto) {
    if (/revisi[oó]n sistem[aá]tica|metaan[aá]lisis|prisma/i.test(texto)) return "prisma";
    if (/aleatori[sz]ad|ensayo (cl[ií]nico|controlado)|asignaci[oó]n aleatoria/i.test(texto)) return "consort";
    const e = window.Inv ? Inv.enfoque().id : "cuantitativo";
    if (e === "cualitativo") return "coreq";
    return "strobe";
  }

  function revisar(id, parrafos) {
    const g = GUIAS[id];
    return g.items.map(([t, re]) => {
      const p = parrafos.find(x => re.test(x.texto));
      return { t, ok: !!p, i: p ? p.i : -1 };
    });
  }

  async function abrir(idForzado) {
    const { el, tarjeta, etiqueta, irA, registrar } = H();
    const ps = (await Doc.leerParrafos()).map(p => ({ i: p.i, texto: p.texto || "" })).filter(p => p.texto.trim());
    if (ps.length < 3) throw new Error("El documento está casi vacío: escribe el método y los resultados para revisarlo con una guía de reporte.");
    const texto = ps.map(p => p.texto).join("\n");
    let id = idForzado || sugerida(texto);
    const c = el("div", "inv-cuerpo reporte");
    c.appendChild(etiqueta("reglas", "detección por palabras clave; confírmalo"));
    const sel = el("select", "ajuste"); sel.setAttribute("aria-label", "Guía de reporte");
    Object.entries(GUIAS).forEach(([k, g]) => { const o = el("option", "", `${g.nombre} · ${g.para}`); o.value = k; sel.appendChild(o); });
    sel.value = id;
    const l = el("label", "campo-pro"); l.append(el("span", "", "Guía que corresponde a tu diseño"), sel); c.appendChild(l);
    const salida = el("div", ""); c.appendChild(salida);
    const pintar = () => {
      id = sel.value; salida.innerHTML = "";
      const r = revisar(id, ps); const ok = r.filter(x => x.ok).length;
      const pun = el("div", "inv-puntaje"); pun.append(el("b", "", `${ok}`), el("span", "", `de ${r.length} elementos de ${GUIAS[id].nombre}`)); salida.appendChild(pun);
      const faltan = r.filter(x => !x.ok);
      if (faltan.length) {
        salida.appendChild(el("div", "inv-sub", "No los encontré"));
        const ul = el("ul", "reporte-lista"); faltan.forEach(x => ul.appendChild(el("li", "falta", x.t))); salida.appendChild(ul);
      }
      salida.appendChild(el("div", "inv-sub", "Los encontré"));
      const ul2 = el("ul", "reporte-lista");
      r.filter(x => x.ok).forEach(x => { const li = el("li", "ok", x.t + " "); const b = el("button", "enlace-sutil", "Ver"); b.onclick = () => irA(x.i); li.appendChild(b); ul2.appendChild(li); });
      salida.appendChild(ul2);
      salida.appendChild(el("p", "inv-nota", "Que una palabra aparezca no prueba que el elemento esté bien reportado; que no aparezca, tampoco prueba que falte con otras palabras. Úsalo como lista de chequeo antes de enviar a una revista o al jurado."));
      registrar("Guía de reporte", `${GUIAS[id].nombre}: ${ok}/${r.length}`, "reglas");
    };
    sel.onchange = pintar; pintar();
    tarjeta("Guías de reporte", c);
    H().ui.hablar(`Revisé tu documento con ${GUIAS[id].nombre}. Te muestro lo que encontré y lo que falta.`);
  }

  return { abrir, GUIAS, sugerida, revisar };
})();
