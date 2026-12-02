// Reporte final del proyecto Chef en el Aire. Compilar desde la raíz del repositorio con:
// typst compile --root . docs/reportes/parte_4/reporte-proyecto.typ docs/reportes/parte_4/reporte-proyecto.pdf

#let naranja = rgb("#c2571a")
#let tinta = rgb("#2b2118")
#let suave = rgb("#6b5d52")
#let borde = rgb("#ead9cc")
#let crema = rgb("#fff8f0")
#let verde = rgb("#2e7d4f")
#let ocre = rgb("#8a6a14")

#set document(title: "Chef en el Aire · Reporte final del proyecto", author: "Equipo Chef en el Aire")
#set page(paper: "a4", margin: (x: 2.2cm, y: 2.3cm), footer: context {
  if counter(page).get().first() > 1 {
    set text(size: 8.5pt, fill: suave)
    [Chef en el Aire · Reporte final del proyecto #h(1fr) #counter(page).display("1 / 1", both: true)]
  }
})
#set text(font: "Lato", size: 10.5pt, fill: tinta, lang: "es", region: "pe")
#set par(justify: true, leading: 0.62em)
#set heading(numbering: "1.1.")
#show heading.where(level: 1): it => block(above: 1.8em, below: 0.8em, text(size: 16pt, weight: "bold", fill: naranja, it))
#show heading.where(level: 2): it => block(above: 1.2em, below: 0.55em, text(size: 12pt, weight: "bold", it))
#show link: set text(fill: naranja)
#set table(stroke: (x, y) => (bottom: 0.5pt + borde), inset: (x: 5pt, y: 4pt))
#show table.cell.where(y: 0): set text(weight: "bold", fill: naranja)
#show table: set text(size: 9.3pt)
#show table: set par(justify: false)
// Las tablas son cortas: mejor completas en la página siguiente que partidas.
#show table: it => block(breakable: false, it)
#show figure.caption: set text(size: 9pt, fill: suave)

#let ok = text(fill: verde, weight: "bold")[Implementado]
#let parcial = text(fill: ocre, weight: "bold")[Parcial]
#let nota(cuerpo) = block(width: 100%, fill: crema, radius: 6pt, inset: 10pt, cuerpo)
#let telefono(ruta, pie-foto) = figure(
  box(clip: true, radius: 6pt, stroke: 0.6pt + borde, image(ruta, width: 100%)),
  caption: pie-foto,
)

// Portada
#page(fill: crema, footer: none)[
  #v(5.5cm)
  #align(center)[
    #text(size: 34pt, weight: "bold", fill: naranja)[Chef en el Aire]
    #v(0.3em)
    #text(size: 16pt)[Cocina manos libres con voz, gestos y toque]
    #v(1.2em)
    #text(size: 13pt, weight: "bold")[Reporte final del proyecto]
    #v(0.3em)
    #text(size: 11pt, fill: suave)[CC451 Interacción Humano-Computador · 01/12/2026]
  ]
  #v(2.5cm)
  #align(center, block(width: 75%, table(
    columns: (1fr, 1.6fr),
    align: left,
    [Integrante], [Parte del proyecto],
    [Amir Canto], [Interfaz, porciones, rutas, PWA y auditorías],
    [Jarem Villalobos], [Voz, gestos, salida, modo prueba y protocolo de usabilidad],
    [Diego García], [Servidor de la Comunidad, asistente con LLM y arquitectura],
    [Aarón Alberca], [Perfil, personalización, cliente de la Comunidad y reportes],
  )))
  #v(1fr)
  #align(center, text(size: 9pt, fill: suave)[Repositorio: #link("https://github.com/Akira-13/chef-en-el-aire")[github.com/Akira-13/chef-en-el-aire]])
]

#outline(title: [Contenido], indent: auto, depth: 2)
#pagebreak()

= Resumen

Chef en el Aire es una aplicación web progresiva (PWA) para teléfonos Android con Chrome. Permite seguir una receta paso a paso *sin tocar la pantalla*: se maneja con la voz, con gestos en el aire reconocidos por la cámara y, como respaldo, con el toque. Un asistente con un modelo de lenguaje (LLM) adapta la receta al perfil de cada persona, y un validador que corre en el dispositivo bloquea los alérgenos aunque el LLM se equivoque.

El proyecto siguió un proceso de diseño centrado en el usuario: análisis de stakeholders y PACT, revisión de sistemas similares, 62 requerimientos, 37 historias de usuario con criterios de aceptación, 16 criterios de usabilidad medibles, tres alternativas de diseño y una implementación verificada con pruebas automáticas.

#nota[
  *Estado al 01/12/2026.* De los 62 requerimientos, *57 están implementados*, 4 son parciales, ninguno está pendiente y 1 quedó fuera del MVP (el rol de cuidador, RF-32). Hay *1.267 pruebas automáticas* y todas pasan. Falta medir con usuarios: las sesiones de usabilidad no se hicieron, así que siete requerimientos no funcionales siguen con la métrica por medir.
]

Las tres ideas que guían el producto:

+ *Ninguna acción depende de un solo canal.* Toda acción esencial funciona al menos por dos canales (RF-24), porque una barrera en uno no debe dejar a nadie fuera de la receta.
+ *La seguridad alimentaria no depende del LLM ni de un gesto.* Los alérgenos se detectan en el dispositivo. Lo irreversible (cocinar con un alérgeno o borrar los datos) solo se confirma tocando o diciendo «confirmo».
+ *Privacidad por defecto.* El video de la cámara nunca sale del teléfono, la clave del LLM vive solo en el servidor y la Comunidad solo recibe un alias.

= Problema y propuesta

Cocinar ocupa las manos: están mojadas, con masa o sosteniendo algo caliente. Tocar el teléfono para avanzar un paso ensucia la pantalla y corta el ritmo. Para muchas personas, además, la pantalla táctil es una barrera en sí: quien tiene artritis o temblor, quien ve poco y quien no oye la alarma de un temporizador.

La propuesta combina cuatro piezas que, según el análisis de sistemas similares, ninguna solución actual reúne:

- *Control manos libres por voz y por gestos*, con el toque como respaldo. La voz ya es un estándar en los asistentes; los gestos en el aire como canal completo casi no existen, y son el canal natural para personas sordas o con dificultades del habla.
- *Adaptación con IA con seguridad verificable*: el LLM adapta la receta, pero un validador local revisa cada ingrediente y cada paso.
- *Accesibilidad desde el diseño*, no como añadido: subtítulos para todo lo que suena, anuncios por lector de pantalla, letra grande y alto contraste.
- *Diseño emocional* en los tres niveles de Norman (visceral, conductual y reflexivo) y una Comunidad para compartir lo cocinado.

= Investigación de usuarios

== Stakeholders

Se identificaron 16 stakeholders en capas: primarios (usan la app), secundarios, facilitadores y terciarios. Los primarios definen la mayoría de las decisiones:

#table(
  columns: (auto, 1.2fr, 2fr),
  [ID], [Stakeholder], [Necesidad que cambia el diseño],
  [S01], [Cocinero novato], [Saber «cuándo está listo» y resolver dudas sin salir del paso],
  [S02], [Cocinero experimentado], [Rapidez y lectura breve, sin explicaciones obvias],
  [S03], [Persona con alergias], [Garantía de que la receta adaptada no lleva su alérgeno],
  [S04], [Discapacidad motriz], [Controlar sin gestos finos ni tocar la pantalla],
  [S05], [Discapacidad visual], [Pasos y temporizadores por audio; ubicarse sin mirar],
  [S06], [Discapacidad auditiva], [Alarmas y respuestas visibles, sin depender del sonido],
  [S07], [Discapacidad del habla], [Controlar sin depender del reconocimiento de voz],
  [S08], [Adulto mayor], [Letra grande, pocos pasos y sensación de control],
)

== Personas de prueba

Cuatro perfiles de prueba representan a los grupos primarios y acompañan todo el desarrollo y las pruebas:

#table(
  columns: (auto, 1.3fr, 1.4fr, 1.6fr),
  [Perfil], [Condición], [Canal preferido], [Qué pone a prueba],
  [Rosa], [Artritis en las manos], [Voz], [Pocos gestos; su esposo no puede tomar leche],
  [Diego], [Ninguna declarada; alergia severa al maní], [Gestos], [Bloqueo del alérgeno y adaptación],
  [Carmen], [Baja visión], [Voz y audio], [Lectura, contraste y anuncios],
  [Javier], [Sordo, habla poco inteligible], [Gestos], [Subtítulos, alertas visuales y control sin voz],
)

== Análisis PACT

- *Personas:* diferencias físicas (destreza, visión, audición, habla), psicológicas (ansiedad ante el error, familiaridad tecnológica) y sociales (cocinar en familia).
- *Actividades:* leer el paso, esperar un tiempo, preguntar una duda, sustituir un ingrediente y celebrar. Son actividades con las manos ocupadas, interrumpidas y en las que un error puede tener consecuencias físicas.
- *Contextos:* cocina con ruido y vapor, teléfono apoyado a 1–2 m, conexión variable y español peruano.
- *Tecnologías:* MediaPipe en el navegador para los gestos, Web Speech API para la voz, síntesis de voz, un LLM detrás de una capa de abstracción y una PWA con caché sin conexión.

= Sistemas similares

Se compararon nueve sistemas: pantallas inteligentes con asistente, SideChef, Kitchen Stories y Tasty, Cookpad, Samsung Food, Thermomix con Cookidoo, asistentes de IA conversacionales, Paprika y las videollamadas que las familias usan para cocinar juntas. Conclusiones:

+ *La voz ya es un estándar; los gestos no.* Es la diferenciación principal del proyecto.
+ *Nadie combina IA adaptativa con seguridad alimentaria verificable.* Los chatbots adaptan sin garantías; las apps de recetas tienen estructura, pero adaptan poco.
+ *La accesibilidad suele ser un añadido*, con un solo canal de entrada.
+ *El diseño emocional fideliza*: la sensación de logro al terminar es parte del producto.

= Requerimientos y alcance

== Requerimientos e historias

#table(
  columns: (1.4fr, 1fr, 2.4fr),
  [Artefacto], [Cantidad], [Contenido],
  [Requerimientos funcionales], [44 (RF-01 a RF-44)], [Recetas, adaptación con LLM, modo cocina, voz, gestos, accesibilidad, perfil, Comunidad, diseño emocional y PWA],
  [Requerimientos no funcionales], [18 (RNF-01 a RNF-18)], [Latencias, tasas de acierto, detección de alérgenos, legibilidad, WCAG, privacidad, carga, navegadores y persistencia],
  [Historias de usuario], [37 en 10 épicas], [Cada una con criterios de aceptación CA-nn.m comprobables],
  [Criterios de usabilidad], [16 (CU-01 a CU-16)], [Eficacia, eficiencia, errores, aprendizaje, legibilidad, accesibilidad por grupo, SUS, NASA-TLX y emoción],
)

Las épicas son: E1 Recetas y despensa, E2 Adaptación con LLM, E3 Modo cocina y temporizadores, E4 Voz, E5 Gestos, E6 Accesibilidad, E7 Personalización continua, E8 Multiusuario (Comunidad), E9 Diseño emocional y E10 PWA y calidad. La matriz de trazabilidad relaciona los 62 requerimientos con al menos una historia, sin requerimientos huérfanos.

== Alcance y cambio de alcance

El MVP incluye 10 recetas estructuradas, el modo cocina, la voz y 4 gestos básicos, la accesibilidad multimodal, la adaptación con LLM y la validación de alérgenos, el perfil persistente, la Comunidad, el diseño emocional y la PWA instalable. Quedan fuera el cuidador que configura el perfil de otra persona (RF-32), el análisis facial de emociones (por privacidad), la videollamada, otros idiomas y la aplicación nativa.

#nota[
  *Cambio de alcance (16/11/2026).* Las salas para cocinar en tiempo real se reemplazaron por una *Comunidad asíncrona*: publicar la receta adaptada, comentar, aplaudir y compartir logros por REST con sondeo y cola sin conexión. Se conservaron los identificadores (RF-33 a RF-37, RNF-09, HU-27 a HU-29). Las salas exigían un servidor WebSocket y pruebas con varios dispositivos a la vez, que no cabían en el tiempo restante. La Comunidad sigue cubriendo el área obligatoria de multiusuario.
]

= Diseño

== Tres alternativas

Se bocetaron tres alternativas para la pantalla principal y se compararon con los criterios de usabilidad:

#grid(
  columns: (1fr, 1fr, 1fr),
  gutter: 10pt,
  figure(image("../../../diseno/bocetos/alternativa-a-voz-primero.png", width: 100%), caption: [A · Voz primero, tarjeta única]),
  figure(image("../../../diseno/bocetos/alternativa-b-gestos-camara.png", width: 100%), caption: [B · Gestos con cámara visible]),
  figure(image("../../../diseno/bocetos/alternativa-c-tablero-calido.png", width: 100%), caption: [C · Tablero cálido ilustrado]),
)

*Se eligió la alternativa C* por cuatro motivos: no sacrifica la legibilidad a 1–2 m (B sí, por el espacio de la cámara); cubre el diseño emocional y el multiusuario; no privilegia visualmente un canal sobre otro; y evita el riesgo de privacidad de una cámara siempre visible. De A se conservó la jerarquía tipográfica limpia y de B, la confirmación breve del gesto reconocido.

== Principios que guiaron la implementación

- *Teléfono primero:* diseño desde 360 px, objetivos táctiles de al menos 44 px y texto del paso de al menos 32 px.
- *Contraste:* al menos 4,5:1 en el tema normal y 7:1 en alto contraste, con tokens de color únicos para toda la app.
- *Un solo vocabulario de comandos:* voz, gesto, toque y teclado se traducen a los mismos comandos antes de llegar a las pantallas.
- *Todo sonido tiene un equivalente visual* y todo cambio de estado se anuncia por ARIA.

= Arquitectura

El código es un monorepo con tres paquetes:

#table(
  columns: (auto, 2.6fr),
  [Paquete], [Responsabilidad],
  [`app/`], [PWA en React 19 con Vite y Zustand: pantallas, entrada por voz y gestos (MediaPipe en un Web Worker), salida por voz y subtítulos, perfil en IndexedDB y cliente de la Comunidad.],
  [`server/`], [API en Express con TypeScript: asistente (adaptar, preguntar, explicar), intención por LLM, API de la Comunidad y cabeceras de seguridad. Guarda la clave del LLM.],
  [`shared/`], [Tipos y lógica pura usados por cliente y servidor: comandos, detector de alérgenos, escalado de porciones y contrato de la Comunidad.],
)

Decisiones de arquitectura:

- *Bus de comandos.* Cada canal de entrada publica un comando en el bus y las pantallas lo consumen. Ninguna pantalla sabe de qué canal vino, así que agregar un canal no toca las pantallas (RF-12).
- *Capa de proveedores de LLM.* DeepSeek es el proveedor principal y Ollama el respaldo local, cada uno con su límite de tiempo. Un proveedor nuevo es un adaptador, sin cambios en la interfaz (RNF-14). Si ambos fallan, la receta original sigue disponible.
- *Validación local de alérgenos.* `findAllergens` revisa lo declarado, el nombre de cada ingrediente y el texto de los pasos. Nunca confía en lo que devuelve el modelo (RNF-06).
- *Intención por LLM como último recurso.* Si ninguna regla local reconoce una frase, el servidor pide al LLM que la traduzca a un comando permitido en esa pantalla. Nunca puede devolver «confirmo».
- *Comunidad asíncrona.* REST con sondeo cada 3 s solo con la pantalla visible; cada envío lleva un `clientId` para que la cola sin conexión no duplique.

El detalle C4 (contexto, contenedores y componentes) está en `docs/reportes/parte_4/arquitectura-c4.md`.

= Implementación

== Estado por épica

#table(
  columns: (auto, 2.2fr, auto),
  [Épica], [Qué se implementó], [Estado],
  [E1 Recetas y despensa], [3 sugerencias que nunca relajan los alérgenos, búsqueda sin tildes, despensa por voz («tengo papa y pollo»), «algo rápido» y «algo fácil».], ok,
  [E2 Adaptación con LLM], [Adaptación con porciones y por voz, antes y después con su motivo, bloqueo de alérgenos hasta «confirmo», asistente con el paso como contexto y respaldo entre proveedores.], ok,
  [E3 Modo cocina], [Un paso a la vez en letra grande, señal de listo, varios temporizadores con nombre en un Web Worker y alerta persistente.], ok,
  [E4 Voz], [Palabra «chef», lectura breve o detallada, confirmación con baja confianza, sugerencia del gesto equivalente tras dos fallos e intención por LLM.], ok,
  [E5 Gestos], [Deslizar, palma, pulgar arriba, mano alzada y ✌️ para volver; MediaPipe en un Web Worker; gesto de activación y bloqueo; indicador de cámara.], ok,
  [E6 Accesibilidad], [Ajustes por persona, configuración inicial guiada, subtítulos, regiones ARIA, canal alterno ante fallas y navegación por foco en todas las pantallas.], ok,
  [E7 Personalización], [Perfil persistente, aprendizaje con el uso, «Lo que aprendí de ti» con su origen, exportar en 1 paso y borrar en 2, también por voz.], ok,
  [E8 Comunidad], [Publicar con vista previa y solo el alias, validar recetas ajenas con el perfil de quien las abre, comentar, aplaudir, compartir el logro y cola sin conexión.], ok,
  [E9 Diseño emocional], [Paleta cálida y alto contraste, microinteracciones, celebración saltable de máximo 5 s, emoción inferida del uso que ajusta el tono y la velocidad de lectura.], ok,
  [E10 PWA y calidad], [Instalable, recetas y cocina sin conexión, carga diferida de pantallas, modo prueba de voz y gestos, resumen de métricas contra umbrales.], parcial,
)

== La app en uso

#grid(
  columns: (1fr, 1fr, 1fr, 1fr),
  gutter: 8pt,
  telefono("capturas/bienvenida-alergias.png", [Bienvenida: alergias por voz o gestos]),
  telefono("capturas/receta-porciones.png", [Receta con porciones]),
  telefono("capturas/cocina.png", [Modo cocina con voz y cámara]),
  telefono("capturas/celebracion-logro.png", [Celebración y compartir]),
)
#grid(
  columns: (1fr, 1fr, 1fr, 1fr),
  gutter: 8pt,
  telefono("capturas/comunidad.png", [Comunidad: «Contiene leche (para esposo)»]),
  telefono("capturas/perfil-aprendido.png", [Lo que aprendí de ti]),
  telefono("capturas/perfil-gestos.png", [Gestos que se activan uno a uno]),
  telefono("capturas/perfil-borrar.png", [Borrar pide «confirmo»]),
)

== Manejo sin tocar la pantalla

Al cierre, todas las pantallas se recorren solo con voz o solo con gestos:

- *Navegación por foco:* «siguiente», «anterior» y «confirmo», o deslizar y pulgar arriba, recorren y activan cualquier control. Los controles críticos están marcados como «solo voz» y el pulgar arriba no los activa.
- *Rutas globales:* «ir al inicio», «abre mi perfil», «volver» y la ✌️ sostenida.
- *Comandos propios por pantalla:* «abre la segunda», «empieza a cocinar», «adapta la receta», «para 2 porciones», «me llamo Rosa», «soy alérgico al maní», «letra más grande», «mi alias es…», «borra mis datos», «olvida que…».
- *Sin teclado:* con gestos no se puede dictar un nombre, así que el pulgar arriba sigue como «Cocinero», que se cambia después.

= Verificación

== Pruebas automáticas

#table(
  columns: (1fr, auto, auto),
  [Paquete], [Archivos], [Pruebas],
  [`app/`], [77], [924],
  [`server/`], [13], [200],
  [`shared/`], [5], [143],
  [*Total*], [*95*], [*1.267*],
)

Las pruebas se nombran por el criterio que verifican, por ejemplo `(CA-06.3)`. El comando `npm run check` revisa formato y tipos, corre todas las pruebas y genera el build, y la integración continua ejecuta lo mismo. Destacan la matriz de 10 recetas × 4 perfiles, que detecta el 100 % de los alérgenos también con recetas dañadas a propósito (CA-06.3), y las pruebas de que ni el gesto ni la intención por LLM pueden dar un «confirmo» (CA-06.2).

== Latencia del asistente (RNF-03)

#table(
  columns: (auto, auto, auto, auto, auto),
  [Proveedor], [Ruta], [p90], [Umbral], [Resultado],
  [Remoto], [`ask`], [2,3 s], [8 s], text(fill: verde)[Cumple],
  [Remoto], [`adapt`], [7,9 s], [8 s], text(fill: verde)[Cumple],
  [Remoto], [`intent`], [1,4 s], [3 s], text(fill: verde)[Cumple],
  [Ollama], [`ask`], [5,6 s], [15 s], text(fill: verde)[Cumple],
  [Ollama], [`adapt`], [≈ 69 s], [15 s], text(fill: rgb("#a33a1a"))[No cumple],
  [Ollama], [`intent`], [1,2 s], [3,5 s], text(fill: verde)[Cumple],
)

Medición del 01/12/2026, con Ollama (`llama3.2:3b`) en CPU. Ollama genera en `adapt` una receta válida y sin alérgenos, pero tarda unos 69 s. Si no llega a tiempo, quedan los sustitutos del recetario, que se calculan en el dispositivo.

== Comunidad en dos teléfonos (RNF-09)

En la prueba del 22/11/2026 por un túnel HTTPS, una publicación y un comentario aparecieron en el otro teléfono en *2 s* (límite 5 s), y la cola sin conexión envió todo sin duplicados. Falta registrar el tiempo de ese envío contra el límite de 10 s.

== Auditorías

- *Lighthouse móvil* (24/11/2026, sobre la build, emulado con 4G simulado): accesibilidad 100, rendimiento 82, mejores prácticas 81 y SEO 91. El LCP de 4,8 s supera la meta de 3 s. El paquete principal bajó de 120 kB a 90,6 kB gzip.
- *Sin conexión* (simulado con Playwright): la receta, la cocina, los pasos y el temporizador funcionan sin red.
- *WCAG 2.1 AA:* la revisión estática cumple en casi todos los criterios; faltan las pruebas con lector de pantalla en el teléfono.
- *Seguridad:* CSP, COOP, nosniff, Referrer-Policy y Permissions-Policy en todas las respuestas; la clave del LLM nunca llega al cliente.

= Estado de los requerimientos

#table(
  columns: (1.6fr, auto, auto, auto),
  [Estado], [RF], [RNF], [Total],
  [Implementado], [43], [14], [57],
  [Parcial], [0], [4], [4],
  [Pendiente], [0], [0], [0],
  [Fuera del MVP], [1], [0], [1],
  [*Total*], [*44*], [*18*], [*62*],
)

- *Parciales:* WCAG 2.1 AA con lector de pantalla (RNF-08), carga en 3 s con 4G (RNF-10), Chrome, Edge y Safari desde 360 px (RNF-13) y puntaje emocional (RNF-16).
- *Implementados con la métrica por medir con usuarios:* latencia de voz y de gestos (RNF-01, RNF-02), aciertos de voz y gestos (RNF-04, RNF-05), onboarding (RNF-12), canal alterno (RNF-15) y temporizador (RNF-18).
- *Fuera del MVP:* el cuidador que configura el perfil de otra persona (RF-32).

El detalle por requerimiento está en la matriz de trazabilidad (`docs/10-matriz-trazabilidad.md`) y la evidencia por historia, con enlaces al código y a las pruebas, en `docs/reportes/parte_4/reporte-implementacion.md`.

= Evaluación con usuarios

El protocolo (`docs/11-protocolo-usabilidad.md`) mide los 16 criterios con al menos 8 participantes anónimos (P01 a P08), al menos uno por grupo S04 a S07, con consentimiento informado y sin guardar nombres, DNI, teléfonos ni videos. Cada sesión dura unos 45 minutos: bienvenida, una receta completa, modos prueba de voz y de gestos, Comunidad con dos teléfonos y cuestionarios (NASA-TLX, SUS y experiencia emocional).

La app ya trae lo necesario para medir: modo prueba de voz (20 pedidos, con ruido bajo y alto), modo prueba de gestos (40 repeticiones y 5 minutos de cocina) y un resumen de métricas que calcula p50, p90 y p95 y los compara con cada umbral.

#nota[*Estado:* las sesiones con usuarios no se realizaron. Los criterios CU-01 a CU-16 y los siete RNF con la métrica por medir quedan para esa evaluación.]

= Cronograma

#table(
  columns: (1.6fr, auto, 2fr),
  [Fase], [Inicio], [Resultado],
  [Concepción del tema], [21/09], [Idea y propuesta de valor],
  [Investigación, requerimientos e historias], [05/10], [Documentos 01 a 10],
  [Esqueleto de la PWA y datos], [15/10], [PWA instalable con recetario de prueba],
  [Modo cocina, voz y gestos], [22/10], [Receta completa por voz y por gestos],
  [LLM, alérgenos y perfil], [05/11], [Adaptación segura y perfil que aprende],
  [Comunidad y diseño emocional], [15/11], [Publicar, comentar, compartir y celebrar],
  [Cierre manos libres], [30/11], [Todas las pantallas por voz y gestos],
  [Pruebas de usabilidad], [25/11], [Pendiente],
  [Entrega final], [02/12], [Reportes, presentación y versión final],
)

= Conclusiones y trabajo futuro

== Conclusiones

+ *Se puede cocinar sin tocar la pantalla.* Cada pantalla responde a la voz y a los gestos. La navegación por foco resolvió el control por gestos de forma general, sin inventar un gesto por pantalla.
+ *La seguridad alimentaria es independiente de la IA.* El LLM agrega valor al adaptar y responder, pero nunca decide si una receta es segura ni puede confirmar en lugar de la persona.
+ *La accesibilidad pensada desde el inicio mejora el producto para todos.* Los subtítulos, la letra grande y los canales redundantes sirven también a quien cocina con las manos ocupadas y ruido alrededor.
+ *Reducir el alcance a tiempo fue una buena decisión.* La Comunidad asíncrona cubrió el multiusuario con menos riesgo que las salas en tiempo real, y funciona sin conexión.
+ *Lo que falta es medir, no programar.* La app tiene la instrumentación; falta aplicar el protocolo con personas reales.

== Trabajo futuro

#table(
  columns: (1.6fr, auto, 1.6fr),
  [Pendiente], [Requerimiento], [Siguiente paso],
  [Sesiones con usuarios], [CU-01 a CU-16], [Aplicar el protocolo y escribir el informe de usabilidad],
  [Tiempo de la cola sin conexión], [RNF-09], [Medir en dos teléfonos],
  [Carga en 3 s con 4G], [RNF-10], [Lighthouse en un teléfono real],
  [Navegadores], [RNF-13], [Probar Chrome, Edge y Safari desde 360 px],
  [WCAG con lector de pantalla], [RNF-08], [Revisión con TalkBack],
  [Ollama en `adapt`], [RNF-03], [GPU o un modelo más pequeño],
  [Cuidador], [RF-32], [Fuera del MVP],
)
