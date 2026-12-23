# Integración en una app anfitriona

La librería está pensada para apps **Android** hechas con React Native y Expo (desarrollo en Expo Go; para un build nativo hay que incluir el módulo `expo-sqlite`, que la librería necesita como peer dependency). No añade código nativo propio.

## 1. Instalar dependencias

Cuando el paquete esté publicado en un registro npm:

```bash
npm install react-native-apklis-ads
npx expo install expo-sqlite react-native-safe-area-context
```

Mientras tanto se puede integrar desde el tarball generado en este repositorio:

```bash
# En la raíz de AnunciosApklis
npm install
npm run pack:lib
# Genera artifacts/react-native-apklis-ads-1.0.0.tgz

# En la app anfitriona
npm install /ruta/a/AnunciosApklis/artifacts/react-native-apklis-ads-1.0.0.tgz
npx expo install expo-sqlite react-native-safe-area-context
```

Dependencias peer de la librería:

- `react >= 18`
- `react-native >= 0.72`
- `expo-sqlite >= 15`
- `react-native-safe-area-context >= 4`

La demo usa Expo SDK 58, React 19.3, React Native 0.88, `expo-sqlite` 58 y `react-native-safe-area-context` 5.11.

### Config plugin de `expo-sqlite`

En Expo Go el módulo ya viene incluido. Para builds nativos (EAS o `expo run:android`) añade el plugin en `app.json`; `npx expo install expo-sqlite` suele hacerlo automáticamente:

```json
{
  "expo": {
    "plugins": ["expo-sqlite"]
  }
}
```

## 2. Variables de entorno de la app anfitriona

Copia la plantilla de `apps/demo/.env.example` a tu `.env` y ajusta los valores con tu desarrollador, tus URLs y tu tema. **No subas `.env` a Git**; sí puedes versionar `.env.example` sin secretos.

La librería no lee `.env`: la app anfitriona debe mapear explícitamente cada variable a `ApklisAdsEnvSource`. En Expo, solo las referencias literales `process.env.EXPO_PUBLIC_*` se inlinean en el bundle; no uses índices dinámicos como `process.env[nombre]`.

Ejemplo completo de mapeo en `src/env.ts` de la app anfitriona:

```ts
import type { ApklisAdsEnvSource } from 'react-native-apklis-ads';

export const apklisAdsEnv: ApklisAdsEnvSource = {
  enabled: process.env.EXPO_PUBLIC_APKLIS_ADS_ENABLED,
  developer: process.env.EXPO_PUBLIC_APKLIS_DEVELOPER,
  catalogUrlTemplate: process.env.EXPO_PUBLIC_APKLIS_CATALOG_URL_TEMPLATE,
  appUrlTemplate: process.env.EXPO_PUBLIC_APKLIS_APP_URL_TEMPLATE,
  databaseName: process.env.EXPO_PUBLIC_APKLIS_DATABASE_NAME,
  currentAppPackage: process.env.EXPO_PUBLIC_APKLIS_CURRENT_APP_PACKAGE,
  placement: process.env.EXPO_PUBLIC_APKLIS_PLACEMENT,
  allowPackages: process.env.EXPO_PUBLIC_APKLIS_ALLOW_PACKAGES,
  excludePackages: process.env.EXPO_PUBLIC_APKLIS_EXCLUDE_PACKAGES,
  allowedIconHosts: process.env.EXPO_PUBLIC_APKLIS_ALLOWED_ICON_HOSTS,
  themeBackground: process.env.EXPO_PUBLIC_APKLIS_THEME_BACKGROUND,
  themeTitle: process.env.EXPO_PUBLIC_APKLIS_THEME_TITLE,
  themeSubtitle: process.env.EXPO_PUBLIC_APKLIS_THEME_SUBTITLE,
  themeAccent: process.env.EXPO_PUBLIC_APKLIS_THEME_ACCENT,
  themeAccentText: process.env.EXPO_PUBLIC_APKLIS_THEME_ACCENT_TEXT,
  themeBorder: process.env.EXPO_PUBLIC_APKLIS_THEME_BORDER,
  themeBackdrop: process.env.EXPO_PUBLIC_APKLIS_THEME_BACKDROP,
  cornerRadius: process.env.EXPO_PUBLIC_APKLIS_CORNER_RADIUS,
  initialDelayMs: process.env.EXPO_PUBLIC_APKLIS_INITIAL_DELAY_MS,
  intervalMs: process.env.EXPO_PUBLIC_APKLIS_INTERVAL_MS,
  visibleMs: process.env.EXPO_PUBLIC_APKLIS_VISIBLE_MS,
  cooldownMs: process.env.EXPO_PUBLIC_APKLIS_COOLDOWN_MS,
  requestTimeoutMs: process.env.EXPO_PUBLIC_APKLIS_REQUEST_TIMEOUT_MS,
  cacheTtlMs: process.env.EXPO_PUBLIC_APKLIS_CACHE_TTL_MS,
  cacheMaxStaleMs: process.env.EXPO_PUBLIC_APKLIS_CACHE_MAX_STALE_MS,
  maxPerSession: process.env.EXPO_PUBLIC_APKLIS_MAX_PER_SESSION,
  maxPerDay: process.env.EXPO_PUBLIC_APKLIS_MAX_PER_DAY,
  maxPages: process.env.EXPO_PUBLIC_APKLIS_MAX_PAGES,
  subtitleTemplate: process.env.EXPO_PUBLIC_APKLIS_SUBTITLE_TEMPLATE,
  actionLabel: process.env.EXPO_PUBLIC_APKLIS_ACTION_LABEL,
  closeLabel: process.env.EXPO_PUBLIC_APKLIS_CLOSE_LABEL,
};
```

Todas las variables y sus reglas están en [CONFIGURACION.md](CONFIGURACION.md).

## 3. Construir la configuración

```ts
import {
  ApklisAdsConfigError,
  createConfigFromEnv,
  type ApklisAdsConfig,
} from 'react-native-apklis-ads';
import { apklisAdsEnv } from './src/env';

export function loadApklisAdsConfig(): ApklisAdsConfig | null {
  try {
    return createConfigFromEnv(apklisAdsEnv);
  } catch (error) {
    if (error instanceof ApklisAdsConfigError) {
      console.warn(error.message);
    }
    return null; // fallar cerrado: sin configuración válida no hay anuncios
  }
}
```

Calcula esta configuración una sola vez (por ejemplo, en un módulo o con `useState`/`useMemo`). Si `enabled=false`, devuelve `null` y el provider queda en estado `disabled`.

## 4. Montar el provider

```tsx
import { ApklisAdsProvider, useApklisAds } from 'react-native-apklis-ads';
import type { ApklisAdsDiagnostic } from 'react-native-apklis-ads';

const config = loadApklisAdsConfig();

export default function App() {
  const handleDiagnostic = (diagnostic: ApklisAdsDiagnostic) => {
    if (__DEV__) {
      console.warn(`[ApklisAds:${diagnostic.code}] ${diagnostic.message}`);
    }
  };

  return (
    <ApklisAdsProvider config={config} onDiagnostic={handleDiagnostic}>
      <TuApp />
    </ApklisAdsProvider>
  );
}
```

- El provider ocupa toda la pantalla (`flex: 1`) y dibuja el anuncio por encima de `children`.
- Si ya tienes un `SafeAreaProvider` en tu app, lo reutiliza; si no, crea uno propio para respetar las áreas seguras. No es obligatorio envolver nada más.
- El anuncio se muestra aunque la app no llame a `useApklisAds()`.
- `currentAppPackage` debe ser el package name real de la app anfitriona. En Expo Go el proceso pertenece a `host.exp.exponent`, por eso la demo lo configura explícitamente con `com.anunciosapklis.demo` en `.env`; en un build propio puedes leerlo de `expo-application` (`Application.applicationId`) o de `expo-constants`.

## 5. Comportamiento de los anuncios

1. Al montar, el provider abre la base SQLite dedicada y lee la caché, la última app mostrada y el contador diario.
2. Si la caché pertenece al mismo desarrollador y no supera `cacheMaxStaleMs`, la usa de inmediato. Si ha superado `cacheTtlMs`, lanza una actualización en segundo plano sin borrar lo que ya funciona.
3. Si no hay caché utilizable, descarga el catálogo paginado. Solo reemplaza la caché cuando ha descargado **todas** las páginas y la respuesta es válida. Un fallo de red, un timeout, un estado HTTP incorrecto o una respuesta truncada conservan la caché anterior y generan un diagnóstico.
4. Filtra: por defecto entran todas las apps del desarrollador; si `allowPackages` no está vacía, solo esas; luego se quitan `excludePackages` y siempre `currentAppPackage`. Si no queda ninguna candidata, no se programa ningún anuncio.
5. Programa el primer anuncio tras `initialDelayMs` cuando el estado de la app es `active`. Si la app pasa a segundo plano, oculta el anuncio y pausa los temporizadores; al volver al frente espera de nuevo `initialDelayMs` (y refresca si la caché está vencida).
6. Cada anuncio consume una impresión de sesión (en memoria) y una del día local (SQLite) **cuando se muestra**, no cuando se descarga el catálogo. `maxPerSession=0` o `maxPerDay=0` desactivan ese límite.
7. La app mostrada es la siguiente candidata en el orden del catálogo después de la última mostrada, cuyo package se guarda en SQLite. Si la última ya no está en la lista, empieza por la primera. Con una sola candidata se repite.
8. En `top` y `bottom`, el snackbar se autocierra tras `visibleMs`; entonces el siguiente se programa tras `intervalMs`. Si el usuario lo cierra con la ×, el siguiente espera `max(intervalMs, cooldownMs)`. En `modal` no hay autocierre: se cierra con ×, tocando el fondo, con el botón atrás de Android o al abrir la ficha.
9. Tocar la tarjeta o **Ver en Apklis** cierra el anuncio y abre la URL de la ficha con `Linking.openURL`. Si Android no puede abrirla se emite el diagnóstico `link`; no se abre ninguna pantalla de compra ni se procesa ningún pago.
10. El TTL de la caché se comprueba mientras la app está en primer plano. Si una actualización falla y había caché, se reintenta a los 5 minutos como máximo (o antes si el TTL es menor). Al reanudar la app también se comprueba.

## 6. Hook `useApklisAds`

Úsalo solo dentro del provider si quieres reaccionar al estado en tu interfaz:

```ts
const {
  status,          // 'disabled' | 'loading' | 'ready' | 'error'
  appCount,        // apps descargadas en el catálogo (antes de filtros)
  currentAd,       // { packageName, name, iconUrl? } | null
  lastError,       // { code, message } | null
  showNow,         // (options?: { ignoreLimits?: boolean }) => Promise<boolean>
  dismissAd,       // cierra el anuncio visible
  refreshCatalog,  // () => Promise<boolean>
} = useApklisAds();
```

- `showNow()` muestra un anuncio si la app está activa, no hay otro visible, hay caché válida y no se han agotado los límites. No espera al siguiente turno programado. Devuelve `true` si lo mostró.
- `showNow({ ignoreLimits: true })` ignora `maxPerSession` y `maxPerDay`; está pensado para pruebas o acciones explícitas del usuario. Las impresiones se siguen contando.
- `refreshCatalog()` fuerza la descarga completa y devuelve `true` si actualizó la caché.

## 7. Diagnósticos

`onDiagnostic` y `lastError` usan códigos estables:

| Código | Significado |
| --- | --- |
| `config` | Configuración inválida (no lo emite el provider, lo lanza `createConfigFromEnv`). |
| `storage` | No se pudo abrir la base SQLite o leer/guardar contadores locales. |
| `catalog` | Error inesperado al actualizar el catálogo. |
| `network` | Fallo de conexión con el catálogo. |
| `timeout` | Se agotó `requestTimeoutMs`. |
| `http` | El catálogo respondió un estado distinto de 2xx (el mensaje incluye el estado). |
| `invalid-response` | Sobre inesperado, JSON inválido, catálogo truncado o supera `maxPages`. |
| `link` | No se pudo abrir la ficha con `Linking.openURL`. |
| `unknown` | Reservado. |

Los diagnósticos no contienen tokens ni credenciales y no se envían a ningún servidor; la demo los muestra en pantalla.

## 8. Base de datos y ciclo de vida

- Usa una base SQLite **dedicada** para la librería. `databaseName` debe ser distinta de la base principal de la app anfitriona: la librería aplica migraciones con `PRAGMA user_version` y crea tablas con prefijo `apklis_`.
- Tablas: `apklis_ads_meta`, `apklis_ads_apps` y `apklis_ads_daily_impressions`.
- Al desmontar el provider se cancelan los temporizadores, se cierra el anuncio visible y se pausa el trabajo. La conexión SQLite compartida por nombre de base se mantiene en memoria para reutilizarse.
- Si cambias `developer`, `databaseName` o `catalogUrlTemplate` en tiempo de ejecución, el provider reinicia su estado; no se muestra caché de otro desarrollador.

## 9. Verificación antes de integrar

```bash
npm test
npm run typecheck
npm run pack:lib
npx expo-doctor   # dentro de apps/demo
```

Prueba en un Android real con Expo Go:

1. Abre el enlace del túnel o `npm run demo:tunnel` (usa `exps://` para el túnel HTTPS y un subdominio sin guiones bajos).
2. Espera a que el estado sea **Listo** y aparezca el anuncio.
3. Cambia la posición entre arriba, abajo y modal.
4. Toca **Ver en Apklis** y comprueba que se abre la ficha en el navegador o en la app de Apklis.
5. Cierra la app y vuelve a abrirla: debe recordar la última app mostrada y el contador diario.
6. Activa el modo avión y vuelve a abrirla: si existe caché vigente debe seguir mostrando anuncios; sin caché válida no debe mostrar ninguno y debe registrar el diagnóstico.

## 10. Limitaciones conocidas

- El catálogo procede de un recurso interno de la web pública de Apklis (`api.apklis.cu/v2/application/`), no de una API oficial documentada. Si cambian su forma o su política de acceso, la librería puede dejar de actualizar (la caché válida seguirá funcionando hasta `cacheMaxStaleMs`). El único punto a adaptar es `src/catalog/fetchDeveloperCatalog.ts`.
- Solo se muestran nombre, icono y enlace. No se muestran precios, valoraciones ni descarga; el JSON trae más campos pero no son necesarios para el objetivo.
- La apertura de la ficha usa la URL web pública `https://www.apklis.cu/application/{package}`. Si la app de Apklis o el navegador deciden abrirla, el comportamiento depende de Android; no se usa un esquema profundo no documentado.
- No hay compra, licencias ni verificación de propiedad: fuera de alcance.
- Los iconos se descargan con la caché de imágenes de React Native; si fallan o el host no está permitido, se muestra la inicial del nombre sobre el color de borde.
- La rotación es secuencial y persistente; no es aleatoria.
- No hay soporte para iOS, web ni escritorio.
