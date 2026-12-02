// Presentación de la parte 4 de Chef en el Aire. Compilar desde la raíz del repositorio con:
// typst compile docs/reportes/parte_4/presentacion.typ docs/reportes/parte_4/presentacion.pdf

#let crema = rgb("#fff8f0")
#let naranja = rgb("#c2571a")
#let tinta = rgb("#2b2118")
#let suave = rgb("#6b5d52")
#let borde = rgb("#ead9cc")
#let verde = rgb("#2e7d4f")
#let ocre = rgb("#8a6a14")
#let gris = rgb("#5f5650")
#let fondo-nota = rgb("#f3e9e0")

#set page(paper: "presentation-16-9", fill: crema, margin: (x: 1.1cm, top: 0.9cm, bottom: 1.1cm))
#set text(font: "Lato", size: 17pt, fill: tinta, lang: "es")
#set par(leading: 0.55em)

#let total = 15
#let pie(n) = place(bottom, dy: 0.55cm, grid(
  columns: (1fr, 1fr),
  text(size: 9pt, fill: suave)[Chef en el Aire · Parte 4],
  align(right, text(size: 9pt, fill: suave)[#n / #total]),
))

#let slide(n, seccion, titulo, cuerpo) = {
  pagebreak(weak: true)
  text(size: 9pt, fill: suave, seccion)
  v(-0.35em)
  text(size: 26pt, weight: "bold", titulo)
  v(0.2em)
  cuerpo
  pie(n)
}

#let estado(e) = {
  let color = if e == "Implementado" { verde } else if e == "Parcial" { ocre } else { gris }
  box(fill: color, radius: 8pt, inset: (x: 6pt, y: 3pt), text(size: 9pt, weight: "bold", fill: white, e))
}

#let tarjeta(etiqueta, e, titulo, cuerpo) = block(
  width: 100%, fill: white, stroke: 0.8pt + borde, radius: 9pt, inset: (x: 11pt, y: 9pt), breakable: false,
)[
  #grid(columns: (1fr, auto), align: (left, right),
    text(size: 10.5pt, weight: "bold", fill: naranja, etiqueta), if e != none { estado(e) })
  #v(-0.15em)
  #text(size: 15pt, weight: "bold", titulo)
  #v(-0.45em)
  #text(size: 12.5pt, fill: suave, cuerpo)
]

#let telefono(ruta, pie-foto, alto: 9.4cm) = align(center)[
  #box(clip: true, radius: 10pt, stroke: 0.8pt + borde, image(ruta, height: alto))
  #v(-0.3em)
  #block(width: 6.2cm, text(size: 10.5pt, fill: suave, pie-foto))
]

#let cifra(valor, texto, color) = block(
  width: 100%, fill: white, stroke: 0.8pt + borde, radius: 9pt, inset: 8pt,
  align(center)[#text(size: 36pt, weight: "bold", fill: color, valor) \ #v(-0.6em) #text(size: 12pt, fill: suave, texto)],
)

#let caja(titulo, cuerpo) = block(
  width: 100%, stroke: 1pt + naranja, radius: 9pt, inset: 8pt, fill: white,
  align(center)[#text(size: 13pt, weight: "bold", titulo) \ #text(size: 11.5pt, fill: suave, cuerpo)],
)

#let nota(cuerpo) = block(width: 100%, fill: fondo-nota, radius: 9pt, inset: 11pt, text(size: 14pt, cuerpo))

#let tabla(..filas) = {
  set text(size: 12pt)
  table(
    columns: filas.pos().first().len(),
    stroke: (x, y) => (bottom: 0.6pt + borde),
    inset: (x: 7pt, y: 5pt),
    fill: none,
    ..filas.pos().enumerate().map(((i, fila)) => fila.map(c =>
      if i == 0 { text(weight: "bold", fill: naranja, c) } else { c })).flatten(),
  )
}

// 1 · Portada
#align(center + horizon)[
  #text(size: 46pt, weight: "bold", fill: naranja)[Chef en el Aire]
  #v(0.2em)
  #text(size: 21pt)[Cocina manos libres con voz, gestos y toque]
  #v(0.6em)
  #text(size: 13pt, fill: suave)[Parte 4 · Cierre del proyecto · CC451 IHC · 01/12/2026]
]

// 2 · Cobertura
#slide(2, [Panorama], [Cobertura de requerimientos])[
  #grid(columns: (1fr, 1fr, 1fr, 1fr), gutter: 12pt,
    cifra([57], [implementados de 62], verde),
    cifra([4], [parciales], ocre),
    cifra([0], [pendientes], gris),
    cifra([1], [fuera del MVP (RF-32)], suave))
  #v(0.3em)
  #tabla(
    ([Indicador], [Total], [Implementado], [Parcial], [Fuera del MVP]),
    ([Funcionales (RF)], [44], [43], [0], [1]),
    ([No funcionales (RNF)], [18], [14], [4], [0]),
    (text(weight: "bold", fill: naranja)[Total], [62], [57], [4], [1]),
  )
  #v(0.2em)
  #grid(columns: (1fr, 1fr), gutter: 18pt,
    text(size: 13pt)[#text(weight: "bold", fill: naranja)[Parciales:] WCAG 2.1 AA en dispositivo (RNF-08), carga ≤ 3 s en 4G (RNF-10), navegadores (RNF-13) y puntaje emocional (RNF-16).],
    text(size: 13pt)[#text(weight: "bold", fill: naranja)[Por medir con usuarios:] latencia de voz y gesto, aciertos de voz y gestos, onboarding, canal alterno y temporizador (RNF-01, 02, 04, 05, 12, 15, 18).])
]

// 3 · Qué cambió
#slide(3, [Panorama], [De la parte 3 a la parte 4])[
  #tabla(
    ([Tema], [Parte 3], [Parte 4]),
    ([Requerimientos], [47 implementados, 9 sin implementar], [57 implementados, 0 pendientes]),
    ([Pruebas Vitest], [513 en 40 archivos], [1.267 en 95 archivos]),
    ([Manos libres], [Cocina, celebración y ayuda], [Todas las pantallas, por voz y por gestos]),
    ([Multiusuario], [Sin implementar], [Comunidad asíncrona, visible en 2 s]),
    ([Porciones], [Solo en el servidor], [Selector y «para N porciones»]),
    ([Emoción], [Solo la declarada], [Inferida del uso: tono y lectura más lenta]),
    ([Gestos], [MediaPipe en el hilo principal], [MediaPipe en un Web Worker y ✌️ para volver]),
  )
  #v(0.3em)
  #nota[#text(weight: "bold", fill: naranja)[Cambio de alcance (16/11/2026).] Las salas en tiempo real se reemplazaron por una Comunidad asíncrona: cubre el multiusuario sin WebSocket y funciona sin conexión.]
]

// 4 · Arquitectura
#slide(4, [Panorama], [Arquitectura y pruebas])[
  #grid(columns: (1.35fr, 1fr), gutter: 22pt,
    [
      #grid(columns: (1fr, auto, 1fr, auto, 1fr), align: horizon, gutter: 5pt,
        caja(raw("app/"), [PWA en React: pantallas, voz, gestos (Worker), salida y perfil]),
        [→],
        caja(raw("server/"), [API Express: asistente, intención y Comunidad]),
        [→],
        caja[LLM][DeepSeek, con Ollama de respaldo])
      #v(0.2em)
      #caja(raw("shared/"), [Comandos, tipos, detector de alérgenos, porciones y contrato de la Comunidad])
      #v(0.4em)
      #nota[#text(weight: "bold", fill: naranja)[Decisión clave.] Lo crítico no depende del LLM: los alérgenos se detectan en el dispositivo, también en recetas ajenas, y la intención por LLM nunca puede dar un «confirmo».]
    ],
    [
      #align(center)[
        #text(size: 44pt, weight: "bold", fill: verde)[1.267 pruebas]
        #v(-0.8em)
        #text(size: 14pt, fill: suave)[en 95 archivos de Vitest, todas correctas]
      ]
      #v(0.3em)
      #tabla(([Paquete], [Pruebas]), (raw("app/"), [924]), (raw("server/"), [200]), (raw("shared/"), [143]))
      #v(0.2em)
      #text(size: 13pt)[#raw("npm run check") revisa formato y tipos, corre las pruebas y genera el build. La CI ejecuta lo mismo.]
    ])
]

// 5 · Comunidad
#slide(5, [E8 · Multiusuario], [Comunidad asíncrona (HU-27 a 29)])[
  #grid(columns: (1.25fr, auto, auto), gutter: 14pt,
    [
      #tarjeta([HU-27 · RF-33, RF-34], "Implementado", [Publicar la receta adaptada])[Vista previa de lo que se publica y solo el alias. Los motivos de salud viajan únicamente si se marca «Mostrar motivos».]
      #tarjeta([HU-28 · RF-35, RF-36, RNF-09], "Implementado", [Cocinar y comentar una receta ajena])[Pasa por el validador de quien la abre. Comentar por texto o voz; aplaudir por voz, gesto o toque. Visible en otro teléfono en 2 s.]
      #tarjeta([HU-29 · RF-37], "Implementado", [Compartir el logro])[Desde la celebración, con cola sin conexión que no duplica al reenviar.]
    ],
    telefono("capturas/comunidad.png", [Rosa ve «Contiene leche (para esposo)» en una receta ajena]),
    telefono("capturas/celebracion-logro.png", [Compartir el logro al terminar]))
]

// 6 · Privacidad
#slide(6, [E8 · Multiusuario], [Privacidad y seguridad en la Comunidad])[
  #grid(columns: (1fr, auto, 1fr, auto, 1fr), align: horizon, gutter: 6pt,
    caja[Publicar][alias, plato y cambios; motivos solo con consentimiento],
    [→],
    caja[Servidor][zod, sin enlaces, 10 por hora, clave del dispositivo con hash],
    [→],
    caja[Abrir][#raw("findAllergens") con el perfil de quien la abre])
  #v(0.5em)
  #grid(columns: (1fr, 1fr), gutter: 14pt,
    tarjeta([RF-33 · Ley 29733], "Implementado", [Solo el alias])[El alias no puede ser el nombre real ni mencionar la salud («alérgico», «celíaca»…), tampoco por voz.],
    tarjeta([RF-35 · CA-28.1], "Implementado", [Una receta ajena no es confiable])[Con Rosa bloquea hasta «confirmo»; con Javier no. Se detecta también sin etiquetas, por el texto.],
    tarjeta([RNF-09 · CA-28.3], "Implementado", [Cola sin conexión])[Cada envío lleva su #raw("clientId"): reenviar dos veces no duplica. Lo pendiente se ve en la lista.],
    tarjeta([RNF-11 · CA-25.3], "Implementado", [Borrar lo publicado])[«Borrar mis datos» intenta borrar primero lo publicado; sin red, avisa que quedará publicado.])
]

// 7 · Manos libres
#slide(7, [E3 a E5 · Comandos, voz y gestos], [Manos libres en toda la app])[
  #grid(columns: (1.3fr, auto, auto), gutter: 14pt,
    [
      #grid(columns: (1fr, auto, 1fr, auto, 1fr), align: horizon, gutter: 5pt,
        caja[Reglas locales][respuesta inmediata],
        [→],
        caja[Intención por LLM][solo si ninguna regla coincide],
        [→],
        caja[«No entendí»][o pregunta libre en Cocina e Inicio])
      #v(0.3em)
      #tarjeta([RF-14 · RF-24], "Implementado", [Navegación por foco])[«siguiente», «anterior» y «confirmo», o deslizar y pulgar arriba, recorren y activan cualquier control de cualquier pantalla.]
      #tarjeta([RF-22 · RF-23 · RNF-02], "Implementado", [✌️ para volver y gestos en un Worker])[La V sostenida vuelve atrás y cada gesto se activa o desactiva. MediaPipe ya no traba la pantalla.]
    ],
    telefono("capturas/cocina.png", [Cocina con voz y cámara activas]),
    telefono("capturas/ayuda-perfil.png", [La ayuda cambia según la pantalla]))
]

// 8 · Bienvenida
#slide(8, [E6 y E10 · Primer uso], [Bienvenida por voz y gestos (HU-22, HU-36)])[
  #grid(columns: (1.25fr, auto, auto), gutter: 14pt,
    [
      #tarjeta([CA-22.3 · RF-24], "Implementado", [Nombre sin teclado])[«me llamo Rosa» llena el nombre. Con gestos no se puede dictar: el pulgar arriba sigue como «Cocinero».]
      #tarjeta([CA-23.3 · RF-07], "Implementado", [Alergias por voz])[«soy alérgico al cacahuate» marca maní con el diccionario del validador. Si no reconoce el alérgeno, no marca nada.]
      #tarjeta([CA-22.2 · RF-25], "Implementado", [Accesibilidad por voz])[«letra más grande», «alto contraste», «lectura breve», «más volumen». En el máximo, lo dice.]
    ],
    telefono("capturas/bienvenida-nombre.png", [Nombre por voz o por gesto]),
    telefono("capturas/bienvenida-alergias.png", [Alergias por voz o recorriendo]))
]

// 9 · Perfil
#slide(9, [E7 · Personalización continua], [Perfil y datos personales (HU-23 a 25)])[
  #grid(columns: (1.25fr, auto, auto), gutter: 14pt,
    [
      #tarjeta([RNF-11 · CA-25.3], "Implementado", [«borra mis datos»])[Abre la pregunta, que solo se confirma tocando o diciendo «confirmo». El pulgar arriba nunca borra.]
      #tarjeta([CA-25.2], "Implementado", [«olvida que…»])[«olvida que me gusta el picante» borra ese dato. Si dos datos se parecen, no borra ninguno y pregunta.]
      #tarjeta([CA-25.3], "Implementado", [«exporta mis datos»])[Descarga el perfil en un paso, por voz o por toque.]
    ],
    telefono("capturas/perfil-borrar.png", [Borrar pide «confirmo»]),
    telefono("capturas/perfil-gestos.png", [Cada gesto se activa o desactiva]))
]

// 10 · Seguridad alimentaria
#slide(10, [E2 · Seguridad alimentaria], [Ni el LLM ni un gesto desbloquean un alérgeno])[
  #v(0.3em)
  #grid(columns: (1fr, 1fr, 1fr), gutter: 14pt,
    tarjeta([CA-06.3 · RNF-06], "Implementado", [100 % de detección])[10 recetas × 4 perfiles, también con la receta dañada a propósito.],
    tarjeta([CA-06.2], "Implementado", [Solo «confirmo»])[Los botones que desbloquean un alérgeno o borran datos están marcados como «solo voz» para la navegación por foco.],
    tarjeta([CA-06.2], "Implementado", [La intención nunca confirma])[El servidor no ofrece #raw("confirm") al modelo y el cliente descarta uno que llegue.])
  #v(1.2em)
  #align(center)[
    #text(size: 30pt, weight: "bold", fill: naranja)[Un gesto se dispara sin querer; una frase, no.]
    #v(-0.3em)
    #text(size: 15pt, fill: suave)[Por eso lo irreversible pide la palabra «confirmo» o un toque.]
  ]
]

// 11 · Receta y emoción
#slide(11, [E2 y E9 · Adaptación y diseño emocional], [Porciones y emoción (HU-04, HU-33)])[
  #grid(columns: (1.5fr, auto), gutter: 16pt,
    [
      #tarjeta([HU-04 · RF-05 · CA-04.2], "Implementado", [Elegir porciones])[Selector táctil y «para 2 porciones». La receta se escala en el dispositivo y el LLM adapta la versión escalada.]
      #tarjeta([HU-33 · RF-42 · CA-33.2], "Implementado", [Emoción inferida])[3 repeticiones del mismo paso o 2 órdenes no entendidas en 60 s → «Parece que este paso cuesta. Iré más despacio». La declarada manda durante 30 minutos.]
      #tarjeta([RF-41 · RF-42 · CA-33.1], "Implementado", [Tono, ritmo y nivel])[Con nervios, confusión o cansancio recientes, la voz lee al 85 % y el asistente ajusta el tono. Nivel y tono se editan en el Perfil.]
    ],
    telefono("capturas/receta-porciones.png", [Porciones por toque o por voz]))
]

// 12 · Asistente
#slide(12, [E2 · Adaptación con LLM], [Asistente, proveedores y latencia (RNF-03)])[
  #grid(columns: (1.4fr, 1fr), gutter: 18pt,
    [
      #tabla(
        ([Proveedor], [Ruta], [p90], [Umbral], [Resultado]),
        ([Remoto], [#raw("ask")], [2,3 s], [8 s], text(fill: verde, weight: "bold")[Cumple]),
        ([Remoto], [#raw("adapt")], [7,9 s], [8 s], text(fill: verde, weight: "bold")[Cumple]),
        ([Remoto], [#raw("intent")], [1,4 s], [3 s], text(fill: verde, weight: "bold")[Cumple]),
        ([Ollama], [#raw("ask")], [5,6 s], [15 s], text(fill: verde, weight: "bold")[Cumple]),
        ([Ollama], [#raw("adapt")], [≈ 69 s], [15 s], text(fill: rgb("#a33a1a"), weight: "bold")[No cumple]),
        ([Ollama], [#raw("intent")], [1,2 s], [3,5 s], text(fill: verde, weight: "bold")[Cumple]),
      )
      #text(size: 11pt, fill: suave)[Medición del 01/12/2026; Ollama con #raw("llama3.2:3b") en CPU.]
    ],
    [
      #tarjeta([HU-08 · RNF-14], "Implementado", [Cambiar de proveedor])[Un adaptador por proveedor y límite de tiempo propio para cada uno.]
      #tarjeta([RNF-03], "Parcial", [Ollama en #raw("adapt")])[Genera una receta válida y sin alérgenos, pero tarda unos 69 s en CPU. Si no llega a tiempo, quedan los sustitutos locales.]
    ])
]

// 13 · Calidad
#slide(13, [E10 · PWA y calidad], [PWA, auditorías y seguridad])[
  #grid(columns: (1fr, 1fr), gutter: 16pt,
    [
      #grid(columns: (1fr, 1fr), gutter: 10pt,
        cifra([100], [accesibilidad Lighthouse], verde),
        cifra([82], [rendimiento Lighthouse], ocre))
      #v(0.2em)
      #tabla(
        ([Indicador], [Resultado]),
        ([LCP en 4G simulado], [4,8 s (meta 3 s)]),
        ([Paquete principal], [120 → 90,6 kB gzip]),
        ([Sin conexión], [receta, cocina y temporizador]),
        ([Navegadores], [pendiente de prueba humana]),
      )
    ],
    [
      #tarjeta([RNF-08], "Parcial", [WCAG 2.1 AA])[La revisión estática cumple en casi todo; faltan las pruebas con TalkBack.]
      #tarjeta([RNF-10, RNF-13], "Parcial", [Carga y navegadores])[Falta medir Lighthouse en un teléfono real y llenar la matriz de Chrome, Edge y Safari.]
      #tarjeta([Seguridad], "Implementado", [Cabeceras HTTP])[CSP, COOP, nosniff, Referrer-Policy y Permissions-Policy; la clave del LLM nunca llega al cliente.]
    ])
]

// 14 · Medición
#slide(14, [HU-37 · Métricas], [Listos para medir con usuarios])[
  #grid(columns: (1fr, 1fr, 1fr), gutter: 14pt,
    tarjeta([RNF-04 · CA-13.5], "Implementado", [Modo prueba de voz])[20 pedidos con los 8 comandos esenciales, con ruido bajo y alto. Exporta solo comandos y resultados, sin audio.],
    tarjeta([RNF-05 · CA-15.3], "Implementado", [Modo prueba de gestos])[40 repeticiones y 5 minutos de cocina para contar falsos positivos.],
    tarjeta([CA-37.1], "Implementado", [Resumen contra umbrales])[p50, p90 y p95 de cada métrica, con «cumple» o «no cumple».])
  #v(0.5em)
  #nota[#text(weight: "bold", fill: naranja)[Protocolo listo, sesiones pendientes.] El protocolo cubre CU-01 a CU-16 con 8 participantes anónimos (P01 a P08) y consentimiento informado. Las sesiones no se hicieron: siete RNF siguen con la métrica por medir.]
]

// 15 · Pendientes y cierre
#slide(15, [Siguientes pasos], [Pendientes y cierre])[
  #grid(columns: (1fr, 1.45fr), gutter: 18pt,
    [
      #v(0.6em)
      #text(size: 24pt, weight: "bold", fill: naranja)[Se cocina sin tocar la pantalla, se comparte sin exponer la salud, y la seguridad alimentaria no depende del LLM.]
    ],
    tabla(
      ([Pendiente], [Requerimiento], [Siguiente paso]),
      ([Sesiones con usuarios], [RNF-01, 02, 04, 05, 12, 15, 16, 18], [Aplicar el protocolo]),
      ([Tiempo de la cola sin conexión], [RNF-09], [Medir en 2 teléfonos]),
      ([Carga ≤ 3 s en 4G], [RNF-10], [Lighthouse en teléfono]),
      ([Chrome, Edge y Safari], [RNF-13], [Matriz de navegadores]),
      ([WCAG con lector de pantalla], [RNF-08], [Revisión con TalkBack]),
      ([Ollama en #raw("adapt")], [RNF-03], [GPU o modelo menor]),
      ([Perfil por un cuidador], [RF-32], [Fuera del MVP]),
    ))
]
