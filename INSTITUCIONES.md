# Romus para universidades y equipos de investigación

Ficha para quien decide si una institución puede usar Romus. Describe la versión 3.12. No es una certificación ni una auditoría externa.

## Qué datos salen del equipo

| Destino | Qué recibe | Cuándo |
|---|---|---|
| La IA que elige cada persona (Claude, Gemini, OpenAI…) | El texto necesario para la orden: el documento completo si es corto; si es largo, su índice y los apartados que hagan falta | Solo al dar una orden que use IA |
| La IA de transcripción | El audio de cada frase | Solo si se usa la voz con el oído de Romus |
| OpenAlex y Crossref | Palabras clave, títulos y DOI | Al buscar o verificar fuentes |

Romus no tiene servidor propio: las peticiones van directo del equipo al proveedor. Las condiciones de uso y conservación son las del proveedor. Una institución que necesite un contrato debe usar su propia cuenta. Para que el texto no salga del equipo, se puede conectar una IA local (Ollama o LM Studio).

## Datos personales

Antes de enviar texto a una IA en la nube, Romus cambia por marcas los correos, los celulares colombianos, los teléfonos con indicativo internacional, los documentos de identidad con su rótulo y los nombres que la persona escriba en *Ajustes → Datos personales*. En Word se ven los datos originales.

**Límites:** no descubre nombres, direcciones ni datos de salud por sí solo, y no actúa sobre el audio. Es una ayuda, no una anonimización: con participantes, el corpus debe anonimizarse antes y según lo aprobado por el comité de ética.

## Qué se guarda y dónde

| Lugar | Contenido |
|---|---|
| El equipo (almacenamiento local de Word) | Claves de IA sin cifrar, configuración, conversación de las últimas dos horas, copia de la biblioteca y documentos cargados |
| El archivo .docx | Datos del proyecto, registro de uso de IA, registro de búsquedas y biblioteca de fuentes |

Lo guardado en el .docx viaja con él. Antes de publicar el archivo, se puede quitar con *Archivo → Información → Inspeccionar documento* o entregar un PDF. En equipos compartidos no conviene dejar claves guardadas.

## Integridad académica

- **Citas**: Romus no escribe en Word citas sin una fuente real, ni cita estudios retractados.
- **Cifras**: no escribe porcentajes ni estadísticos sin respaldo, ni la cifra de un estudio con la cita de otro.
- **Modo Tutor**: activado por defecto; no redacta apartados de la tesis. El estudiante puede cambiarlo: la institución todavía no puede bloquearlo.
- **Declaración de uso de IA**: tareas, modelo, apartados y palabras propuestas. Lo que solo el autor sabe queda «por confirmar».
- **Registro de búsquedas**: base, consulta exacta, límites, fecha y resultados, descargable en CSV.

Romus lee los resúmenes de las fuentes, no los artículos completos, salvo que se cargue el PDF. No reemplaza una revisión sistemática.

## Trabajo en equipo

La biblioteca viaja en el documento y se exporta en RIS a Zotero, Mendeley o EndNote. *Ajustes → Copiar sin claves* da a todo el grupo la misma configuración. Si dos personas editan la biblioteca a la vez, queda la versión más reciente.

## Permiso de uso

Romus tiene todos los derechos reservados. Una institución necesita un permiso escrito del autor para adoptarlo o instalarlo a sus miembros. El uso personal está permitido. Las condiciones están en el archivo `LICENSE` del repositorio.

## Pendiente

- Auditoría de seguridad externa y prueba con lectores de pantalla.
- Política institucional que fije el modo Tutor y las IA permitidas.
- Bases con suscripción (Scopus, Web of Science) y PubMed.
