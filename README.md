# Chef en el Aire: cocina manos libres


Proyecto del curso **CC451 · Interacción Humano-Computador**, entrega **PC4**.

**Chef en el Aire** es una aplicación web progresiva (PWA) que permite seguir una receta sin tocar la pantalla: el usuario avanza los pasos con **gestos en el aire** o con **la voz**, ve cada paso en una **superposición grande con temporizadores**, y un **asistente con LLM** adapta la receta a sus alergias, a su despensa y a su nivel de habilidad. También ofrece una **Comunidad asíncrona** donde se publican recetas adaptadas, se comentan y se aplauden los platos terminados, sin necesidad de coincidir en el horario.

- **Video de la PC2:** [Enlace](https://drive.google.com/file/d/1gzogmhDqzjGPIxW2cg_0yGTsGrCo4aZh/view?usp=sharing)

---

## Miembros - Grupo 4

- Aarón Alberca (bxcowo)
- Amir Canto (amirmiir)
- Diego García (Akira-13)
- Jarem Villalobos (therake77)

---

## Problema

Al cocinar, las manos están sucias, mojadas u ocupadas, y la pantalla del celular queda inaccesible: hay que tocarla con el nudillo, ensuciarla o pedir ayuda. Las apps de recetas actuales dependen del toque o de un único canal (solo voz), lo que además excluye a personas con discapacidad motriz, visual, auditiva o del habla.

## Objetivo

Diseñar una interfaz de cocina **sin contacto, multimodal y accesible** que permita a cualquier persona seguir, adaptar y compartir una receta de forma segura y agradable.

### Objetivos específicos
- Control completo por **voz** y por **gestos** (MediaPipe), con respaldo táctil; ninguna acción depende de un solo canal.
- **Adaptación de recetas con LLM** detrás de una capa de abstracción, con validación local de alérgenos.
- **Perfil persistente** que aprende gustos, restricciones y preferencias de accesibilidad.
- **Comunidad multiusuario** asíncrona para publicar recetas adaptadas, comentarlas y celebrar los platos terminados con otras personas.
- **Diseño emocional** según los tres niveles de Norman (visceral, conductual y reflexivo).

---

## Documentación

| Documento | Enlace |
|---|---|
| Análisis de stakeholders | [docs/01-stakeholders.md](docs/01-stakeholders.md) |
| Análisis PACT | [docs/02-pact.md](docs/02-pact.md) |
| Sistemas similares | [docs/03-sistemas-similares.md](docs/03-sistemas-similares.md) |
| Diagrama de Gantt | [docs/04-gantt.md](docs/04-gantt.md) |
| Requerimientos funcionales y no funcionales | [docs/05-requerimientos.md](docs/05-requerimientos.md) |
| Alcance del proyecto | [docs/06-alcance.md](docs/06-alcance.md) |
| Historias de usuario | [docs/07-historias-usuario.md](docs/07-historias-usuario.md) |
| Criterios de usabilidad | [docs/08-criterios-usabilidad.md](docs/08-criterios-usabilidad.md) |
| Alternativas de diseño | [docs/09-alternativas-diseno.md](docs/09-alternativas-diseno.md) |
| Matriz de trazabilidad | [docs/10-matriz-trazabilidad.md](docs/10-matriz-trazabilidad.md) |
| Protocolo de usabilidad | [docs/11-protocolo-usabilidad.md](docs/11-protocolo-usabilidad.md) |
| Arquitectura (C4) | [docs/arquitectura/](docs/arquitectura/) |
| Reportes de las entregas (partes 3 y 4) | [docs/reportes/](docs/reportes/) |
| Diseño, bocetos y prototipo | [diseno/](diseno/) |


- **Bocetos y capturas del prototipo:** [diseno/](diseno/) (Alternativa C elegida, ver [justificación](docs/09-alternativas-diseno.md)).
- **Prototipo navegable (Penpot, open source):** https://design.penpot.app/#/view?file-id=0f3fb038-01f9-8046-8008-ca0fa6808f77&page-id=0332d66e-5395-8036-8008-ca139c0df3e4&section=interactions&index=0&share-id=d49650cf-fd53-4bb7-9b92-525b267a88e5

---

## Arquitectura

Diagrama C4: ver [docs/arquitectura/](docs/arquitectura/).

### Capa de abstracción del LLM

La interfaz nunca llama a un proveedor de LLM directamente. Todo pasa por el **Gateway LLM**, que expone tres operaciones (`adaptarReceta`, `responderDuda` y `explicarPaso`) y por dentro usa una interfaz única, `ProveedorLLM`, con un adaptador por proveedor:

```
ServicioAsistente → ConstructorDePrompts → SelectorDeProveedor → ProveedorLLM
                                                                  ├── AdaptadorRemoto (DeepSeek)
                                                                  └── AdaptadorOllama (local)
                  ← ValidadorDeAlergenos ← ParserDeReceta ←───────┘
```

- **Cambiar de proveedor** es cambiar la configuración, sin tocar la interfaz de usuario (RF-09):
  ```json
  { "llm": { "principal": "remoto", "alterno": "ollama", "tiempo_limite_ms": 8000,
             "tiempos_limite_ms": { "ollama": 15000 } } }
  ```
- **Añadir un proveedor** es escribir un adaptador nuevo que implemente `ProveedorLLM` (RNF-14).
- **Respaldo:** si el principal falla o supera el tiempo límite, se usa el alterno; si ambos fallan, la receta sigue sin adaptar y se avisa al usuario (RF-10).
- **Rutas del asistente:** `POST /api/assistant/adapt`, `/ask`, `/explain` e `/intent`. `/intent` traduce una frase libre a un comando de la pantalla, con límite propio de 3,5 s, y nunca devuelve `confirm`, que desbloquearía un alérgeno. La voz de la app la usa como último recurso cuando ninguna regla local reconoce la frase y hay conexión; también se prueba directamente con `curl` ([INSTALACION.md](INSTALACION.md)).
- **Seguridad:** toda respuesta se convierte al formato JSON de [`datos/recetas.json`](datos/recetas.json) y pasa por un **validador local de alérgenos** que no depende del LLM. Si encuentra un alérgeno del perfil, bloquea la receta y pide confirmación explícita (RF-07, RNF-06).

### Otros aspectos de la arquitectura

- **Cabeceras de seguridad:** todas las respuestas llevan una política de contenido y otras cabeceras (`server/src/securityHeaders.ts`; en Vercel, `vercel.json`).
- **PWA y modo sin conexión:** la app se compila con `vite-plugin-pwa` y un service worker que guarda la app, el modelo de gestos y el recetario.
- **Cámara de gestos:** corre en el Inicio, la Receta, la cocina, la celebración, la bienvenida y la Comunidad (`GESTURE_SCREENS` en `app/src/input/help.ts`); el video no sale del dispositivo.
- **Diseño emocional:** la voz lee más despacio (`speechRate` en `app/src/output/speech.ts`) cuando la última emoción declarada es de nervios, confusión o cansancio y es reciente.

### Modelo del perfil de usuario persistente

El perfil se guarda solo en el dispositivo (IndexedDB) para funcionar sin conexión; el servidor no lo recibe ni lo sincroniza. Su estructura es la de [`datos/perfiles.json`](datos/perfiles.json):

| Bloque | Contenido | Quién lo escribe |
|---|---|---|
| `id`, `nombre`, `edad`, `nivel_habilidad` | Datos básicos | Usuario |
| `explicito` | Alergias y su severidad, restricciones de comensales, dieta | Usuario o cuidador |
| `accesibilidad` | Canal de entrada preferido y activos, canales de salida, gestos habilitados, sensibilidad, tiempo de sostener el gesto, fuente, contraste, TTS, verbosidad, subtítulos, tipo de alerta | Usuario o cuidador |
| `aprendido` | Gustos, rechazos, sustituciones aceptadas, hábitos (por ejemplo `salta_lectura_completa`) | Sistema, con el uso |
| `emocional` | Tono del asistente, tipo de celebración, música ambiente | Usuario y sistema |
| `despensa` | Ingredientes disponibles | Usuario (voz o texto) |
| `historial` | Recetas hechas, fecha, valoración y sustituciones usadas | Sistema |
| `salas` | Sin uso desde el 16/11/2026: se conserva del diseño original de salas en tiempo real | — |

- **Separación explícito / aprendido:** lo que el usuario declara nunca se sobrescribe con lo que el sistema infiere. Las restricciones de `explicito` siempre tienen prioridad.
- **Aprendizaje continuo (RF-29):** calificaciones, sustituciones aceptadas o rechazadas, pasos repetidos y emociones declaradas actualizan `aprendido`, `emocional` e `historial`.
- **Transparencia (RF-30):** la pantalla "lo que aprendí de ti" muestra el bloque `aprendido` y permite corregir o borrar cada dato.
- **Privacidad (RNF-11):** el perfil se exporta o se borra en 2 pasos como máximo; el video de la cámara no se guarda ni se envía.

### Estructura de la Comunidad (multiusuario)

Desde el 16/11/2026 el multiusuario es la **Comunidad**: un espacio compartido **asíncrono** que guarda el servidor (`/api/community`), sin WebSocket ni salas en tiempo real (ver [alcance](docs/06-alcance.md#4-cambios-de-alcance)). El cliente consulta las novedades cada pocos segundos y, sin conexión, deja en cola lo que publica para enviarlo al reconectar. Una publicación tiene esta forma (los tipos están en `shared/src/community.ts`):

```json
{
  "id": "PUB-0001",
  "kind": "recipe",
  "alias": "Dieguito",
  "recipeId": "REC-008",
  "recipeName": "Ocopa arequipeña",
  "createdAt": "2026-11-20T15:04:05.000Z",
  "changes": [{ "kind": "ingredient", "before": "…", "after": "…" }],
  "applause": 3,
  "comments": [{ "id": "COM-0001", "alias": "Mamá", "text": "¡Me salió rica!", "createdAt": "…" }]
}
```

- **`kind`:** `recipe` (receta adaptada, RF-34) o `achievement` (logro con la valoración, RF-37).
- **`alias`:** nombre que elige la persona; nunca su nombre real (RF-33).
- **`changes`:** cambios de la adaptación. El motivo (`reason`) solo se envía si la persona marca "mostrar motivos", porque puede revelar una alergia o una condición de salud (RF-34).
- **Seguridad alimentaria:** quien abre una receta publicada la recibe como receta adaptada y pasa por su propio validador local de alérgenos (RF-35).
- **Metas (RNF-09):** publicación o comentario visible en otro dispositivo en ≤ 5 s (percentil 95); la cola sin conexión se envía en ≤ 10 s tras reconectar, sin duplicados.

El bloque `salas_ejemplo` de [`datos/perfiles.json`](datos/perfiles.json) se conserva del diseño original y ya no se usa.

---

## Datos simulados

| Archivo | Contenido |
|---|---|
| [`datos/recetas.json`](datos/recetas.json) | 10 recetas (mayormente peruanas) con ingredientes, alérgenos, sustitutos, pasos con temporizador y mensaje de celebración |
| [`datos/perfiles.json`](datos/perfiles.json) | 4 perfiles de prueba, incluyendo usuarios con discapacidad motriz, visual, auditiva y del habla; y una sala de ejemplo del diseño original, sin uso |

---

## Estructura del repositorio

```
chef-en-el-aire/
├── README.md
├── LICENSE
├── INSTALACION.md
├── app/                     # PWA (Vite + React + TypeScript)
├── server/                  # API de recetas y Gateway LLM (Node + Express)
├── shared/                  # Tipos, contratos y lógica compartida
├── datos/
│   ├── recetas.json
│   └── perfiles.json
├── docs/
│   ├── 01-stakeholders.md … 10-matriz-trazabilidad.md
│   ├── 11-protocolo-usabilidad.md
│   ├── arquitectura/        # Diagrama C4
│   └── reportes/            # Informes de las partes 3 y 4
└── diseno/
    ├── README.md
    ├── bocetos/             # 3 alternativas (A voz, B gestos, C tablero cálido: elegida)
    └── prototipo/           # 6 pantallas (Penpot) y diagrama de interacciones
```

---

## Instalación

Requisitos: Node.js 22.12 o superior y, para probar en el celular, [`cloudflared`](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) (túnel HTTPS gratuito, sin cuenta). Detalles y configuración del asistente en [INSTALACION.md](INSTALACION.md).

### 1. Instalar y ejecutar en la computadora

```bash
npm install
cp server/.env.example server/.env   # opcional: completa DEEPSEEK_API_KEY para el asistente
npm run dev
```

- App: http://localhost:5173
- API: http://localhost:3001 (la app le redirige `/api`)

### 2. Abrirla en el celular con Cloudflare Tunnel

La cámara, el micrófono y la instalación de la PWA exigen HTTPS, por eso el celular no puede usar la IP local. Con `npm run dev` corriendo, abre **otra terminal** y crea el túnel hacia la app:

```bash
cloudflared tunnel --url http://localhost:5173
```

1. `cloudflared` imprime una URL como `https://algo-aleatorio.trycloudflare.com`.
2. Ábrela en Chrome del celular y concede los permisos de cámara y micrófono cuando se pidan.
3. Los cambios en el código se recargan en caliente también en el celular.

> La URL cambia cada vez que reinicias `cloudflared`. Para probar la versión compilada (PWA instalable y modo sin conexión), usa `npm run demo` (compila y sirve todo en el puerto 3000) y abre el túnel con `cloudflared tunnel --url http://localhost:3000`.

## Licencia

Distribuido bajo la licencia **MIT**. Ver [LICENSE](LICENSE).
