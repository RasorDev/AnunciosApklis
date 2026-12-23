# Configuración

La librería **no lee archivos `.env` ni `process.env`**. La app anfitriona lee sus variables `EXPO_PUBLIC_*` y las pasa explícitamente a `createConfigFromEnv(raw)`. Esa función valida todo y devuelve un `ApklisAdsConfig` inmutable o `null` si la publicidad está desactivada.

La demo hace este mapeo en `apps/demo/src/env.ts` y su plantilla está en `apps/demo/.env.example`.

## Tabla de variables

| Variable `.env` de la demo | Campo de `ApklisAdsEnvSource` | Obligatorio | Regla / valor por defecto |
| --- | --- | --- | --- |
| `EXPO_PUBLIC_APKLIS_ADS_ENABLED` | `enabled` | Sí | `true` o `false`. Si es `false`, `createConfigFromEnv` devuelve `null`. |
| `EXPO_PUBLIC_APKLIS_DEVELOPER` | `developer` | Sí | `[A-Za-z0-9._-]`, 1–64 caracteres. Es el `owner_username` de Apklis. |
| `EXPO_PUBLIC_APKLIS_CATALOG_URL_TEMPLATE` | `catalogUrlTemplate` | Sí | URL `https://` con los marcadores `{username}`, `{limit}` y `{offset}`. |
| `EXPO_PUBLIC_APKLIS_APP_URL_TEMPLATE` | `appUrlTemplate` | Sí | URL `https://` con el marcador `{package}`. |
| `EXPO_PUBLIC_APKLIS_DATABASE_NAME` | `databaseName` | Sí | Solo letras, números, `.`, `_` y `-`; sin rutas ni `..`. Usa un archivo dedicado. |
| `EXPO_PUBLIC_APKLIS_CURRENT_APP_PACKAGE` | `currentAppPackage` | No | Package name de la app anfitriona. Se excluye siempre del catálogo. |
| `EXPO_PUBLIC_APKLIS_PLACEMENT` | `placement` | Sí | `top`, `bottom` o `modal`. |
| `EXPO_PUBLIC_APKLIS_ALLOW_PACKAGES` | `allowPackages` | No | Lista separada por comas. Vacío = todas las apps del desarrollador. |
| `EXPO_PUBLIC_APKLIS_EXCLUDE_PACKAGES` | `excludePackages` | No | Lista separada por comas que se excluye siempre. |
| `EXPO_PUBLIC_APKLIS_ALLOWED_ICON_HOSTS` | `allowedIconHosts` | No | Hosts separados por comas permitidos para iconos. Vacío = cualquier host HTTPS. |
| `EXPO_PUBLIC_APKLIS_THEME_BACKGROUND` | `themeBackground` | Sí | Color hexadecimal `#RGB`, `#RGBA`, `#RRGGBB` o `#RRGGBBAA`. |
| `EXPO_PUBLIC_APKLIS_THEME_TITLE` | `themeTitle` | Sí | Color hexadecimal. |
| `EXPO_PUBLIC_APKLIS_THEME_SUBTITLE` | `themeSubtitle` | Sí | Color hexadecimal. |
| `EXPO_PUBLIC_APKLIS_THEME_ACCENT` | `themeAccent` | Sí | Color hexadecimal del botón y acentos. |
| `EXPO_PUBLIC_APKLIS_THEME_ACCENT_TEXT` | `themeAccentText` | Sí | Color hexadecimal del texto del botón. |
| `EXPO_PUBLIC_APKLIS_THEME_BORDER` | `themeBorder` | Sí | Color hexadecimal de bordes y fondo del icono de reserva. |
| `EXPO_PUBLIC_APKLIS_THEME_BACKDROP` | `themeBackdrop` | Sí | Color hexadecimal de fondo del modal (admite alfa). |
| `EXPO_PUBLIC_APKLIS_CORNER_RADIUS` | `cornerRadius` | Sí | Entero 0–64. |
| `EXPO_PUBLIC_APKLIS_INITIAL_DELAY_MS` | `initialDelayMs` | Sí | Entero 0–86 400 000. Retardo antes del primer anuncio al arrancar o volver al frente. |
| `EXPO_PUBLIC_APKLIS_INTERVAL_MS` | `intervalMs` | Sí | Entero 1 000–86 400 000. Espera tras el autocierre de un snackbar. |
| `EXPO_PUBLIC_APKLIS_VISIBLE_MS` | `visibleMs` | Sí | Entero 1 000–600 000. Tiempo visible de `top`/`bottom`. En `modal` no aplica. |
| `EXPO_PUBLIC_APKLIS_COOLDOWN_MS` | `cooldownMs` | Sí | Entero 0–86 400 000. Espera extra tras cierre manual o apertura de ficha. |
| `EXPO_PUBLIC_APKLIS_REQUEST_TIMEOUT_MS` | `requestTimeoutMs` | Sí | Entero 1 000–60 000. Tiempo máximo por página del catálogo. |
| `EXPO_PUBLIC_APKLIS_CACHE_TTL_MS` | `cacheTtlMs` | Sí | Entero 60 000–2 592 000 000. Antigüedad a partir de la cual se refresca. |
| `EXPO_PUBLIC_APKLIS_CACHE_MAX_STALE_MS` | `cacheMaxStaleMs` | Sí | Entero ≥ `cacheTtlMs` y ≤ 31 536 000 000. Antigüedad máxima para mostrar caché. |
| `EXPO_PUBLIC_APKLIS_MAX_PER_SESSION` | `maxPerSession` | Sí | Entero 0–1 000. `0` = sin límite. Cuenta impresiones desde que arranca el proceso. |
| `EXPO_PUBLIC_APKLIS_MAX_PER_DAY` | `maxPerDay` | Sí | Entero 0–1 000. `0` = sin límite. Cuenta impresiones del día local, persistidas en SQLite. |
| `EXPO_PUBLIC_APKLIS_MAX_PAGES` | `maxPages` | Sí | Entero 1–100. Tope de páginas por actualización para evitar bucles. |
| `EXPO_PUBLIC_APKLIS_SUBTITLE_TEMPLATE` | `subtitleTemplate` | No | Hasta 120 caracteres. Por defecto `Más apps de {developer}`. Admite `{developer}` y `{name}`. |
| `EXPO_PUBLIC_APKLIS_ACTION_LABEL` | `actionLabel` | No | Hasta 30 caracteres. Por defecto `Ver en Apklis`. |
| `EXPO_PUBLIC_APKLIS_CLOSE_LABEL` | `closeLabel` | No | Hasta 40 caracteres. Por defecto `Cerrar anuncio`. |

Los valores con `#`, espacios o llaves deben ir entre comillas dobles en `.env` (por ejemplo `EXPO_PUBLIC_APKLIS_THEME_BACKGROUND="#FFFFFF"`), porque así los interpreta Expo.

## Forma del objeto `ApklisAdsConfig`

```ts
interface ApklisAdsConfig {
  developer: string;
  catalogUrlTemplate: string;
  appUrlTemplate: string;
  databaseName: string;
  currentAppPackage?: string;
  allowPackages: string[];
  excludePackages: string[];
  allowedIconHosts: string[];
  placement: 'top' | 'bottom' | 'modal';
  cornerRadius: number;
  theme: {
    background: string; title: string; subtitle: string;
    accent: string; accentText: string; border: string; backdrop: string;
  };
  timing: {
    initialDelayMs: number; intervalMs: number; visibleMs: number;
    cooldownMs: number; requestTimeoutMs: number; cacheTtlMs: number;
    cacheMaxStaleMs: number; maxPerSession: number; maxPerDay: number;
  };
  copy: { subtitleTemplate: string; actionLabel: string; closeLabel: string };
  maxPages: number;
}
```

## Errores de configuración

`createConfigFromEnv` lanza `ApklisAdsConfigError` con un mensaje que lista **todos** los problemas detectados. En la app anfitriona conviene capturarlo y pasar `null` al provider para fallar de forma segura (sin anuncios):

```ts
function safeConfig() {
  try {
    return createConfigFromEnv(rawEnv);
  } catch (error) {
    if (error instanceof ApklisAdsConfigError) {
      console.warn(error.message);
    }
    return null;
  }
}
```

La demo muestra ese error en pantalla.

## Plantilla de catálogo y ficha

Valores usados en la demo:

```dotenv
EXPO_PUBLIC_APKLIS_CATALOG_URL_TEMPLATE="https://api.apklis.cu/v2/application/?owner_username={username}&limit={limit}&offset={offset}"
EXPO_PUBLIC_APKLIS_APP_URL_TEMPLATE="https://www.apklis.cu/application/{package}"
```

- `{username}` se sustituye por `developer` codificado con `encodeURIComponent`.
- `{limit}` es 50 (tamaño de página interno de la librería).
- `{offset}` avanza según las entradas recibidas.
- `{package}` se sustituye por el package name de la app promocionada codificado con `encodeURIComponent`.

La librería no incluye ninguna URL de Apklis en su código; si Apklis cambia las rutas, solo se actualiza el `.env` de la app anfitriona.

## Posiciones

| `placement` | Presentación | Cierre |
| --- | --- | --- |
| `top` | Snackbar flotante sobre el contenido, respetando el área segura superior. | Automático tras `visibleMs`, botón × o toque en la tarjeta/CTA para abrir la ficha. |
| `bottom` | Snackbar flotante sobre el contenido, respetando el área segura inferior. | Igual que `top`. |
| `modal` | Diálogo centrado con fondo atenuado. | Manual: botón ×, toque fuera de la tarjeta, botón atrás de Android o al abrir la ficha. No se autocierra. |

En todas las posiciones la tarjeta y el botón **Ver en Apklis** realizan la misma acción: abrir `appUrlTemplate` con el package de la app mostrada. No hay botón ni flujo de compra.
