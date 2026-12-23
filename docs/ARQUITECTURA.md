# Arquitectura

## Vista general

```text
App anfitriona
  └─ .env (EXPO_PUBLIC_*)
       └─ mapeo explícito → createConfigFromEnv() → ApklisAdsConfig | null
            └─ <ApklisAdsProvider config onDiagnostic>
                 ├─ store SQLite (expo-sqlite, base dedicada)
                 ├─ catálogo paginado (fetch + timeout + validación)
                 ├─ motor de filtros, rotación, límites y tiempos
                 ├─ AdOverlay (snackbar top/bottom o modal)
                 └─ children (la app anfitriona)
```

Principios:

- **Sin backend propio.** La app habla directamente con el catálogo público de Apklis y con la URL de ficha configurada.
- **Sin estado externo.** No hay Redux, Zustand, React Query, axios ni ORM.
- **Sin código nativo propio.** React Native + `expo-sqlite` + `react-native-safe-area-context`; funciona en Expo Go.
- **Aislar lo cambiante.** La forma del JSON de Apklis solo se conoce en `catalog/fetchDeveloperCatalog.ts`; las URLs solo viven en `.env`/configuración.
- **Fallar cerrado.** Sin configuración válida o sin caché vigente no se muestran anuncios.

## Estructura de la librería

```text
packages/react-native-apklis-ads/
├── src/
│   ├── index.ts                         API pública
│   ├── types.ts                         Tipos y contratos
│   ├── config.ts                        Validación de entorno → configuración
│   ├── catalog/fetchDeveloperCatalog.ts Descarga paginada y normalización
│   ├── engine/filters.ts                Filtros y selección siguiente
│   ├── engine/scheduling.ts             Límites, retardos y clave de día
│   ├── storage/types.ts                 Interfaz AdStore
│   ├── storage/SqliteAdStore.ts         Implementación SQLite y migraciones
│   ├── ui/ApklisAdsProvider.tsx         Orquestación, temporizadores y contexto
│   ├── ui/AdOverlay.tsx                 UI snackbar/modal
│   └── utils/                           Plantillas de URL y validación HTTPS
├── tests/                               Pruebas unitarias con node:test + tsx
├── tsconfig.json / tsconfig.build.json
└── package.json
```

La app de demostración (`apps/demo`) contiene la pantalla de prueba, el mapeo `.env` → configuración y el tema de ejemplo.

## Modelo de datos y SQLite

Cada base contiene tres tablas con prefijo `apklis_`:

```sql
CREATE TABLE apklis_ads_meta (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
-- claves: developer, fetched_at, last_shown_package

CREATE TABLE apklis_ads_apps (
  package_name TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  icon_url TEXT,
  position INTEGER NOT NULL
);

CREATE TABLE apklis_ads_daily_impressions (
  day TEXT PRIMARY KEY NOT NULL,       -- YYYY-MM-DD local
  impressions INTEGER NOT NULL
);
```

- `PRAGMA journal_mode = WAL`.
- Migraciones versionadas con `PRAGMA user_version` y ejecutadas en transacción exclusiva.
- `replaceCatalog` borra e inserta apps y actualiza `developer`/`fetched_at` en una sola transacción exclusiva; si la descarga o la validación fallan antes, la caché anterior queda intacta.
- `recordImpression` incrementa el contador del día, actualiza `last_shown_package` y elimina contadores de días anteriores en una transacción exclusiva.
- La conexión se reutiliza por `databaseName` mediante un mapa de promesas; si falla la apertura, se descarta para permitir reintentos.
- La base debe ser dedicada a la librería porque `user_version` es global al archivo.

## Flujo de arranque

1. El provider crea el `AdStore` y lanza en paralelo la lectura de caché, última app mostrada y contador diario.
2. Si la caché es del mismo desarrollador y `now - fetchedAt <= cacheMaxStaleMs`, se publica como estado `ready` y se programa un anuncio a `initialDelayMs`.
3. Si no hay caché del desarrollador o `now - fetchedAt >= cacheTtlMs`, se llama a `refreshCatalog()`.
4. Si no hay caché utilizable y la descarga falla, el estado pasa a `error`, no se programan anuncios y se emite el diagnóstico. Si había caché válida, se mantiene `ready` con el aviso.
5. Con el catálogo en memoria, cada intento de mostrar aplica filtros, comprueba límites, elige la siguiente app y registra la impresión. Antes de mostrar también comprueba que la caché no supere `cacheMaxStaleMs`; si la supera, no muestra y fuerza una actualización.

## Descarga del catálogo

`fetchDeveloperCatalog(config, fetchImpl?)`:

- Construye la URL con `buildCatalogUrl` sustituyendo `{username}`, `{limit}` (50) y `{offset}` (posición acumulada).
- Usa `fetch` con `Accept: application/json` y `AbortController` para aplicar `requestTimeoutMs`.
- Clasifica errores: `timeout`, `network`, `http`, `invalid-response`.
- Valida el sobre `{ count: number, results: unknown[] }`. Recorre páginas hasta `collected >= count`.
- Si una página llega vacía antes de cubrir `count`, falla con `invalid-response` (no se reemplaza la caché con datos parciales). Si se alcanza `maxPages`, también falla.
- Normaliza cada app: `package_name` debe cumplir `^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+$`; `name` se limpia de controles y espacios repetidos, con 1–200 caracteres; `icon` se acepta solo si es HTTPS y, si hay `allowedIconHosts`, pertenece a uno de esos hosts. Los campos desconocidos se ignoran.
- Deduplica por `package_name` conservando la última aparición y el orden de inserción.
- La función acepta un `fetchImpl` inyectable para pruebas; en producción usa el `fetch` global.

El resultado solo se escribe en SQLite si la función termina sin lanzar. Después se actualizan `appsRef`, `cacheFetchedAtRef`, `appCount`, `status` y el temporizador de refresco.

## Motor de anuncios

### Filtros y rotación (`engine/filters.ts`)

- `allowPackages` vacío = todas las apps; si no está vacío, solo esos packages.
- Se excluyen `excludePackages` y siempre `currentAppPackage`.
- `selectNextApp` devuelve la siguiente app en el orden filtrado después de `lastShownPackage`; si no existe o no está, devuelve la primera. Con una sola candidata devuelve esa misma. No repite mientras haya más de una y el orden no cambie.

### Límites y tiempos (`engine/scheduling.ts`)

- `canShowAd`: `maxPerSession`/`maxPerDay` a `0` significan sin límite. `ignoreLimits` solo lo usa `showNow({ ignoreLimits: true })`.
- Contador de sesión: en memoria, empieza en 0 en cada proceso. Se incrementa al mostrar, igual que el diario.
- Contador diario: se lee de SQLite al arrancar y al cambiar el día local (`YYYY-MM-DD`).
- `computeNextDelayMs`: `timeout` y `background` → `intervalMs`; `dismissed`, `action` y `catalog` → `max(intervalMs, cooldownMs)`.
- En `top`/`bottom`, un temporizador de `visibleMs` cierra el anuncio con motivo `timeout`. En `modal` no se crea.

### Estados y temporizadores (`ui/ApklisAdsProvider.tsx`)

Estados del provider: `disabled`, `loading`, `ready`, `error`.

- Un único temporizador de intento (`attemptTimerRef`) y una fecha `nextDueAtRef`; las llamadas automáticas vencidas antes de tiempo reprograman en lugar de mostrar.
- `showLockRef` evita dos intentos concurrentes mientras se espera a SQLite.
- Temporizador de ocultación (`hideTimerRef`), de refresco (`refreshTimerRef`) y promesa en curso (`refreshPromiseRef`) para deduplicar actualizaciones.
- `AppState`:
  - Al salir de `active`: se cancela el intento, se cierra el anuncio visible con motivo `background` y se guarda la próxima fecha.
  - Al volver a `active`: se refresca si la caché está vencida, se recarga el contador si cambió el día y se programa `max(nextDueAt, now + initialDelayMs)`.
- Un fallo de refresco con caché existente reintenta en `min(cacheTtlMs, 5 min)`.

## Interfaz

`AdOverlay` es un componente sin estado de negocio:

- **Snackbar (`top`/`bottom`)**: tarjeta flotante absoluta con icono (o inicial), nombre, subtítulo, botón ×, botón **Ver en Apklis** y tarjeta pulsable. Aparece con animación de opacidad y desplazamiento. Respeta el área segura mediante `SafeAreaInsetsContext` con reserva de ceros.
- **Modal (`modal`)**: `Modal` transparente con fondo atenuado, tarjeta centrada, botón ×, cierre al pulsar el fondo y `onRequestClose` para el botón atrás de Android. Sin autocierre.
- Textos configurables con marcadores `{developer}` y `{name}` en el subtítulo. Etiquetas de accesibilidad en botones.
- Si el icono falla o no cumple la política de hosts, se muestra la inicial del nombre.

El provider reutiliza un `SafeAreaProvider` existente o crea uno propio con `initialWindowMetrics`, de modo que la app anfitriona no necesita configuración extra para áreas seguras.

## Seguridad y privacidad

- No se hardcodean URLs, tokens ni rutas sensibles en el código de la librería; las URLs son configuración validada.
- Solo se aceptan plantillas `https://`; se rechazan credenciales embebidas, esquemas como `javascript:` y caracteres de espacio/control.
- Los package names se validan antes de consultar el catálogo, guardarlos o construir la URL de ficha.
- Los iconos requieren HTTPS y pueden restringirse a hosts permitidos; nunca se ejecutan contenidos remotos ni se abre un WebView.
- La librería no recopila identificadores de dispositivo, no envía analítica y no imprime secretos.
- `.env` está ignorado por Git; `.env.example` solo contiene valores públicos de ejemplo.

## Pruebas y verificaciones

- `packages/react-native-apklis-ads/tests/config.test.ts`: validación, valores por defecto, rangos y errores.
- `tests/filters.test.ts`: filtros, exclusión de app anfitriona, rotación, límites, retardos y día local.
- `tests/catalog.test.ts`: paginación, normalización, deduplicación, política de iconos, HTTP, red, timeout, truncado, `maxPages` y codificación del desarrollador.
- `tests/utils.test.ts`: plantillas y validación HTTPS.
- Ejecución: `npm test` (39 pruebas, `tsx --test`).
- Tipos: `npm run typecheck` (compila la librería y revisa librería + demo en modo estricto).
- Bundle Android: `npx expo export --platform android` desde `apps/demo` para comprobar que Metro resuelve el paquete del workspace.
- Compatibilidad Expo: `npx expo install --check` y `npx expo-doctor`.
- Prueba manual en Android con Expo Go mediante el túnel de Metro.

No hay pruebas instrumentadas en dispositivo dentro de este entorno (no hay Android SDK, emulador ni acceso físico); la validación de UI y de SQLite en Expo Go depende de la prueba manual con el enlace de la demo.

## Decisiones y descartes

- **API interna en vez de scraping o WebView.** La web de Apklis es una SPA Angular; el recurso JSON que consume (`v2/application/?owner_username=...`) devuelve los campos necesarios. No se promete estabilidad de contrato.
- **Un solo CTA, sin compra.** El objetivo es promocionar apps y llevar a la ficha; el flujo de compra nativo de Apklis queda fuera.
- **SQLite dedicado.** Permite persistir rotación, caché y límites diarios sin añadir backend ni estado externo.
- **Configuración validada por la app anfitriona.** La librería no depende de `process.env` ni de Expo, lo que facilita su uso en cualquier app React Native Android.
- **Snapshot completo del catálogo.** Descargar todas las páginas antes de reemplazar evita mezclar páginas de distintas versiones y perder apps ante fallos parciales.
- **Rotación secuencial persistente.** Más predecible y fácil de probar que una rotación aleatoria; no repite con más de una candidata.
- **Sin publicación todavía.** El paquete está listo para `npm pack`; publicar en npm o subir el repositorio a un remoto requiere autorización expresa.
