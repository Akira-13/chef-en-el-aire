// Reporte personal de la parte 4. Compilar desde la raíz del repositorio con:
// typst compile --root docs/reportes/parte_4 docs/reportes/parte_4/reporte-personal-aaron.typ docs/reportes/parte_4/reporte-personal-aaron.pdf

#let naranja = rgb("#c2571a")
#let suave = rgb("#6b5d52")
#let borde = rgb("#ead9cc")
#let fondo = rgb("#fff8f0")

#set page(paper: "a4", margin: (x: 2.2cm, y: 2.2cm), footer: context [
  #set text(size: 8.5pt, fill: suave)
  Chef en el Aire · Reporte personal · Parte 4 #h(1fr) #counter(page).display("1 / 1", both: true)
])
#set text(font: "Lato", size: 10.5pt, lang: "es")
#set par(justify: true, leading: 0.62em)
#show heading.where(level: 1): it => block(above: 1.3em, below: 0.6em, text(size: 14pt, weight: "bold", fill: naranja, it.body))
#show heading.where(level: 2): it => block(above: 1em, below: 0.5em, text(size: 11.5pt, weight: "bold", it.body))
#show link: set text(fill: naranja)
#set table(stroke: (x, y) => (bottom: 0.5pt + borde), inset: (x: 5pt, y: 4pt))
#show table.cell.where(y: 0): set text(weight: "bold", fill: naranja)
#show table: set text(size: 9.5pt)
#show table: set par(justify: false)

#block(width: 100%, fill: fondo, radius: 8pt, inset: 14pt)[
  #text(size: 20pt, weight: "bold", fill: naranja)[Reporte personal · Parte 4]
  #v(-0.4em)
  #text(size: 12pt)[Chef en el Aire, cocina manos libres · CC451 Interacción Humano-Computador]
  #v(0.2em)
  #grid(columns: (auto, 1fr), column-gutter: 10pt, row-gutter: 5pt,
    text(fill: suave)[Integrante], [Aarón Alberca (GitHub: `bxcowo`)],
    text(fill: suave)[Rama], [`aaron`],
    text(fill: suave)[Parte a cargo], [Perfil, personalización, cliente de la Comunidad, emoción inferida y documentación de estado],
    text(fill: suave)[Fecha de corte], [01/12/2026],
  )
]

= 1. Rol y responsabilidades

En el proyecto me encargué de la parte que conoce a la persona y la conecta con otras:

- *Perfil persistente y personalización* (`app/src/profile/`, `app/src/personalization/`): perfiles en IndexedDB, despensa, sugerencias, búsqueda, sustituciones, aprendizaje con el uso y control de los datos personales.
- *Cliente de la Comunidad* (`app/src/community/`): pantalla, publicar, comentar, aplaudir, compartir el logro, abrir recetas ajenas de forma segura y cola sin conexión.
- *Emoción inferida* (RF-42) y *nivel y tono editables* (RF-41).
- *Manejo por voz y gestos* de la bienvenida, el Perfil y el alias, en el cierre del proyecto.
- *Documentación*: historias de usuario y primer diagrama C4 (parte 1), reporte de implementación de la parte 4 y matriz de trazabilidad al cierre.

También propuse el *cambio de alcance del 16/11/2026*: reemplazar las salas en tiempo real por una Comunidad asíncrona. Así el área obligatoria de multiusuario se cubre con algo que funciona sin conexión y sin WebSocket.

= 2. Cronología de aportes

#table(
  columns: (auto, auto, 1fr),
  [Fecha], [Entrega], [Qué incluye],
  [13–14/10], [PR \#1 y \#2], [Historias de usuario, diagrama C4 inicial, arquitectura en el README y 3 recetas de ejemplo.],
  [05/11], [PR \#10], [Perfil persistente en IndexedDB; sugerencias, búsqueda, despensa y sustituciones según el perfil; aprendizaje con el uso; pantalla de perfil; configuración inicial de accesibilidad.],
  [16/11], [Decisión de alcance], [Comunidad asíncrona en lugar de salas. Actualicé historias, requerimientos, alcance, criterios, matriz, Gantt y README.],
  [21/11], [PR \#17], [Contratos del perfil y de la Comunidad (alias y origen de la emoción), emoción inferida, nivel y tono editables, borrado de los datos de la Comunidad y prueba de seguridad de recetas publicadas.],
  [21/11], [PR \#18], [Cliente de la Comunidad con cola sin conexión, publicar la receta adaptada con vista previa y compartir el logro.],
  [22/11], [PR \#21], [Marca «Recetas seguras para mí», aviso de aplausos nuevos y primera versión del reporte de la parte 4.],
  [26/11], [Commit], [Configuración de despliegue en Vercel con servicios de app y servidor.],
  [01/12], [Rama `aaron`], [Bienvenida, Perfil y alias por voz y gestos; «borra / exporta mis datos» y «olvida que…»; interruptor por gesto con la ✌️; «algo rápido» y «algo fácil»; matriz y reporte al cierre; presentación final.],
)

= 3. Requerimientos e historias a mi cargo

#table(
  columns: (auto, auto, auto, 1fr),
  [Historia], [Requerimientos], [Estado], [Cómo se cumple],
  [HU-01 a HU-03], [RF-01 a RF-03], [Implementado], [3 sugerencias que nunca relajan los alérgenos; búsqueda sin tildes; despensa con «tengo, falta, sustituir»; «algo rápido» y «algo fácil» por voz.],
  [HU-22], [RF-24, RF-25], [Implementado], [Ajustes guardados al instante, configuración inicial en 3 pantallas y ajustes por voz («letra más grande», «alto contraste»…).],
  [HU-23], [RF-28, RNF-17], [Implementado], [Perfil en IndexedDB con guardado medido (`profile.save`); nombre y alergias por voz o por gestos en la bienvenida.],
  [HU-24 y HU-25], [RF-29, RF-30, RNF-11], [Implementado], [«Lo que aprendí de ti» con el origen de cada dato; borrar por toque o con «olvida que…»; exportar en 1 paso y borrar en 2, con «confirmo» por voz.],
  [HU-26], [RF-31, RF-32], [Parcial], [Valoración en el historial. El cuidador (RF-32) quedó fuera del MVP.],
  [HU-27 a HU-29], [RF-33 a RF-37, RNF-09], [Implementado], [Comunidad con alias, vista previa y motivos solo con consentimiento; recetas ajenas validadas con el perfil de quien las abre; cola sin duplicados; visible en otro teléfono en 2 s.],
  [HU-33], [RF-41, RF-42], [Implementado], [Nivel y tono editables; emoción inferida por pasos repetidos u órdenes fallidas, que nunca pisa a la declarada durante 30 minutos.],
)

= 4. Decisiones de diseño

- *Una receta ajena es dato no confiable.* No dupliqué el validador. «Cocinar esta receta» la abre como adaptada y la pantalla de receta corre `findAllergens` con el perfil de quien la abre. La prueba muestra que con Rosa bloquea y con Javier no, aunque la receta no traiga etiquetas.
- *Privacidad por defecto (Ley 29733).* La Comunidad solo recibe el alias. Los motivos de los cambios, que suelen nombrar la alergia, viajan únicamente si se marca «Mostrar motivos», que empieza desmarcado. El alias rechaza el nombre real y las palabras de salud.
- *Lo explícito manda sobre lo aprendido.* Una emoción inferida nunca reemplaza a una declarada hace menos de 30 minutos, y cada dato aprendido muestra por qué se aprendió y se puede borrar.
- *Lo irreversible no se confirma con un gesto.* Un pulgar arriba se dispara sin querer más fácil que una frase. Por eso «Borrar mis datos» se confirma tocando o diciendo «confirmo», como el desbloqueo de alérgenos. El foco empieza en «Cancelar».
- *Ningún canal es obligatorio.* Con gestos no se puede dictar un nombre: el pulgar arriba sigue como «Cocinero», y se cambia después. Si la voz no reconoce un alérgeno, no marca nada y dice cuáles conoce.

= 5. Calidad y pruebas

- *298 pruebas Vitest en 24 archivos* de mis carpetas (`profile/`, `community/`, `personalization/`), nombradas por su criterio: CA-24.3, CA-25.2, CA-27.2, CA-28.1, CA-28.3, CA-29.2, CA-33.2, entre otros.
- `npm run check` en verde al cierre: formato, tipos, las 1.267 pruebas del proyecto y build.
- Probé la Comunidad con el servidor falso (`community/fakeServer.ts`) mientras la API real no estaba en `main`. En la prueba del 22/11 por el túnel con dos teléfonos, lo publicado se vio en el otro en 2 s (límite 5 s) y la cola sin conexión no duplicó.
- Al cierre tomé las capturas del reporte con Chromium a 360 px sobre `npm run demo`.

= 6. Dificultades y cómo las resolví

- *Trabajar contra contratos que aún no existían.* Los tipos de la Comunidad y los comandos llegaban en PR de otras partes. Programé contra el contrato acordado y probé con un servidor falso. Así el cliente estuvo listo antes que la API.
- *Riesgo de borrar por accidente.* Al revisar el Perfil con la navegación por foco vi que el botón «Sí, borrar mis datos» recibía el foco solo y un pulgar arriba lo activaba. Lo marqué como «solo voz» y agregué una prueba que lo comprueba.
- *Un gesto que nadie podía activar.* La ✌️ para volver existía, pero ningún perfil la traía y no había interruptor. Agregué un interruptor por gesto y la dejé activa en los perfiles nuevos.
- *Frases que no llegaban al Perfil.* «borra mis datos» terminaba en «No entendí». Hizo falta ampliar el contrato de comandos, el reconocedor de voz y el esquema del servidor, con cambios solo aditivos.

= 7. Pendientes de mi parte

#table(
  columns: (1fr, auto, 1fr),
  [Pendiente], [Requerimiento], [Siguiente paso],
  [Tiempo del envío de la cola sin conexión (≤ 10 s)], [RNF-09, CA-28.3], [Repetir la prueba con dos teléfonos y exportar `community.queueFlush`.],
  [Sesiones con una persona novata y un adulto mayor], [CU-08, CU-13 a CU-16], [Aplicar el protocolo y entregar las métricas al informe de usabilidad.],
  [Recorrido manos libres en el teléfono], [RF-24], [Bienvenida, alergias, ajustes y alias solo con voz y solo con gestos.],
  [Confirmar con el docente el alcance del multiusuario], [RF-33 a RF-37], [Validar que la Comunidad asíncrona cubre el área.],
)

= 8. Aprendizajes

- Diseñar para varios canales obliga a pensar cada acción dos veces: qué pasa si llega por voz y qué pasa si llega por un gesto mal leído. Esa segunda pregunta detectó los dos riesgos más serios de mi parte.
- Separar la lógica pura de la interfaz (reglas en `accessibility.ts`, `dietary.ts`, `learned.ts`, `queue.ts`) permitió probar casi todo sin el navegador y cambiar la interfaz sin miedo.
- Un contrato pequeño y acordado temprano (tipos, rutas y firmas de componentes) dejó trabajar en paralelo a cuatro personas con pocos conflictos.
