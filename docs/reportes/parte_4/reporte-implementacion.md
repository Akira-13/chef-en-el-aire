# Parte 4 · Evidencia de implementación

**Proyecto:** Chef en el Aire, cocina manos libres

Continúa el [reporte de la parte 3](../parte_3/reporte-implementacion.md). Presenta lo que se agregó después: la **Comunidad asíncrona** (RF-33 a RF-37, RNF-09), el **perfil ampliado** con la emoción inferida (RF-41, RF-42) y los cambios de las demás partes. Sigue el mismo formato: por cada historia ([07](../../07-historias-usuario.md)) se indican los criterios cubiertos, los enlaces al código y a sus pruebas, y las capturas. Los requerimientos están en [05](../../05-requerimientos.md) y su estado en la [matriz de trazabilidad](../../10-matriz-trazabilidad.md).

> **Documentos de cierre:** [reporte final del proyecto](reporte-proyecto.pdf) ([fuente Typst](reporte-proyecto.typ)), [presentación](presentacion.pdf) ([fuente](presentacion.typ)) y [reporte personal](reporte-personal-aaron.pdf) ([fuente](reporte-personal-aaron.typ)).
>
> **Corte:** 01/12/2026, rama `main` en el commit `a71ef37` más los cambios de la rama `aaron`.

## 1. Resumen

| Indicador | Parte 3 | Parte 4 |
|---|---|---|
| Requerimientos (62) | 47 implementados, 6 parciales, 9 sin implementar | **57 implementados, 4 parciales, 0 pendientes** y 1 fuera del MVP (RF-32). Los 44 RF están implementados, salvo RF-32 |
| Pruebas Vitest | 49 archivos, unos 417 casos | **95 archivos, 1.267 casos** (`shared` 143, `server` 200, `app` 924) |
| `npm run check` | en verde | en verde: formato, tipos, pruebas y build |
| Manejo manos libres | Cocina, celebración y ayuda | **Todas las pantallas** por voz y por gestos: navegación por foco, rutas globales e intención por LLM como último recurso |
| Multiusuario (RF-33 a RF-37, RNF-09) | ❌ sin implementar | ✅ Comunidad asíncrona en servidor y cliente; publicación y comentario visibles en otro teléfono en 2 s (límite 5 s). Falta registrar el tiempo de la cola sin conexión (límite 10 s) |
| Porciones (RF-05) | 🟡 solo por el servidor | ✅ selector táctil y «para N porciones» |
| Emoción (RF-41, RF-42) | 🟡 solo declarada; nivel fijo por perfil | ✅ inferida del uso; ajusta el tono y la velocidad de lectura; nivel y tono editables |
| Pruebas con usuarios | — | ❌ protocolo listo, sesiones sin hacer |

**Alcance.** Las salas en tiempo real se reemplazaron por la Comunidad, un espacio compartido asíncrono por REST con sondeo y cola sin conexión (ver [alcance](../../06-alcance.md) y la [arquitectura](../../arquitectura/README.md)). El rol de cuidador (RF-32) sigue fuera del MVP.

**Decisiones clave de esta parte.**

- **Una receta publicada es dato no confiable.** Quien la abre la pasa por su propio validador de alérgenos, igual que una receta propia.
- **Privacidad por defecto.** La Comunidad solo recibe el alias. Los motivos de salud viajan únicamente si la persona marca «Mostrar motivos».
- **Lo explícito manda sobre lo aprendido.** La emoción declarada no se pisa con la inferida mientras siga vigente (30 minutos).

---

## 2. Perfil, personalización y Comunidad (cliente)

Código en `app/src/profile/`, `app/src/personalization/` y `app/src/community/`.

✅ implementado · 🟡 parcial · ❌ no implementado.

### E1 · Recetas y despensa

| HU | Req. | Estado | Evidencia |
|---|---|---|---|
| HU-01 Sugerencias | RF-01 | ✅ | [`suggestRecipes`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/personalization/suggest.ts#L62): exactamente 3; nunca relaja los alérgenos; relaja primero el tiempo y luego la dificultad, y lo explica · pruebas CA-01.1 a CA-01.3 en [`index.test.ts`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/personalization/index.test.ts) |
| HU-01 «algo rápido» y «algo fácil» | RF-01 | ✅ | En el Inicio, [`answerHomeQuestion`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/personalization/homeQuestion.ts) filtra las sugerencias por tiempo (≤ 30 min) o por nivel básico, y si ninguna cumple dice cuál se acerca más · [`homeQuestion.test.ts`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/personalization/homeQuestion.test.ts) |
| HU-02 Búsqueda | RF-02 | ✅ | [`searchRecipes`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/personalization/search.ts#L39) sin tildes; [`findSimilarRecipes`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/personalization/search.ts#L84) cuando no hay resultados · CA-02.1 a CA-02.3 |
| HU-03 Despensa | RF-03 | ✅ | [`pantryStatus`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/personalization/pantry.ts#L20) (tengo / falta / sustituir), [`substituteFor`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/personalization/substitutions.ts#L135) («caldo de pollo + maicena» por leche evaporada), [`PantryEditor`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/ProfileSections.tsx#L24); «tengo papa, pollo y ají amarillo» por voz en [`index.test.ts`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/index.test.ts) · CA-03.1 a CA-03.3 |

### E6 · Accesibilidad (ajustes del perfil)

| HU | Req. | Estado | Evidencia |
|---|---|---|---|
| HU-22 Ajustes y configuración inicial | RF-25 | ✅ / 🟡 | [`AccessibilitySettings`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/AccessibilitySettings.tsx#L144): canales, verbosidad, letra, contraste, volumen, tiempo de espera de la voz y gestos; cada cambio se guarda al instante y lo aplican el tema, la voz, los gestos y la salida · CA-22.1 y CA-18.3 (no deja desactivar el último canal) en [`ProfileScreen.test.tsx`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/ProfileScreen.test.tsx) · [`AccessibilitySetup`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/AccessibilitySetup.tsx#L31) en 3 pantallas (CA-22.2) · el onboarding lo monta: nombre (CA-22.3) → alergias y dieta (CA-23.3) → accesibilidad → recorrido |
| Bienvenida y Perfil por voz y gestos | RF-24, RF-23, RF-25, RF-28 | ✅ | Toda la configuración se hace sin tocar la pantalla. **Por voz:** «me llamo…» en [`NameSetup`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/NameSetup.tsx); «soy alérgico al cacahuate» marca maní con el diccionario del validador ([`allergensFromSpeech`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/dietary.ts)) y un alérgeno desconocido no marca nada; «letra más grande», «alto contraste», «lectura breve» y «más volumen» con [`preferenceChange`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/accessibility.ts), que avisa al llegar al máximo; «mi alias es…» con la misma validación del alias, que ahora también rechaza datos de salud ([`profileCommands.ts`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/profileCommands.ts), [`useAliasCommand`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/community/AliasField.tsx)). **Por gestos:** la navegación por foco recorre las opciones y el pulgar arriba las marca; en el nombre, el pulgar arriba sigue como «Cocinero». **Datos por voz:** «exporta mis datos» descarga en un paso; «borra mis datos» abre la pregunta, que solo se confirma tocando o diciendo «confirmo», nunca con el pulgar arriba (`data-nav-confirm="voice-only"`); «olvida que me gusta el picante» borra ese dato aprendido y, si hay duda entre dos, no borra ninguno ([`findLearnedItem`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/learned.ts)). **Gestos activos:** cada gesto, incluida la V para volver, se activa o desactiva en Accesibilidad (RF-23), y los perfiles nuevos traen la V activa · pruebas en [`NameSetup.test.tsx`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/NameSetup.test.tsx), [`DietarySetup.test.tsx`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/DietarySetup.test.tsx) y [`ProfileScreen.test.tsx`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/ProfileScreen.test.tsx) |

### E7 · Personalización continua

| HU | Req. | Estado | Evidencia |
|---|---|---|---|
| HU-23 Perfil persistente | RF-28, RNF-17 | ✅ | [`createProfileService`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/index.ts#L41) responde al instante con los perfiles de prueba, carga IndexedDB en paralelo y mide `profile.save` · «conserva los cambios entre dos sesiones» (CA-23.2) y «mide el guardado en menos de 1 s» (RNF-17) en [`index.test.ts`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/index.test.ts) · [`PersonaPicker`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/ProfileScreen.tsx#L22) (tarjetas para los perfiles propios; los 4 de prueba, en el selector «Perfiles de ejemplo») · [`SubstitutionHints`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/personalization/SubstitutionHints.tsx#L22) propone a Rosa, sin pedirlo, sustituir la leche por su esposo (CA-23.1) |
| HU-24 Aprender del uso | RF-29 | ✅ | [`applyUsageEvent`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/learning.ts#L66): lectura saltada 3 veces seguidas → `verbosity: 'breve'` con aviso (CA-24.1); sustituciones aceptadas sin duplicar y rechazadas sin proponer primero (CA-24.2); paso repetido 3 veces o emoción declarada (CA-24.3) · [`learning.test.ts`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/learning.test.ts) |
| HU-25 «Lo que aprendí de ti» | RF-30, RNF-11 | ✅ | [`LearnedSection`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/ProfileSections.tsx#L149) lista cada dato con su origen (CA-25.1) y permite borrarlo sin que vuelva a usarse (CA-25.2); [`DataControls`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/ProfileSections.tsx#L261): **exportar en 1 paso, borrar en 2** (CA-25.3), y exportar métricas · [`learned.ts`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/learned.ts) |
| HU-26 Calificar / cuidador | RF-31, RF-32 | ✅ / ❌ | La valoración queda en el historial (CA-26.1) · [`MyDishes`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/ProfileSections.tsx#L194) · *el rol de cuidador sigue fuera del MVP* |

### E8 · Multiusuario (Comunidad)

| HU | Req. | Estado | Evidencia |
|---|---|---|---|
| HU-27 Publicar mi receta adaptada | RF-33, RF-34 | ✅ | [`PublishRecipeButton`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/community/PublishRecipeButton.tsx#L26): alias, vista previa de lo que se publicará, «Mostrar motivos» desmarcado por defecto y aviso «Revisa que el texto no mencione tu salud» (CA-27.1, CA-27.2); montado en el panel de adaptación · [`toCommunityChanges`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/community/changes.ts#L7) quita los motivos si no hay consentimiento · [`CommunityScreen`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/community/CommunityScreen.tsx): lista accesible, más reciente primero, con plato, alias, fecha y conteos (CA-27.3) |
| HU-28 Cocinar y conversar sobre una receta ajena | RF-35, RF-36, RF-37, RNF-09 | ✅ / 🟡 | «Cocinar esta receta» la abre como adaptada y pasa por `findAllergens` del perfil de quien la abre: con Rosa **bloquea hasta confirmar**, con Javier no (CA-28.1) · [`postSafety`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/community/postSafety.ts) marca cada receta de la lista con «⚠️ Contiene leche (para esposo)» o «✅ Sin alérgenos de tu perfil», con texto y ícono, sin ocultar ninguna; la marca también se lee en voz ([`postSafety.test.ts`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/community/postSafety.test.ts)) · [`safety.test.ts`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/community/safety.test.ts), [`safetyScreen.test.tsx`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/community/safetyScreen.test.tsx) · comentar por texto o por voz · cola sin conexión: [`flushOutbox`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/community/outbox.ts#L75) envía en orden, sin duplicar (conserva el `clientId`) y descarta los rechazos definitivos (CA-28.3) · sondeo y medida `community.visible` en [`useCommunityFeed`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/community/useCommunityFeed.ts#L23) (CA-28.2) · *prueba en dos teléfonos por el túnel (22/11/2026): la publicación y el comentario aparecen en el otro dispositivo en 2 s (CA-28.2, límite 5 s); la cola sin conexión envía sin duplicados (CA-28.3). Falta registrar el tiempo de ese envío contra el límite de 10 s* |
| HU-29 Compartir mi logro y celebrar | RF-37, RF-36 | ✅ / 🟡 | [`ShareAchievementButton`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/community/ShareAchievementButton.tsx#L21) publica plato, valoración y alias, sin datos de salud (CA-29.1) · aplauso por toque, voz o pulgar arriba, una sola vez por publicación; al entrar, [`newApplause`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/community/applause.ts) avisa de los aplausos nuevos en lo que publicaste, una sola vez y sin contar el propio (CA-29.2); en teléfono, un segundo aplauso de la misma persona no suma · montado en la [pantalla de celebración](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/screens/CelebrationScreen.tsx#L142), que también responde a «comparte mi logro» |

### E9 · Diseño emocional

| HU | Req. | Estado | Evidencia |
|---|---|---|---|
| HU-33 Tono del asistente | RF-41, RF-42 | ✅ / 🟡 | Nivel de habilidad y tono editables en [`AssistantSettings`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/ProfileSections.tsx#L110); las sugerencias respetan el nivel (CA-33.1) · emoción inferida en `applyUsageEvent`: **3 repeticiones del mismo paso o 2 órdenes no entendidas en menos de 60 s** → `confused`, con aviso «Parece que este paso cuesta. Iré más despacio.» · [`currentFeeling`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/profile/feeling.ts#L10): una emoción vale 30 minutos y la declarada no se pisa (CA-33.2) · el asistente usa la emoción reciente para el tono y [`speechRate`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/output/speech.ts#L55) lee más despacio con nervios, confusión o cansancio vigentes ([`speechRate.test.ts`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/output/speechRate.test.ts)) |

### Cobertura de criterios con pruebas

| Historia | Criterios con prueba |
|---|---|
| HU-01 | CA-01.1, CA-01.2, CA-01.3 |
| HU-02 | CA-02.1, CA-02.2, CA-02.3 |
| HU-03 | CA-03.1, CA-03.2, CA-03.3 |
| HU-22 | CA-22.1, CA-22.2, CA-22.3, CA-23.3, CA-18.3 (también por voz y gestos) |
| HU-23 | CA-23.1, CA-23.2 |
| HU-24 | CA-24.1, CA-24.2, CA-24.3 |
| HU-25 | CA-25.1, CA-25.2, CA-25.3 |
| HU-26 | CA-26.1 (CA-26.2 fuera del MVP) |
| HU-27 | CA-27.1, CA-27.2, CA-27.3 |
| HU-28 | CA-28.1, CA-28.2, CA-28.3 (con medida real en teléfono; falta el tiempo de la cola) |
| HU-29 | CA-29.1, CA-29.2 |
| HU-33 | CA-33.1, CA-33.2 |

### Ampliaciones a los tipos comunes

Todas son opcionales, tienen su forma en `shared/src/data/raw.ts` y sus conversores en `mappers.ts`, y la prueba de ida y vuelta sigue pasando:

- `Profile.community.alias`: alias público en la Comunidad.
- `DeclaredFeeling.source` y `.at`: si la emoción se declaró o se infirió, y cuándo.
- `learned.origins`: origen de cada dato aprendido.
- `learned.difficultSteps`: pasos que costaron.
- `emotional.lastFeeling`: última emoción vigente.

### Pendiente de esta sección

| Pendiente | Requerimientos | Siguiente paso |
|---|---|---|
| Registrar el tiempo del envío de la cola sin conexión (≤ 10 s) | RNF-09, CA-28.3 | Repetir la prueba D por el túnel y exportar `community.queueFlush` (CA-28.2 ya se midió: 2 s) |
| Recorrido manos libres en el teléfono: bienvenida, alergias, ajustes y alias solo con voz y solo con gestos | RF-24 | Probar por el túnel; con el perfil de Diego, comprobar que el pulgar arriba no confirma «Borrar mis datos» |
| Probar con usuarios | CU-08, CU-13 a CU-16 | Sesiones de usabilidad |

### Capturas

Tomadas el 01/12/2026 sobre `npm run demo`, con Chromium a 360 px de ancho.

| | | |
|---|---|---|
| ![Bienvenida: nombre por voz o «Cocinero» con gestos](capturas/bienvenida-nombre.png) | ![Bienvenida: alergias por voz o por gestos](capturas/bienvenida-alergias.png) | ![Comunidad: la receta ajena marca «Contiene leche (para esposo)» con el perfil de Rosa](capturas/comunidad.png) |
| Nombre por voz, o «Cocinero» con gestos | Alergias por voz o recorriendo con gestos | La Comunidad marca lo que choca con el perfil de quien la abre (CA-28.1) |
| ![Perfil: interruptor por gesto, incluida la V para volver](capturas/perfil-gestos.png) | ![Perfil: borrar mis datos pide «confirmo»](capturas/perfil-borrar.png) | ![Ayuda del Perfil con los comandos nuevos](capturas/ayuda-perfil.png) |
| Cada gesto se activa o desactiva (RF-23) | Borrar pide «confirmo» por voz (RNF-11) | La ayuda ofrece los comandos del Perfil |
| ![Lo que aprendí de ti](capturas/perfil-aprendido.png) | ![Celebración con «Compartir mi logro»](capturas/celebracion-logro.png) | ![Receta con selector de porciones](capturas/receta-porciones.png) |
| Cada dato aprendido se borra tocando o con «olvida que…» | Compartir el logro desde la celebración (CA-29.1) | Porciones por toque o por voz (CA-04.2) |

---

## 3. Interfaz, porciones, rutas, PWA y auditorías

Código en `app/src/screens/`, `app/src/ui/`, `app/src/theme/`, `app/src/cooking/`, `App.tsx` y `vite.config.ts`.

| HU | Req. | Estado | Evidencia |
|---|---|---|---|
| HU-04 Porciones | RF-05 | ✅ | [`ServingsStepper`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/screens/RecipeScreen.tsx#L50) montado en la receta; voz «para N porciones» (`setServings`) en [RecipeScreen.tsx#L129](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/screens/RecipeScreen.tsx#L129); [`useServings`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/cooking/servings.ts#L88); las porciones llegan a `/adapt` · «REC-001 de 4 a 2 porciones deja cantidades a la mitad (CA-04.2)», «escalar de nuevo parte de la base y no acumula redondeos (CA-04.2)», «acota las porciones entre 1 y 12 (RF-05)» |
| HU-09 Un paso a la vez | RF-11, RNF-07 | ✅ / 🟡 | [`CookingScreen`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/screens/CookingScreen.tsx#L88), `--text-step: 2rem` en [tokens.css#L31](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/theme/tokens.css#L31) y alto contraste en [L60](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/theme/tokens.css#L60) · «muestra el paso con su señal de listo y el temporizador (RF-11, RF-13)» · *falta medir la lectura a 1–2 m* |
| HU-11 Temporizadores | RF-16, RNF-18 | ✅ / 🟡 | [`startTimer`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/cooking/timers.ts#L47), [`remainingSeconds`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/cooking/timers.ts#L113); Worker y `visibilitychange` en [TimerHost.tsx#L113](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/cooking/TimerHost.tsx#L113) · «mantiene varios temporizadores a la vez, cada uno con su nombre (CA-11.2)», «calcula lo que falta contra el reloj, sin acumular desfase (RNF-18)» · *falta medir ±1 s en 30 min en el teléfono* |
| HU-30 Nivel visceral | RF-38 | ✅ | Paleta y fuente en [tokens.css#L27](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/theme/tokens.css#L27), [`useThemeFromProfile`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/theme/useThemeFromProfile.ts#L6) · «toma el color del texto para respetar el alto contraste (RNF-07)» |
| HU-32 Celebrar y compartir | RF-40, RF-37, RNF-16 | ✅ / 🟡 | [`CelebrationScreen`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/screens/CelebrationScreen.tsx#L49) con «Compartir mi logro» en [L142](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/screens/CelebrationScreen.tsx#L142) · «salta con el comando skip de cualquier canal (RNF-16)», «dura como máximo 5 s con cualquier preferencia (RNF-16)», «no suena para quien eligió solo lo visual o no tiene salida de audio (CA-32.2)» · *el puntaje emocional (CA-32.3) se mide con usuarios* |
| HU-34 Instalar y sin conexión | RF-43, RNF-10, RNF-13 | 🟡 | [`VitePWA`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/vite.config.ts#L11) con manifest, `navigateFallback` y caché `chef-recipes` en [L56](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/vite.config.ts#L56); pantallas que se cargan bajo demanda en [App.tsx#L16](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/App.tsx#L16) · «el panel de adaptación se descarga aparte y aparece al terminar (RNF-10)» · *LCP de 4,8 s en 4G simulado, por encima de la meta de 3 s; matriz de navegadores sin llenar* |
| HU-35 Falla de red | RF-44, RNF-15 | ✅ | [`OfflineBanner`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/ui/OfflineBanner.tsx#L8) · «retoma el último paso guardado (RF-44)», «se guarda en el dispositivo para sobrevivir a una recarga (RF-44)» |
| HU-36 Bienvenida | RF-14, RNF-12 | ✅ / 🟡 | [`OnboardingScreen`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/screens/OnboardingScreen.tsx#L178): nombre → alergias y dieta → accesibilidad → práctica · «avanza solo al practicar "siguiente" por el canal de cada paso (CA-36.1)», «se puede completar solo con toques: ningún canal es obligatorio (RF-24)» · *≤ 2 min y 90 % sin ayuda (CA-36.2) se miden con usuarios* |
| Navegación por foco | RF-14, RF-24, CA-06.2 | ✅ | [`useFocusNavigation`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/ui/useFocusNavigation.ts#L94): «siguiente», «anterior» y «confirmo» manejan cualquier pantalla, también con deslizar y pulgar arriba; los controles `data-nav-confirm="voice-only"` ([L24](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/ui/useFocusNavigation.ts#L24)) solo se activan diciendo «confirmo» · «un control voice-only no se activa con confirm de gesto y avisa que se diga «confirmo» (CA-06.2)», «el pulgar arriba sobre "Confirmo, cocinar igual" no desbloquea; "confirmo" por voz sí (CA-06.2)» |
| Rutas por voz y gesto | RF-14 | ✅ | [`NavigationCommands`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/App.tsx#L67) (`goHome`, `openProfile`, `back`), [`openRecipe`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/screens/HomeScreen.tsx#L75) por posición o nombre, `startCooking` en [RecipeScreen.tsx#L120](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/screens/RecipeScreen.tsx#L120) · «"abre la segunda" abre la sugerencia 2 (RF-14)», «"empieza a cocinar" con un alérgeno sin confirmar no abre y lo dice (CA-06.2)» |

**Auditorías** ([auditorias.md](auditorias.md)):

- **Lighthouse móvil** (24/11, sobre `npm run demo`, emulado en escritorio con 4G simulado): rendimiento 82, accesibilidad 100, mejores prácticas 81 y SEO 91. LCP y TTI de 4,8 s, por encima de la meta de 3 s. El paquete principal bajó de 120 kB a 90,6 kB gzip.
- **Sin conexión**, simulado con Playwright: recargar, abrir la receta, cocinar, avanzar pasos y usar el temporizador funcionan. La voz no funciona sin red, porque su módulo no está en la caché previa.
- **WCAG 2.1 AA**: la revisión estática cumple en casi todos los criterios. Quedan celdas «Revisar en dispositivo» para TalkBack.
- **Navegadores** (Chrome, Edge y Safari desde 360 px): las 28 celdas están pendientes de prueba humana.

## 4. Entrada, salida y modo prueba

Código en `app/src/input/`, `app/src/output/` y `app/src/core/metricsReport.ts`.

| HU | Req. | Estado | Evidencia |
|---|---|---|---|
| HU-12 Bus único y ayuda contextual | RF-12, RF-14 | ✅ | [`commandBus`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/core/commandBus.ts#L11) · «entrega el mismo comando sin importar el canal (RF-12)» · [`helpFor`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/input/help.ts#L250) cambia según la pantalla · «incluye "inicia temporizador" solo si el paso tiene temporizador» (CA-12.3) |
| HU-13 Palabra «chef» y latencia | RF-18, RNF-01 | ✅ / 🟡 | [`createWakeGate`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/input/voice/wakeWord.ts#L59) · «sin palabra de activación no se ejecuta nada», «acepta "chef" seguido del comando dentro de 5 s» (CA-13.2) · [`emitVoice`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/input/voice/confirmation.ts#L18) mide `voice.commandToRender` (CA-13.4) · *el p95 se mide en el teléfono* |
| HU-14 Repetir y canal alterno | RF-19 | ✅ | [`countFailure`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/input/voice/confirmation.ts#L60): al segundo fallo seguido sugiere el gesto equivalente · «sugiere el gesto equivalente a un comando (CA-14.2)» |
| HU-15 Gestos en un Web Worker | RF-20, RNF-02 | ✅ / 🟡 | MediaPipe corre en [`gestureWorker.ts`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/input/gestures/gestureWorker.ts) y ya no traba la pantalla ([`recognizer.ts`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/input/gestures/recognizer.ts#L121)) · «transfiere el cuadro sin copiarlo» (RNF-02), «deslizar hacia la izquierda del usuario avanza y hacia la derecha retrocede» (CA-15.1) |
| HU-16 y HU-17 Cámara, activación y ✌️ | RF-21 a RF-23 | ✅ | [`ChannelStatus`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/input/ChannelStatus.tsx#L12) (CA-16.2) · [`ACTIVATION_GESTURE`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/input/gestures/interpretGestures.ts#L54): «sin el índice levantado no acepta gestos» (CA-17.1) · ✌️ sostenida → `back` en [L99](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/input/gestures/interpretGestures.ts#L99): «la ✌️ sostenida vuelve atrás en cualquier pantalla» |
| HU-18 a HU-21 Accesibilidad | RF-17, RF-23 a RF-27, RNF-15 | ✅ | «con alta tolerancia basta un movimiento corto y lento» (CA-18.1) · regiones `aria-live` en [`output/index.ts`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/output/index.ts#L27) (CA-19.2) · «Javier (USR-004, sordo): sin audio y con subtítulos (CA-20.2)» · [`reportFallback`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/input/fallback.ts#L28) (CA-21.3) |
| Modo prueba de voz | RNF-04, CA-13.5 | ✅ | [`createVoiceTrial`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/input/trial/voiceTrial.ts#L173) · «trae 20 pedidos con los 8 comandos esenciales y todos aparecen», «con ruido de 70 a 80 dB el umbral es ≥ 80 %», «exporta el JSON sin audio ni frases, solo comandos y resultados» |
| Modo prueba de gestos | RNF-05, CA-15.3 | ✅ | [`createGestureRepetitions`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/input/trial/gestureTrial.ts#L160) y [`createCookingSession`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/input/trial/gestureTrial.ts#L279) · «36 de 40 cumple ≥ 90 % y muestra los aciertos por gesto», «con 5 min completos y 1 falso positivo cumple ≤ 1; con 2 no cumple» |
| Resumen de métricas contra umbrales | CA-37.1 | ✅ | [`summarizeMetrics`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/core/metricsReport.ts#L183) calcula p50, p90 y p95 de cada métrica, entre ellas `profile.save`, `community.visible` y `community.queueFlush` · «voz (RNF-01): p95 ≤ 1500 ms cumple en el límite y no cumple por encima» |
| Lectura más lenta con emoción reciente | RF-42, CA-33.2 | ✅ | [`speechRate`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/output/speech.ts#L55): 0,85 durante 30 minutos con nervios, confusión o cansancio · «nervioso hace menos de 30 minutos: 0,85; después de 30 minutos o feliz: 1» |
| Intención por LLM y comandos nuevos | RF-12, CA-06.2 | ✅ | Si ninguna regla reconoce la frase, [`allowedForIntent`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/input/voice/intent.ts#L27) pide al servidor un comando de la pantalla, nunca `confirm` · «un confirm que llegue del servidor nunca se publica (CA-06.2)» · reglas nuevas de navegación, recetas y perfil (incluidas «borra mis datos», «exporta mis datos» y «olvida que…») en `parseCommand.test.ts` · sin voz ni sonido antes del primer toque: [`canPlayAudio`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/output/activation.ts#L8) |

## 5. Servidor de la Comunidad, asistente y arquitectura

Código en `server/`, `shared/src/allergens/`, `shared/src/scaling/` y `app/src/assistant/`.

| HU | Req. | Estado | Evidencia |
|---|---|---|---|
| HU-27 a HU-29 API REST de la Comunidad | RF-33 a RF-37, RNF-09 | ✅ | [`createCommunityRouter`](https://github.com/Akira-13/chef-en-el-aire/blob/main/server/src/community/routes.ts#L17) con [`parseNewPost`](https://github.com/Akira-13/chef-en-el-aire/blob/main/server/src/community/schemas.ts#L156) en zod · «reenviar con el mismo clientId devuelve 200 con lo creado y no duplica (CA-28.3)», «aplaudir dos veces desde el mismo dispositivo cuenta 1 (CA-29.2)», «borrar con otro deviceKey da 403 y con el del autor da 204» |
| HU-28 Moderación y privacidad | RNF-09 | ✅ / 🟡 | [`hasNoLink`](https://github.com/Akira-13/chef-en-el-aire/blob/main/server/src/community/schemas.ts#L26) bloquea enlaces; tope de 10 publicaciones por hora ([`MAX_POSTS_PER_HOUR`](https://github.com/Akira-13/chef-en-el-aire/blob/main/server/src/community/store.ts#L31)); `deviceKey` guardado con hash ([`hashKey`](https://github.com/Akira-13/chef-en-el-aire/blob/main/server/src/community/store.ts#L88)) · «ninguna respuesta contiene el deviceKey ni el clientId», «no guarda los deviceKey en claro en el archivo» · *sin denuncia ni revisión humana* |
| HU-06 Validador de alérgenos | RF-07, RNF-06 | ✅ | [`findAllergens`](https://github.com/Akira-13/chef-en-el-aire/blob/main/shared/src/allergens/index.ts#L126) · matriz de 10 recetas × 4 perfiles en [`index.test.ts`](https://github.com/Akira-13/chef-en-el-aire/blob/main/shared/src/allergens/index.test.ts#L378): «detecta todo con la receta dañada, … (CA-06.3)» · en el servidor: «bloquea si el modelo olvida quitar el maní de la ocopa (CA-06.1)» |
| HU-04 Adaptar con porciones y por voz | RF-05, CA-04.2 | ✅ | `/adapt` escala con [`scaleRecipe`](https://github.com/Akira-13/chef-en-el-aire/blob/main/shared/src/scaling/index.ts#L26) antes del modelo · «escala la receta antes del modelo y conserva el id original (CA-04.2)» · [`AdaptationPanel`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/assistant/AdaptationPanel.tsx#L162): «el comando "adapta la receta" inicia la adaptación igual que el botón (RF-05)» |
| HU-33 Tono con emoción reciente | RF-41, RF-42 | ✅ | [`currentFeeling`](https://github.com/Akira-13/chef-en-el-aire/blob/main/app/src/assistant/AssistantPanel.tsx#L137) viaja al prompt ([prompts.ts#L106](https://github.com/Akira-13/chef-en-el-aire/blob/main/server/src/assistant/prompts.ts#L106)) · «una emoción inferida reciente viaja con la pregunta aunque no se declare aquí (CA-33.2)», «una emoción de hace 2 horas no viaja (CA-33.2)» |
| HU-08 Respaldo DeepSeek → Ollama | RNF-03, RNF-14 | ✅ / 🟡 | [`ProviderSelector.run`](https://github.com/Akira-13/chef-en-el-aire/blob/main/server/src/llm/ProviderSelector.ts#L41) con límite por proveedor · «prueba el alterno si el principal pasa el tiempo límite (CA-08.1)», «puede cambiarse el proveedor principal sin tocar nada más (CA-08.1)» · *`adapt` con Ollama no cumple (tabla de abajo)* |
| Intención por LLM | RF-24, CA-06.2 | ✅ | `/intent` ([routes.ts#L344](https://github.com/Akira-13/chef-en-el-aire/blob/main/server/src/assistant/routes.ts#L344), límite de 3,5 s) y [`parseIntent`](https://github.com/Akira-13/chef-en-el-aire/blob/main/server/src/assistant/parser.ts#L124) con zod y la lista permitida · «nunca devuelve confirm, aunque esté permitido (CA-06.2)», «responde "none" si el comando no está en la lista permitida (CA-06.2)» |
| Cabeceras de seguridad | — | ✅ | [`SECURITY_HEADERS`](https://github.com/Akira-13/chef-en-el-aire/blob/main/server/src/securityHeaders.ts#L20) (CSP, COOP, nosniff, Referrer-Policy y Permissions-Policy) · «/api/health las envía, sin HSTS porque el servidor local no usa HTTPS» |
| Arquitectura C4 | RNF-14 | ✅ | [arquitectura-c4.md](arquitectura-c4.md) (contexto, contenedores, componentes y diferencias con el diseño), [`docs/arquitectura/README.md`](../../arquitectura/README.md) e [`INSTALACION.md`](../../../INSTALACION.md) |

**Latencia del asistente** con umbrales por proveedor (01/12/2026; Ollama con `llama3.2:3b` en CPU):

| Proveedor | Ruta | Pedidos | Fallas | p50 | p90 | Umbral | Resultado |
|---|---|---|---|---|---|---|---|
| Remoto | `ask` | 20 | 0 | 1,9 s | 2,3 s | 8 s | ✅ |
| Remoto | `adapt` | 5 | 0 | 5,0 s | 7,9 s | 8 s | ✅ |
| Remoto | `intent` | 20 | 0 | 0,8 s | 1,4 s | 3 s | ✅ |
| Ollama | `ask` | 20 | 0 | 4,0 s | 5,6 s | 15 s | ✅ |
| Ollama | `adapt` | 5 | 5 | — | — | 15 s | ❌ |
| Ollama | `intent` | 20 | 0 | 0,8 s | 1,2 s | 3,5 s | ✅ |

- **`intent`:** es el último recurso para una frase que ninguna regla local reconoce, así que su umbral es más estricto (RNF-01). El p90 remoto queda en 1,4 s, por debajo de los 3 s; aun así los comandos frecuentes siguen yendo por reglas y la ruta tiene su propio tiempo límite de 3,5 s.
- **Corrección de Ollama en `ask` (22/11: 9 fallas de 20):** el límite general de 8 s cortaba respuestas que el modelo local sí terminaba (p50 de 6,4 s). Ahora Ollama tiene su propio límite de 15 s, el mismo de su umbral (`tiempos_limite_ms` en `server/llm.config.json`), y las 20 respuestas llegan.
- **`adapt` con Ollama sigue ❌, y no es por un error de formato:** al darle tiempo, `llama3.2:3b` devuelve un JSON que valida con zod y sin alérgenos, pero tarda unos 69 s en generar la receta completa (1.277 tokens a unos 18 tokens/s en CPU, con un prompt de unos 1.700). El resultado no es alcanzable en 15 s con este hardware: el cuello de botella es la salida, no el tamaño del prompt. No se relajó ninguna validación de alérgenos; si no responde a tiempo, el asistente contesta "no disponible" y la receta ofrece los sustitutos del recetario, que se calculan en el dispositivo (RF-10). Con GPU o un modelo más pequeño se puede subir `tiempos_limite_ms.ollama` a la medida.

## 6. Pruebas de usabilidad

El protocolo está en [11-protocolo-usabilidad.md](../../11-protocolo-usabilidad.md): 16 criterios (CU-01 a CU-16), consentimiento informado y participantes anónimos (P01 a P08). Las herramientas para medir ya están en la app: modo prueba de voz y de gestos, resumen de métricas contra umbrales y exportación de cada sesión.

**Estado al corte:** las sesiones con usuarios no se hicieron. Por eso RNF-01, RNF-02, RNF-04, RNF-05, RNF-12, RNF-15, RNF-16 y RNF-18 siguen como «métrica por medir» en la [matriz](../../10-matriz-trazabilidad.md). El informe irá en `docs/12-informe-usabilidad.md`, que todavía no existe.

## 7. Conclusiones

1. **Toda la app se maneja sin tocar la pantalla.** Cada pantalla responde a la voz, y la navegación por foco hace que deslizar y el pulgar arriba sirvan en cualquiera de ellas. La intención por LLM entra solo cuando ninguna regla reconoce la frase, así que no frena los comandos frecuentes.
2. **La seguridad alimentaria no depende del LLM ni de un gesto.** Los alérgenos se detectan en el dispositivo, también en las recetas que publican otros. Los controles que desbloquean un alérgeno o borran los datos solo se confirman tocando o diciendo «confirmo».
3. **La Comunidad cubre el multiusuario sin tiempo real.** Usa REST con sondeo y cola sin conexión, solo publica el alias y los motivos de salud viajan únicamente con consentimiento. En dos teléfonos, lo publicado se vio en 2 s (límite 5 s).
4. **Lo que falta es medir, no programar.** Quedan las sesiones con usuarios, Lighthouse en un teléfono real, la matriz de navegadores, el tiempo de la cola sin conexión y el proveedor local en `adapt`, que tarda unos 69 s en CPU.
