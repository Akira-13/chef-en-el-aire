# Cierre · Jarem: voz, gestos, contrato de comandos y rendimiento de gestos

**Rama:** `jarem` · **Carpetas:** `app/src/input/`, `app/src/output/`, `app/public/models/`, `app/public/wasm/` y, para la tarea P0-1, `shared/src/commands.ts` (común: solo se amplía).

Lee primero el [README de cierre](README.md), secciones 1 a 3.

## Rol

Eres el dueño del **vocabulario**: qué frases y qué gestos producen qué `Command`. En esta ronda lo amplías para que toda la app se maneje sin tocar, conectas la **intención por LLM** como último recurso del parser y sacas a MediaPipe del hilo principal.

---

## P0

1. **Contrato de comandos** (se fusiona antes que todo, el día 1 a mediodía).
   - Agrega a `Command` las variantes de la sección 3 del README, con `PreferenceKey` y sus `COMMAND_LABELS`.
   - No renombres ni quites nada. Avisa en el chat apenas esté en `main`.
2. **Parser de voz** (`app/src/input/voice/parseCommand.ts`). Agrega reglas, sin tildes y tolerantes a variantes:
   - **Navegación:**
     - "ir al inicio", "inicio", "pantalla principal" → `goHome`;
     - "abre mi perfil", "perfil", "ajustes" → `openProfile`;
     - "volver", "atrás", "regresa" → `back`.
   - **Recetas:**
     - "abre <nombre>", "quiero hacer <nombre>" → `openRecipe { name }`;
     - "abre la primera/segunda/tercera" → `openRecipe { position }`;
     - "empieza a cocinar", "cocinar", "vamos" → `startCooking`;
     - "adapta la receta", "adáptala" → `adapt`.
   - **Perfil:**
     - "me llamo X" → `setName`;
     - "soy alérgico a X", "no puedo comer X", "evito el X" → `allergy add`; "ya puedo comer X" → `allergy remove`;
     - "letra más grande/chica", "alto contraste", "contraste normal", "lectura breve/detallada", "no leas en voz alta", "más volumen" → `setPreference`;
     - "mi alias es X" → `setAlias`.
   - **Cuidado con los choques:** "siguiente" y "anterior" siguen siendo `next` y `previous` en todas las pantallas. Solo en Cocina "volver" no navega: lo decide la pantalla.
   - Una prueba por regla en `parseCommand.test.ts`, más una por cada comando existente que comparta el código que tocaste (que siga igual).
3. **Micrófono y cámara en todas las pantallas** (`app/src/input/help.ts`).
   - Agrega `'profile'` a `VOICE_SCREENS`.
   - Agrega `'home'`, `'recipe'` y `'profile'` a `GESTURE_SCREENS`.
   - **Ojo con el costo:** abrir la cámara en Inicio carga MediaPipe y sube el TBT del Inicio. Hasta que exista el Worker (P1-1), cárgalo **cuando el navegador quede libre** (`requestIdleCallback`) y **después del primer pintado**, nunca al arrancar.
   - Actualiza `VOICE_BY_SCREEN` y la ayuda por gestos (RF-14) con los comandos nuevos de cada pantalla.
4. **Gesto para volver.**
   - Propuesta: `Victory` (✌️) sostenido → `back`. Agrégalo a `HOLD_GESTURES` y como `victoria_volver` en los gestos activables.
   - Amplía la unión `GestureId` en `shared/src/types/profile.ts` (es común: solo agregar). Aarón agrega el interruptor en el Perfil.
   - El pulgar abajo queda como está.
   - Prueba en `interpretGestures.test.ts`.

## P1

1. **MediaPipe en un Web Worker** (RNF-02; la mayor mejora de Lighthouse: TBT de 5 a 10 s en Cocina y Comunidad).
   - Mueve `createRecognizer` y `recognizeForVideo` a `app/src/input/gestures/gestureWorker.ts`. Vite lo empaqueta con `new Worker(new URL('./gestureWorker.ts', import.meta.url), { type: 'module' })`.
   - **El hilo principal** captura el cuadro con `createImageBitmap(video)` y lo **transfiere** (`postMessage(frame, [frame])`), sin copiarlo.
   - **El Worker** responde solo con la categoría, la puntuación y la posición de la muñeca que usa `interpretGestures`.
   - **Un solo cuadro en vuelo:** si el Worker sigue ocupado, el cuadro nuevo se descarta, así no se acumula cola.
   - **Delegado:** en el Worker prueba `GPU` con `OffscreenCanvas` y, si falla, `CPU`, como hoy.
   - Si el navegador no soporta `OffscreenCanvas` o `createImageBitmap`, se mantiene el camino actual en el hilo principal.
   - **Mide antes y después** en el teléfono:
     - cuadros por segundo (≥ 15, RNF-02) y la métrica `gesture.latency` (≤ 300 ms);
     - Lighthouse de `/cocinar/REC-001`.
   - El video sigue sin salir del dispositivo (RNF-11): el Worker es local.
   - Riesgo de concurrencia: escribe pruebas del protocolo de mensajes (cuadro descartado mientras hay uno en vuelo; `stop()` con un cuadro pendiente no deja el Worker vivo).
2. **Intención por LLM en el cliente.**
   - Cuando `parseCommand` no reconoce la frase y el sistema está en línea, llama a `assistantClient.intent({ text, screen, allowed, stepNumber })`. Akira lo provee.
   - `allowed` sale de `VOICE_BY_SCREEN` de la pantalla actual, sin `ask`.
   - **Según la respuesta:**
     - `ok` → emite ese comando por el canal `voice`;
     - `none` → hace lo de hoy: `ask` en Cocina e Inicio, y "No entendí" con el conteo de fallos de RF-19 en las demás pantallas;
     - `unavailable` → igual que `none`.
   - **Mientras espera:** `output.announce({ text: 'Interpretando…', kind: 'info' })` en ≤ 1 s.
   - **Excepción de seguridad:** `confirm` **nunca** sale de la intención por LLM, porque desbloquearía un alérgeno con una frase ambigua. Quítalo de `allowed` siempre.
   - Métrica `voice.intent` con la latencia.

## P2

1. **"Uses deprecated APIs" y "errores en consola" de Lighthouse** (Inicio y Cocina).
   - En Chrome del escritorio, con `npm run demo`, abre DevTools → pestaña *Issues* y la consola en `/` y en `/cocinar/REC-001`. Anota qué API marca y de dónde sale.
   - Si es de `input/` o `output/`, corrígelo. Si es de otra carpeta, avisa a su dueño.
2. **Gestos en Inicio y Receta:** ajusta el umbral del deslizamiento si en el teléfono da falsos positivos al estar quieto frente a la lista (RNF-05).

---

## Cómo verificar

- `npm run check` en verde.
- En el teléfono, el recorrido de la sección 7 del README, solo con voz y solo con gestos.
- Lighthouse en incógnito de `/cocinar/REC-001` y `/comunidad`: anota el TBT antes y después del Worker y pásalo a Amir para `auditorias.md`.

## Riesgos

- Más reglas de voz = más choques. Corre todas las pruebas del parser después de cada regla nueva.
- La intención por LLM puede devolver un comando no permitido: el servidor lo filtra, pero **vuelve a filtrar en el cliente** contra `allowed`.
