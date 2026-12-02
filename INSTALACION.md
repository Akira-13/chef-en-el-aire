# Guía de instalación

## Requisitos

- Node.js 22.12 o superior (con npm).
- Para probar en el teléfono: Chrome en Android y [`cloudflared`](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/), que crea un túnel HTTPS gratuito sin cuenta.
- Opcional: una clave de [DeepSeek](https://platform.deepseek.com/api_keys) para el asistente. Sin clave, la app funciona igual y el asistente aparece como "no disponible".
- Opcional: [Ollama](https://ollama.com/download) como respaldo local del asistente (ver "Configuración del asistente").

## Instalación

```bash
npm install
cp server/.env.example server/.env   # y completa DEEPSEEK_API_KEY
```

## Desarrollo

```bash
npm run dev
```

- App: http://localhost:5173
- API: http://localhost:3001 (la app le redirige `/api`)

Para probar la versión compilada (la PWA con su service worker) con la API aparte, deja el servidor en el puerto 3001 y abre la vista previa de Vite, que también le redirige `/api`:

```bash
npm run dev -w @chef/server           # API en :3001
npm run build && npm run preview -w @chef/app   # PWA compilada en http://localhost:4173
```

## Probar en el teléfono

La cámara, el micrófono, la instalación de la PWA y el modo sin conexión requieren HTTPS. Con el túnel, el teléfono abre la app por una URL `https://….trycloudflare.com`:

```bash
npm run demo                                  # compila la app y sirve API y PWA en :3000
cloudflared tunnel --url http://localhost:3000
```

`npm run demo` sirve la API y la PWA desde un solo origen en el puerto **3000** (el servidor de desarrollo usa el 3001). Por eso un solo túnel basta.

La cámara de gestos corre en el Inicio, la Receta, la cocina, la celebración, la bienvenida y la Comunidad, así que, con los gestos activos, Chrome pide el permiso de la cámara desde el Inicio y no solo al cocinar.

Para desarrollar con recarga en caliente desde el teléfono, deja `npm run dev` corriendo y abre el túnel a `http://localhost:5173`.

## Configuración del asistente

El proveedor de LLM se elige en `server/llm.config.json`, sin tocar la interfaz:

```json
{
  "llm": {
    "principal": "remoto",
    "alterno": "ollama",
    "tiempo_limite_ms": 8000,
    "tiempos_limite_ms": { "ollama": 15000 }
  }
}
```

- `principal` y `alterno` son `remoto` (DeepSeek) u `ollama`. Si el principal falla, expira o devuelve una respuesta que no se puede interpretar, se prueba el alterno.
- `tiempo_limite_ms` es el límite de cada intento. Si los dos proveedores fallan, el asistente responde "no disponible" y la receta original sigue usable.
- `tiempos_limite_ms` (opcional) da un límite propio a un proveedor. Por defecto Ollama espera 15 s, porque un modelo local en CPU tarda más que el remoto.
- La configuración se lee en cada pedido: cambiar el archivo no exige reiniciar el servidor.

Las claves y los modelos van en `server/.env` (a partir de `server/.env.example`). La clave nunca llega al navegador.

| Variable            | Para qué sirve                            | Valor por defecto               |
| ------------------- | ----------------------------------------- | ------------------------------- |
| `DEEPSEEK_API_KEY`  | Clave de DeepSeek (`remoto`)              | vacía: el proveedor se omite    |
| `DEEPSEEK_MODEL`    | Modelo de DeepSeek                        | `deepseek-flash`                |
| `DEEPSEEK_BASE_URL` | Dirección de la API de DeepSeek           | `https://api.deepseek.com`      |
| `OLLAMA_URL`        | Servidor de Ollama (`ollama`)             | `http://localhost:11434`        |
| `OLLAMA_MODEL`      | Modelo local de Ollama                    | `llama3.1`                      |
| `PORT`              | Puerto del servidor                       | 3001 con `dev`, 3000 con `demo` |
| `COMMUNITY_FILE`    | Archivo de la Comunidad (ver "Comunidad") | `server/.data/community.json`   |

### Ollama como respaldo (opcional)

Con [Ollama](https://ollama.com/download) el asistente sigue respondiendo cuando DeepSeek no está disponible o no hay clave. El primer modelo se descarga una sola vez y necesita varios GB de disco:

```bash
ollama pull llama3.1      # o el modelo que pongas en OLLAMA_MODEL
ollama serve              # si no corre ya como servicio; escucha en :11434
curl localhost:11434/api/tags   # debe listar el modelo descargado
```

Para comprobar el respaldo, deja `DEEPSEEK_API_KEY` vacía (o con una clave inválida) y llama a una de las rutas de abajo: la consola del servidor muestra `[llm] remoto no está configurado, se omite` o `[llm] remoto falló` y luego `[llm] respondió ollama en … ms`. Para usar solo el modelo local, pon `"principal": "ollama"`.

### Probar el asistente con `curl`

Con el servidor en marcha (`npm run dev`, o `npm run dev -w @chef/server` si no necesitas la app), en otra terminal:

```bash
curl localhost:3001/api/health     # muestra el proveedor principal, el alterno y si la Comunidad puede escribir
```

Adaptar la ocopa (REC-008) para una persona alérgica al maní. Debe responder en unos 8 s como máximo; `status` es `ok` si la receta quedó sin alérgenos o `blocked` (con `findings`) si el validador local encontró alguno:

```bash
curl -X POST localhost:3001/api/assistant/adapt -H 'Content-Type: application/json' \
  -d '{"recipeId":"REC-008","constraints":{"allergies":["mani"],"dinerRestrictions":[],"diet":"omnivora"},"pantry":[],"skillLevel":"novato"}'
```

Preguntar sobre un paso (`answer` de 2 frases como máximo y, a veces, `moreDetail`):

```bash
curl -X POST localhost:3001/api/assistant/ask -H 'Content-Type: application/json' \
  -d '{"recipeId":"REC-008","stepNumber":4,"question":"¿Cuánto hiervo las papas?","skillLevel":"novato","constraints":{"allergies":["mani"],"dinerRestrictions":[],"diet":"omnivora"}}'
```

Explicar un paso. Si el paso trae su señal de "cuándo está listo" (por ejemplo el paso 1), responde al instante con `readyCueSource: "recipe"` y sin llamar al modelo; si no (paso 4), la genera el asistente y la marca como `"assistant"`:

```bash
curl -X POST localhost:3001/api/assistant/explain -H 'Content-Type: application/json' \
  -d '{"recipeId":"REC-008","stepNumber":4,"skillLevel":"novato","constraints":{"allergies":["mani"],"dinerRestrictions":[],"diet":"omnivora"}}'
```

Traducir una frase libre a un comando de la pantalla (`/intent`). Es el último recurso cuando ninguna regla local reconoce lo que dijo la persona: la voz de la app la consulta (`createIntentResolver` en `app/src/input/voice/intent.ts`) si hay conexión, y sin ella o sin coincidencia sigue como antes (pregunta libre en Cocina e Inicio, «No entendí» en las demás pantallas). Aquí se prueba directamente con `curl`. `allowed` lista los comandos válidos en esa pantalla y `suggestions`, opcional, los nombres de las 3 sugerencias del Inicio para resolver "la de pollo". Responde `{"status":"ok","command":{"type":"openProfile"}}`; si la frase no corresponde a ninguna acción permitida, `{"status":"none"}`; y si ningún proveedor responde en 3,5 s, `503` con `{"status":"unavailable"}`. `confirm` nunca sale de esta ruta, porque desbloquearía un alérgeno:

```bash
curl -X POST localhost:3001/api/assistant/intent -H 'Content-Type: application/json' \
  -d '{"text":"llévame a mi perfil","screen":"home","allowed":["openProfile","goHome","openRecipe"]}'
```

Si la respuesta de `ask` o `explain` nombra un alérgeno del perfil, trae `allergenWarnings`. Si ningún proveedor responde, las rutas `adapt`, `ask` y `explain` devuelven `503` con `{"status":"unavailable","message":"El asistente no está disponible, sigues con la receta original."}`; la app muestra ese aviso y, en la pantalla de la receta, ofrece los sustitutos del recetario que no necesitan al asistente.

## Comunidad

Las publicaciones, comentarios y aplausos de la Comunidad se guardan en un archivo JSON del servidor. Por defecto es `server/.data/community.json`; para usar otra ruta, define `COMMUNITY_FILE` en `server/.env`. La carpeta `server/.data/` no se sube al repositorio (está en `.gitignore`).

Si el archivo no existe, el servidor lo crea con dos publicaciones de ejemplo la primera vez que alguien abre la Comunidad después de arrancar.

### Vaciar la Comunidad antes de la demo

1. Detén el servidor.
2. Borra el archivo:

   ```bash
   rm server/.data/community.json   # o el archivo de COMMUNITY_FILE
   ```

3. Vuelve a arrancar el servidor. La Comunidad empieza solo con las dos publicaciones de ejemplo.

Hazlo con el servidor detenido: mientras corre, mantiene las publicaciones en memoria y volvería a escribir el archivo en el siguiente cambio. Si el archivo se daña, el servidor lo aparta como `community.json.dañado-<marca de tiempo>` y empieza de nuevo con las publicaciones de ejemplo.

## Cabeceras de seguridad

Todas las respuestas del servidor (la API y, con `npm run demo`, también la PWA) llevan estas cabeceras. Se aplican en `server/src/securityHeaders.ts` y, para el despliegue en Vercel, en `headers` de `vercel.json`:

| Cabecera                       | Valor                                                                          |
| ------------------------------ | ------------------------------------------------------------------------------ |
| `Content-Security-Policy`      | `default-src 'self'`; scripts `'self' 'wasm-unsafe-eval'` (MediaPipe compila wasm); `worker-src` y `media-src` `'self' blob:`; `img-src` `'self' data: blob:`; `connect-src 'self'`; estilos `'self' 'unsafe-inline'`; `frame-ancestors 'none'` |
| `Cross-Origin-Opener-Policy`   | `same-origin`                                                                  |
| `X-Content-Type-Options`       | `nosniff`                                                                      |
| `Referrer-Policy`              | `strict-origin-when-cross-origin`                                              |
| `Permissions-Policy`           | `camera=(self), microphone=(self)`                                             |
| `Strict-Transport-Security`    | Solo en Vercel (`vercel.json`), que sirve HTTPS; el servidor local no la envía |

Si agregas un recurso de otro origen (una fuente, un script, una API), la política lo bloquea: súmalo a la lista de `securityHeaders.ts` y de `vercel.json`. Las violaciones aparecen en la consola del navegador como `Refused to …`. Comprueba las cabeceras con `curl -I localhost:3000/` tras `npm run demo`.

## Despliegue en Vercel

`vercel.json` define dos servicios: `app` (la PWA, con Vite) y `server` (la API, con Express y entrada `src/index.ts`), y reescribe `/api/*` hacia el servidor y el resto hacia la PWA. Ahí también están las cabeceras de seguridad de la sección anterior.

## Medir la latencia del asistente

```bash
npm run measure:llm -w @chef/server
```

El script manda 20 preguntas a `/api/assistant/ask`, 5 adaptaciones a `/api/assistant/adapt` y 20 frases a `/api/assistant/intent`, primero con el proveedor remoto (si hay `DEEPSEEK_API_KEY`) y luego con Ollama (si responde en `OLLAMA_URL`). En cada pasada usa solo ese proveedor, sin respaldo. Imprime p50, p90 y máximo, y compara el p90 con el umbral: 8 s para el remoto y 15 s para Ollama; en `intent`, pensado como último recurso, 3 s para el remoto y 3,5 s para Ollama.

- **Llama a un servicio externo de pago:** cada ejecución consume 45 pedidos a DeepSeek, que pueden costar dinero. Ejecútalo a mano y solo cuando lo necesites.
- **No forma parte de `npm run check`.**
- El resultado se guarda en `server/.data/llm-latency-<fecha>.json`. Termina con código de error si algún umbral no se cumple o si no se pudo medir ningún proveedor.

## Verificación

```bash
npm run check   # formato, tipos, pruebas y build
```
