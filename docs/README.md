# Playbook de cierre: Chef en el Aire al 100 %

Segunda ronda, después de la revisión final del 30/11/2026. Sigue las mismas reglas de [CLAUDE.md](../CLAUDE.md) y la misma preparación del [playbook anterior](../README.md) (sección 1). **No se sube al repositorio.**

| Parte | Integrante | Archivo | Rama |
|---|---|---|---|
| Interfaz, navegación por foco y PWA | Amir | [amir.md](amir.md) | `amir-2` |
| Voz, gestos, contrato de comandos y rendimiento de gestos | Jarem | [jarem.md](jarem.md) | `jarem` |
| Servidor, intención por LLM, asistente y cabeceras | Akira | [akira.md](akira.md) | `akira` |
| Perfil, bienvenida y Comunidad por voz; documentación de estado | Aarón | [aaron.md](aaron.md) | `aaron` |

## 1. Qué falta y por qué

La revisión encontró que **todos los RF están implementados** salvo RF-32 (fuera del MVP). Pero el proyecto exige que la app **se maneje por completo con voz o con gestos, con ayuda de LLMs**, y hoy eso solo se cumple en Modo cocina, Celebración y Comunidad:

| Pantalla | Voz hoy | Gestos hoy | Falta |
|---|---|---|---|
| Inicio | `search`, `ask` | cámara apagada | abrir una sugerencia, ir al perfil, recorrer tarjetas |
| Receta | `confirm` (alérgeno), `setServings` | cámara apagada | empezar a cocinar, adaptar, volver |
| Perfil | micrófono apagado | cámara apagada | toda la pantalla |
| Bienvenida | solo el paso de práctica | solo el paso de práctica | nombre, alergias, accesibilidad |

Además:

- **No hay comandos de navegación** en `shared/src/commands.ts` (solo `openCommunity`).
- **El LLM no interpreta intenciones.** Una frase que no coincide con las reglas se va como pregunta libre (`parseCommand.ts`, última línea). "Llévame a mi perfil" recibe una respuesta de texto, no navega.
- **Rendimiento** (Lighthouse en `npm run demo`, teléfono emulado con 4G lento):

| Página | Rend. | Acces. | Buenas prác. | SEO | TBT | LCP |
|---|---|---|---|---|---|---|
| Inicio | 82 | 100 | 81 | 91 | 50 ms | 3,7 s |
| Cocina | 44 | 100 | 77 | 91 | 5.050 ms | 4,9 s |
| Comunidad | 46 | 100 | 96 | 91 | 10.240 ms | 4,7 s |

  La causa principal: MediaPipe (14 MB de wasm + 8 MB de modelo) compila y procesa cada cuadro **en el hilo principal**. Otros hallazgos: falta `robots.txt`, faltan mapas de código, hay "deprecated API" y errores en consola, y faltan cabeceras de seguridad.
- **Errores:** en la medición de latencia, Ollama falló 5 de 5 pedidos de `adapt`.
- **Documentación desactualizada:** la matriz `docs/10` todavía marca la Comunidad como "Pendiente", y `auditorias.md` tiene Lighthouse "Pendiente".

Fuera de este plan: las pruebas con usuarios.

## 2. Diseño de la solución

Tres piezas, en este orden:

1. **Contrato de comandos ampliado** (Jarem, primero que nada; ver sección 3). Con eso todos trabajan en paralelo y prueban emitiendo comandos con `commandBus.emit` en Vitest.
2. **Navegación por foco** (Amir): un hook común con el que `siguiente` y `anterior` mueven el foco entre los controles de la pantalla, y `confirmo` activa el control enfocado. Con los gestos que ya existen (deslizar = siguiente/anterior, pulgar arriba = confirmar) **cualquier pantalla queda manejable con gestos** sin inventar gestos nuevos por pantalla. La voz usa los mismos comandos y además atajos directos ("abre el ají de gallina").
3. **Intención por LLM como último recurso** (Akira en el servidor, Jarem en el cliente): si ninguna regla reconoce la frase y hay conexión, el servidor pide al LLM que la traduzca a **un `Command` de la lista permitida en esa pantalla**, validado con zod. Si no corresponde a ninguna acción, se mantiene la pregunta libre de hoy. Sin conexión no cambia nada.

> **Seguridad alimentaria (CA-06.2).** El botón "Confirmo, usar igual" del bloqueo por alérgeno **nunca** se activa con el pulgar arriba ni con un `confirm` de la navegación por foco. Se marca con `data-nav-confirm="voice-only"` y la navegación por foco lo salta. Esa prueba es obligatoria en la parte de Amir.

> **Latencia (RNF-01, ≤ 1,5 s).** El LLM tarda de 2 a 7 s, así que nunca reemplaza las reglas: solo se usa cuando ninguna regla coincide. Mientras espera, la app muestra y dice "Interpretando…".

## 3. Contrato común (lo fusiona Jarem antes de todo)

Ampliación de `shared/src/commands.ts`. Solo se agregan variantes:

```ts
| { type: 'goHome' }                                   // "ir al inicio"
| { type: 'openProfile' }                              // "abre mi perfil"
| { type: 'back' }                                     // "volver", gesto ✌️
| { type: 'openRecipe'; name?: string; position?: number } // "abre el ají de gallina", "abre la segunda"
| { type: 'startCooking' }                             // "empieza a cocinar"
| { type: 'adapt' }                                    // "adapta la receta"
| { type: 'setName'; name: string }                    // "me llamo Rosa"
| { type: 'allergy'; action: 'add' | 'remove'; allergen: string } // "soy alérgico al maní", "ya no evito el gluten"
| { type: 'setPreference'; key: PreferenceKey; value: string }    // "letra más grande", "alto contraste", "lectura breve"
| { type: 'setAlias'; alias: string }                  // "mi alias es cocinera feliz"
```

con `PreferenceKey = 'fontSize' | 'contrast' | 'verbosity' | 'speech' | 'volume'` y sus `COMMAND_LABELS`.

Ampliación de `shared/src/assistant.ts` y `app/src/core/assistantClient.ts` (Akira, el mismo día):

```ts
interface IntentRequest { text: string; screen: ScreenId; allowed: CommandType[]; stepNumber?: number }
type IntentResponse = { status: 'ok'; command: Command } | { status: 'none' } | { status: 'unavailable' };
// assistantClient.intent(request): Promise<IntentResponse>, que nunca lanza error
```

## 4. Carpetas

Las de [CLAUDE.md](../CLAUDE.md), más estas dos, que no estaban en el mapa:

| Carpeta | Dueño |
|---|---|
| `app/src/community/` | Aarón |
| `server/src/community/`, `vercel.json` | Akira |

`app/vite.config.ts` ya tiene, sin commit en la rama `akira`, el proxy de `/api` para `npm run preview`. Amir lo recibe al fusionar.

## 5. Cronograma (ajusten las fechas a la entrega)

| Cuándo | Qué debe estar en `main` |
|---|---|
| **Día 1, mediodía** | Contrato de la sección 3 fusionado (Jarem + Akira). |
| **Día 1, noche** | **P0 de las 4 partes:** la app completa se recorre solo con voz y solo con gestos (lista de la sección 7). |
| **Día 2, noche** | **P1:** intención por LLM, Worker de gestos, arreglos de Lighthouse y documentación al día. |
| **Día 3, mediodía** | Congelamiento. Solo P2 y correcciones. |
| **Día 3, tarde** | Nueva medición de Lighthouse en incógnito, recorrido completo en el teléfono, capturas. |

## 6. Integración

Igual que antes: un PR por nivel, `git merge origin/main` y `npm run check` antes de abrirlo, y se fusiona solo con CI en verde. **Orden para P0:**

1. Jarem (contrato) y Akira (tipos de intención).
2. Amir (navegación por foco y rutas globales).
3. Aarón (perfil y bienvenida), que usa el hook de Amir.
4. El resto de Jarem (parser, ayuda, cámara en más pantallas).

## 7. Verificación final: recorrido manos libres

Cada integrante lo hace en su teléfono, por el túnel con `npm run demo`, con el **toque prohibido**. Una vez **solo con voz** y otra **solo con gestos**:

1. Bienvenida completa: nombre (con gestos se acepta el nombre por defecto), alergias, accesibilidad y recorrido.
2. Inicio → abrir la segunda sugerencia.
3. Receta → cambiar porciones (solo voz) → adaptar → usar adaptada → empezar a cocinar.
4. Cocina → avanzar, temporizador, apagar alerta, terminar.
5. Celebración → calificar → compartir el logro → volver al inicio.
6. Inicio → Comunidad → aplaudir una publicación → volver.
7. Inicio → Perfil → letra más grande y alto contraste → volver.
8. Con el perfil de Diego (maní): la ocopa sigue **exigiendo "confirmo" por voz**; el pulgar arriba no la desbloquea.

Si un paso necesita tocar la pantalla, es un error de P0.
