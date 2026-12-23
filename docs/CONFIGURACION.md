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
| `EXPO_PUBLIC_APKLIS_PLACEMENT` | `placement` | Sí | `top` o `bottom`. `modal` ya no existe. |
| `EXPO_PUBLIC_APKLIS_ALLOW_PACKAGES` | `allowPackages` | No | Lista separada por comas. Vacío = todas las apps del desarrollador. |
| `EXPO_PUBLIC_APKLIS_EXCLUDE_PACKAGES` | `excludePackages` | No | Lista separada por comas que se excluye siempre. |
| `EXPO_PUBLIC_APKLIS_ALLOWED_ICON_HOSTS` | `allowedIconHosts` | No | Hosts separados por comas permitidos para iconos. Vacío = cualquier host HTTPS. |
| `EXPO_PUBLIC_APKLIS_THEME_BACKGROUND` | `themeBackground` | Sí | Color hexadecimal de fondo del toast. |
| `EXPO_PUBLIC_APKLIS_THEME_TITLE` | `themeTitle` | Sí | Color hexadecimal del nombre de la app, la × y la sombra. |
| `EXPO_PUBLIC_APKLIS_THEME_SUBTITLE` | `themeSubtitle` | Sí | Color hexadecimal del subtítulo. |
| `EXPO_PUBLIC_APKLIS_THEME_BORDER` | `themeBorder` | Sí | Color hexadecimal del borde y del fondo del icono de reserva. |
| `EXPO_PUBLIC_APKLIS_CORNER_RADIUS` | `cornerRadius` | Sí | Entero 0–64. |
| `EXPO_PUBLIC_APKLIS_INITIAL_DELAY_MS` | `initialDelayMs` | Sí | Entero 0–86 400 000. Retardo antes del primer anuncio al arrancar o volver al frente. |
| `EXPO_PUBLIC_APKLIS_INTERVAL_MS` | `intervalMs` | Sí | Entero 1 000–86 400 000. Espera tras el autocierre de un anuncio. |
| `EXPO_PUBLIC_APKLIS_VISIBLE_MS` | `visibleMs` | Sí | Entero 1 000–600 000. Tiempo que el anuncio permanece visible antes de autocerrarse. |
| `EXPO_PUBLIC_APKLIS_COOLDOWN_MS` | `cooldownMs` | Sí | Entero 0–86 400 000. Espera extra tras cierre manual o apertura de la ficha. |
| `EXPO_PUBLIC_APKLIS_REQUEST_TIMEOUT_MS` | `requestTimeoutMs` | Sí | Entero 1 000–60 000. Tiempo máximo por página del catálogo. |
| `EXPO_PUBLIC_APKLIS_CATALOG_REFRESH_INTERVAL_MS` | `catalogRefreshIntervalMs` | No | Entero 60 000–2 592 000 000. Si se omite o está vacío: `86400000` (24 h). Frecuencia mínima con la que se intenta actualizar el catálogo al abrir o volver al primer plano. |
| `EXPO_PUBLIC_APKLIS_MAX_PER_SESSION` | `maxPerSession` | Sí | Entero 0–1 000. `0` = sin límite. Cuenta impresiones desde que arranca el proceso. |
| `EXPO_PUBLIC_APKLIS_MAX_PER_DAY` | `maxPerDay` | Sí | Entero 0–1 000. `0` = sin límite. Cuenta impresiones del día local, persistidas en SQLite. |
| `EXPO_PUBLIC_APKLIS_MAX_PAGES` | `maxPages` | Sí | Entero 1–100. Tope de páginas por actualización para evitar bucles. |
| `EXPO_PUBLIC_APKLIS_SUBTITLE_TEMPLATE` | `subtitleTemplate` | No | Hasta 120 caracteres. Por defecto `Más apps de {developer}`. Admite `{developer}` y `{name}`. |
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
  placement: 'top' | 'bottom';
  cornerRadius: number;
  theme: {
    background: string; title: string; subtitle: string; border: string;
  };
  timing: {
    initialDelayMs: number; intervalMs: number; visibleMs: number;
    cooldownMs: number; requestTimeoutMs: number;
    catalogRefreshIntervalMs: number;
    maxPerSession: number; maxPerDay: number;
  };
  copy: { subtitleTemplate: string; closeLabel: string };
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
| `top` | Toast flotante sobre el contenido, respetando el área segura superior. | Automático tras `visibleMs`, botón × o al abrir la ficha. |
| `bottom` | Toast flotante sobre el contenido, respetando el área segura inferior. | Igual que `top`. |

En ambas posiciones el anuncio solo tiene botón de cerrar (×). Tocar cualquier otra parte de la tarjeta abre `appUrlTemplate` con el package de la app mostrada y cierra el anuncio. No hay botón “Ver en Apklis”, botón de compra ni flujo de pago. Al abrir la ficha, el siguiente anuncio espera `max(intervalMs, cooldownMs)`.

## Frecuencia de aparición de una app

Los valores por defecto de la demo son `initialDelayMs=3000`, `visibleMs=8000`, `intervalMs=45000`, `cooldownMs=60000`, `maxPerSession=3` y `maxPerDay=10`.

1. Al abrir la app o volver al primer plano, el primer anuncio aparece a los 3 s.
2. Cada anuncio permanece visible 8 s y se autocierra. El siguiente se programa 45 s después del autocierre (un ciclo de unos 53 s).
3. Si se cierra con la × o se toca para abrir Apklis, el siguiente espera `max(45 s, 60 s) = 60 s`.
4. Se muestran como máximo 3 anuncios por sesión (arranque del proceso) y 10 por día local. Con `0` se desactiva el límite correspondiente.
5. La rotación es secuencial y persistente: con N apps candidatas, cada app aparece una vez por vuelta en el orden del catálogo (por ejemplo, con 5 apps cada una aparece cada 5 anuncios, siempre que los límites lo permitan). Con una sola candidata se repite en cada turno.

El catálogo se actualiza aparte: al abrir la app o volver al primer plano se intenta una descarga silenciosa solo si no hay caché o si pasaron al menos `catalogRefreshIntervalMs` (24 h por defecto) desde la última descarga correcta. Si falla o no hay Internet, se conserva el último catálogo guardado y no se programa ningún reintento periódico mientras la app siga abierta; se volverá a intentar en la siguiente apertura/primer plano o con `refreshCatalog()`.

## Tema y color del toast

El color del toast se configura por completo desde la app anfitriona con `themeBackground`, `themeTitle`, `themeSubtitle` y `themeBorder`, más `cornerRadius`. La app puede tomar esos valores de sus propios tokens de diseño. No hay extracción automática del tema de la app anfitriona ni cambio de color por app anunciada: los colores son los mismos para todos los anuncios hasta que la app anfitriona cambie la configuración.
