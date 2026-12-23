# Anuncios Apklis

Librería para **React Native (Android)** que muestra anuncios de las aplicaciones publicadas por un desarrollador de Apklis dentro de una app anfitriona. Usa **SQLite** para cachear el catálogo, recordar la rotación y limitar las impresiones por sesión y por día.

**Repositorio:** <https://github.com/RasorDev/AnunciosApklis>

- Posiciones: `top` y `bottom` (toast superior o inferior).
- El anuncio solo tiene botón de cerrar (×). Tocar la tarjeta (fuera de la ×) abre la ficha de la app en Apklis.
- El catálogo se actualiza en segundo plano al abrir la app o volver al primer plano solo si no hay caché o si pasaron **24 h** desde la última actualización correcta (configurable). Si falla o no hay Internet, se conserva el último catálogo guardado.
- Colores del toast configurables por la app anfitriona (`background`, `title`, `subtitle`, `border` y `cornerRadius`).
- Sin backend propio, sin código nativo propio y sin botón ni flujo de compra: funciona en Expo Go.
- La app anfitriona mapea sus variables `.env` a `createConfigFromEnv`; la librería no lee `.env`.

> Estado: **disponible en GitHub e integrable desde el tarball generado con `npm pack`**. Todavía no está publicada en el registro de npm.

## Demo local en Expo Go (Android)

La demo no depende de un enlace público permanente. Para ejecutarla en tu Android:

```bash
npm install
cp apps/demo/.env.example apps/demo/.env
npm run demo:tunnel   # o npm run demo:start en la misma red Wi-Fi
```

- `npm run demo:start` levanta Metro en local; abre en Expo Go la URL `exp://...` que imprima Expo.
- `npm run demo:tunnel` crea un túnel temporal con ngrok y muestra una URL `exps://...` que cambia o deja de funcionar cuando se cierra el proceso.
- El subdominio del túnel no lleva guiones bajos porque Android no resuelve nombres como `..._...exp.direct`.

La demo usa el desarrollador `peterr` (catálogo de ejemplo con Mis360, MoviCash, CardManager Pro, CuantoTengo2 y ¿Cuanto tengo?), muestra un anuncio a los 3 segundos y permite cambiar entre `top` y `bottom`, cerrar, forzar sin límites, refrescar el catálogo manualmente y ver diagnósticos.

## Comportamiento del anuncio (toast)

No es una notificación push del sistema: es un **toast dentro de la app anfitriona**, dibujado por encima del contenido sin desmontar tu pantalla, en la posición `top` o `bottom` respetando el área segura.

- Muestra el **icono** de la app anunciada (o su inicial si falta, falla o su host no está permitido), el **nombre** con `themeTitle` y el **subtítulo** con `themeSubtitle` y la plantilla configurable (por defecto `Más apps de {developer}`).
- **Tocar la tarjeta** (fuera de la ×) cierra el toast y abre `appUrlTemplate` con el package de la app, por ejemplo `https://www.apklis.cu/application/cu.mis360.app`.
- **Tocar la ×** solo cierra el toast; no abre Apklis. No hay ningún otro botón.
- Se autocierra a los `visibleMs` (8 s por defecto). Después se programa el siguiente según `intervalMs`/`cooldownMs` y los límites configurados.

## Ejemplo de implementación en una app anfitriona

Requisitos de la app anfitriona: React Native Android con Expo (la demo usa Expo SDK 58, React 19.3 y React Native 0.88) y los peers `react >= 18`, `react-native >= 0.72`, `expo-sqlite >= 15` y `react-native-safe-area-context >= 4`.

### 1. Instalar la librería desde GitHub

Mientras no esté en npm, clona el repositorio, genera el tarball e instálalo en tu app:

```bash
# 1) Clonar y empaquetar la librería
git clone https://github.com/RasorDev/AnunciosApklis.git
cd AnunciosApklis
npm install
npm run pack:lib
# Genera artifacts/react-native-apklis-ads-1.0.0.tgz

# 2) Instalar en tu app anfitriona (usa la ruta real al tarball)
cd /ruta/a/tu-app
npm install /ruta/a/AnunciosApklis/artifacts/react-native-apklis-ads-1.0.0.tgz
npx expo install expo-sqlite react-native-safe-area-context
```

En Expo Go el módulo `expo-sqlite` ya viene incluido. Para un build nativo propio, `npx expo install expo-sqlite` añade su plugin a `app.json`.

### 2. Crear tu `.env` (no subir a Git)

Copia esta plantilla a `.env` en la raíz de tu app y ajusta los valores. `.env` está ignorado por Git; versiona solo `.env.example` sin secretos.

```dotenv
EXPO_PUBLIC_APKLIS_ADS_ENABLED="true"
EXPO_PUBLIC_APKLIS_DEVELOPER="peterr"

# Recurso JSON interno que usa la web pública de Apklis.
EXPO_PUBLIC_APKLIS_CATALOG_URL_TEMPLATE="https://api.apklis.cu/v2/application/?owner_username={username}&limit={limit}&offset={offset}"
EXPO_PUBLIC_APKLIS_APP_URL_TEMPLATE="https://www.apklis.cu/application/{package}"

EXPO_PUBLIC_APKLIS_DATABASE_NAME="mi_app_apklis_ads.db"
# package name real de tu app; se excluye siempre de los anuncios.
EXPO_PUBLIC_APKLIS_CURRENT_APP_PACKAGE="com.tuempresa.tuapp"

# Posición: top | bottom
EXPO_PUBLIC_APKLIS_PLACEMENT="bottom"

# Filtros opcionales separados por coma; vacío = todas las apps del desarrollador.
EXPO_PUBLIC_APKLIS_ALLOW_PACKAGES=""
EXPO_PUBLIC_APKLIS_EXCLUDE_PACKAGES=""
EXPO_PUBLIC_APKLIS_ALLOWED_ICON_HOSTS="archive.apklis.cu,apklis.cu"

# Tema del toast (colores hexadecimales)
EXPO_PUBLIC_APKLIS_THEME_BACKGROUND="#FFFFFF"
EXPO_PUBLIC_APKLIS_THEME_TITLE="#0F172A"
EXPO_PUBLIC_APKLIS_THEME_SUBTITLE="#475569"
EXPO_PUBLIC_APKLIS_THEME_BORDER="#E2E8F0"
EXPO_PUBLIC_APKLIS_CORNER_RADIUS="18"

# Tiempos en milisegundos y límites
EXPO_PUBLIC_APKLIS_INITIAL_DELAY_MS="3000"
EXPO_PUBLIC_APKLIS_INTERVAL_MS="45000"
EXPO_PUBLIC_APKLIS_VISIBLE_MS="8000"
EXPO_PUBLIC_APKLIS_COOLDOWN_MS="60000"
EXPO_PUBLIC_APKLIS_REQUEST_TIMEOUT_MS="10000"
# Actualización silenciosa al abrir o volver al frente; por defecto 24 h.
EXPO_PUBLIC_APKLIS_CATALOG_REFRESH_INTERVAL_MS="86400000"
EXPO_PUBLIC_APKLIS_MAX_PER_SESSION="3"
EXPO_PUBLIC_APKLIS_MAX_PER_DAY="10"
EXPO_PUBLIC_APKLIS_MAX_PAGES="10"

# Textos opcionales
EXPO_PUBLIC_APKLIS_SUBTITLE_TEMPLATE="Más apps de {developer}"
EXPO_PUBLIC_APKLIS_CLOSE_LABEL="Cerrar anuncio"
```

Los valores con `#`, espacios o llaves deben ir entre comillas dobles en `.env`, como en el ejemplo. Expo carga las variables `EXPO_PUBLIC_*` al iniciar el bundler: tras cambiar `.env`, reinicia con `npx expo start --clear`.

### 3. Mapear las variables a la configuración

La librería **no lee `.env` ni `process.env`**. Crea `src/apklisAdsEnv.ts` en tu app con referencias literales (Expo solo inlinea `process.env.EXPO_PUBLIC_*` escritas literalmente):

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
  themeBorder: process.env.EXPO_PUBLIC_APKLIS_THEME_BORDER,
  cornerRadius: process.env.EXPO_PUBLIC_APKLIS_CORNER_RADIUS,
  initialDelayMs: process.env.EXPO_PUBLIC_APKLIS_INITIAL_DELAY_MS,
  intervalMs: process.env.EXPO_PUBLIC_APKLIS_INTERVAL_MS,
  visibleMs: process.env.EXPO_PUBLIC_APKLIS_VISIBLE_MS,
  cooldownMs: process.env.EXPO_PUBLIC_APKLIS_COOLDOWN_MS,
  requestTimeoutMs: process.env.EXPO_PUBLIC_APKLIS_REQUEST_TIMEOUT_MS,
  catalogRefreshIntervalMs:
    process.env.EXPO_PUBLIC_APKLIS_CATALOG_REFRESH_INTERVAL_MS,
  maxPerSession: process.env.EXPO_PUBLIC_APKLIS_MAX_PER_SESSION,
  maxPerDay: process.env.EXPO_PUBLIC_APKLIS_MAX_PER_DAY,
  maxPages: process.env.EXPO_PUBLIC_APKLIS_MAX_PAGES,
  subtitleTemplate: process.env.EXPO_PUBLIC_APKLIS_SUBTITLE_TEMPLATE,
  closeLabel: process.env.EXPO_PUBLIC_APKLIS_CLOSE_LABEL,
};
```

### 4. Envolver tu app con el provider

Ejemplo completo de `App.tsx` con un botón de prueba que usa el hook:

```tsx
import { Pressable, Text, View } from 'react-native';
import {
  ApklisAdsConfigError,
  ApklisAdsProvider,
  createConfigFromEnv,
  useApklisAds,
  type ApklisAdsConfig,
} from 'react-native-apklis-ads';

import { apklisAdsEnv } from './src/apklisAdsEnv';

function cargarConfig(): ApklisAdsConfig | null {
  try {
    return createConfigFromEnv(apklisAdsEnv);
  } catch (error) {
    if (error instanceof ApklisAdsConfigError) {
      console.warn(error.message);
    }
    return null; // fallar cerrado: sin configuración válida no hay anuncios
  }
}

const APKLIS_ADS_CONFIG = cargarConfig();

function Inicio() {
  const { status, appCount, currentAd, showNow } = useApklisAds();

  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 12 }}>
      <Text>Mi app anfitriona</Text>
      <Text>Estado de anuncios: {status}</Text>
      <Text>Apps en catálogo: {appCount}</Text>
      <Text>{currentAd ? `Mostrando: ${currentAd.name}` : 'Sin anuncio visible'}</Text>
      <Pressable onPress={() => void showNow()}>
        <Text>Mostrar anuncio ahora</Text>
      </Pressable>
    </View>
  );
}

export default function App() {
  return (
    <ApklisAdsProvider config={APKLIS_ADS_CONFIG}>
      <Inicio />
    </ApklisAdsProvider>
  );
}
```

El provider ocupa toda la pantalla y dibuja el toast por encima de `children`. No hace falta envolver nada más: si ya tienes un `SafeAreaProvider`, lo reutiliza; si no, crea uno propio para respetar las áreas seguras. Si `enabled=false` o `config` es `null`, no se muestra ningún anuncio ni se abre la base de datos.

### 5. Personalizar el tema y los filtros

Puedes pasar tus propios colores de diseño al construir la configuración:

```ts
const config = createConfigFromEnv({
  ...apklisAdsEnv,
  themeBackground: '#101828',
  themeTitle: '#F9FAFB',
  themeSubtitle: '#CBD5E1',
  themeBorder: '#344054',
  cornerRadius: '14',
  placement: 'top',
  allowPackages: 'cu.mis360.app,cu.movicash.app',
  excludePackages: 'cu.mis360.app',
});
```

Con ese ejemplo el catálogo solo puede anunciar `cu.movicash.app` (la lista permitida se aplica y después se quitan las exclusiones y la app anfitriona). Los colores son los mismos para todos los anuncios; la librería no lee automáticamente el tema de la app anfitriona.

## Campos editables

Todos los campos se configuran desde la app anfitriona con las variables `EXPO_PUBLIC_APKLIS_*` de arriba y su equivalente en `ApklisAdsEnvSource` / `ApklisAdsConfig`.

| Variable `.env` | Campo en `ApklisAdsEnvSource` | Obligatorio | Valor por defecto / regla | Qué controla |
| --- | --- | --- | --- | --- |
| `EXPO_PUBLIC_APKLIS_ADS_ENABLED` | `enabled` | Sí | `true` o `false` | Activa los anuncios; con `false` la configuración devuelve `null`. |
| `EXPO_PUBLIC_APKLIS_DEVELOPER` | `developer` | Sí | `owner_username` de Apklis | Desarrollador cuyas apps se promocionan. |
| `EXPO_PUBLIC_APKLIS_CATALOG_URL_TEMPLATE` | `catalogUrlTemplate` | Sí | URL HTTPS con `{username}`, `{limit}`, `{offset}` | Recurso JSON del catálogo. |
| `EXPO_PUBLIC_APKLIS_APP_URL_TEMPLATE` | `appUrlTemplate` | Sí | URL HTTPS con `{package}` | Ficha que se abre al tocar el anuncio. |
| `EXPO_PUBLIC_APKLIS_DATABASE_NAME` | `databaseName` | Sí | Archivo dedicado, sin rutas ni `..` | Base SQLite de caché, rotación y contador diario. |
| `EXPO_PUBLIC_APKLIS_CURRENT_APP_PACKAGE` | `currentAppPackage` | No | Sin valor | Package de tu app; se excluye siempre. |
| `EXPO_PUBLIC_APKLIS_ALLOW_PACKAGES` | `allowPackages` | No | Vacío = todas | Lista permitida separada por comas. |
| `EXPO_PUBLIC_APKLIS_EXCLUDE_PACKAGES` | `excludePackages` | No | Vacío = ninguna | Lista excluida separada por comas. |
| `EXPO_PUBLIC_APKLIS_ALLOWED_ICON_HOSTS` | `allowedIconHosts` | No | Vacío = cualquier HTTPS | Hosts permitidos para los iconos. |
| `EXPO_PUBLIC_APKLIS_PLACEMENT` | `placement` | Sí | `top` o `bottom` | Posición del toast. |
| `EXPO_PUBLIC_APKLIS_THEME_BACKGROUND` | `themeBackground` | Sí | Color hexadecimal | Fondo del toast y del botón ×. |
| `EXPO_PUBLIC_APKLIS_THEME_TITLE` | `themeTitle` | Sí | Color hexadecimal | Nombre de la app, ×, sombra e inicial de reserva. |
| `EXPO_PUBLIC_APKLIS_THEME_SUBTITLE` | `themeSubtitle` | Sí | Color hexadecimal | Subtítulo del toast. |
| `EXPO_PUBLIC_APKLIS_THEME_BORDER` | `themeBorder` | Sí | Color hexadecimal | Borde del toast, botón × y fondo del icono de reserva. |
| `EXPO_PUBLIC_APKLIS_CORNER_RADIUS` | `cornerRadius` | Sí | Entero 0–64 | Redondeo de la tarjeta. |
| `EXPO_PUBLIC_APKLIS_INITIAL_DELAY_MS` | `initialDelayMs` | Sí | Entero 0–86 400 000 | Espera antes del primer anuncio al abrir o volver al frente. |
| `EXPO_PUBLIC_APKLIS_INTERVAL_MS` | `intervalMs` | Sí | Entero 1 000–86 400 000 | Espera tras el autocierre. |
| `EXPO_PUBLIC_APKLIS_VISIBLE_MS` | `visibleMs` | Sí | Entero 1 000–600 000 | Tiempo visible antes de autocerrarse. |
| `EXPO_PUBLIC_APKLIS_COOLDOWN_MS` | `cooldownMs` | Sí | Entero 0–86 400 000 | Espera extra tras cerrar con × o abrir Apklis. |
| `EXPO_PUBLIC_APKLIS_REQUEST_TIMEOUT_MS` | `requestTimeoutMs` | Sí | Entero 1 000–60 000 | Tiempo máximo por página del catálogo. |
| `EXPO_PUBLIC_APKLIS_CATALOG_REFRESH_INTERVAL_MS` | `catalogRefreshIntervalMs` | No | `86400000` (24 h); 60 000–2 592 000 000 | Antigüedad mínima para reintentar la actualización automática. |
| `EXPO_PUBLIC_APKLIS_MAX_PER_SESSION` | `maxPerSession` | Sí | Entero 0–1 000; `0` = sin límite | Anuncios máximos por sesión (memoria). |
| `EXPO_PUBLIC_APKLIS_MAX_PER_DAY` | `maxPerDay` | Sí | Entero 0–1 000; `0` = sin límite | Anuncios máximos por día local (SQLite). |
| `EXPO_PUBLIC_APKLIS_MAX_PAGES` | `maxPages` | Sí | Entero 1–100 | Tope de páginas por actualización. |
| `EXPO_PUBLIC_APKLIS_SUBTITLE_TEMPLATE` | `subtitleTemplate` | No | `Más apps de {developer}`; máx. 120 | Subtítulo; admite `{developer}` y `{name}`. |
| `EXPO_PUBLIC_APKLIS_CLOSE_LABEL` | `closeLabel` | No | `Cerrar anuncio`; máx. 40 | Etiqueta accesible del botón ×. |

No se usan `placement=modal`, `themeAccent`, `themeAccentText`, `themeBackdrop`, `actionLabel`, `cacheTtlMs` ni `cacheMaxStaleMs`. La validación completa y los rangos detallados están en [docs/CONFIGURACION.md](docs/CONFIGURACION.md).

## Frecuencia de aparición y actualización del catálogo

Con los valores por defecto de la demo (`initialDelayMs=3000`, `visibleMs=8000`, `intervalMs=45000`, `cooldownMs=60000`, `maxPerSession=3`, `maxPerDay=10`):

- Primer anuncio: a los **3 s** de abrir la app o volver al primer plano.
- Cada anuncio queda visible **8 s** y se autocierra; el siguiente aparece **45 s después** del autocierre (aproximadamente uno cada **53 s**).
- Tras cerrar con la **×** o tocar para abrir Apklis: el siguiente espera `max(45 s, 60 s) = 60 s`.
- Límite de **3 anuncios por sesión** y **10 por día local**; al agotarse no se muestran más hasta la siguiente sesión/día (o hasta `showNow({ ignoreLimits: true })`).
- La rotación es secuencial y persistente: con N apps candidatas, cada app aparece una vez por vuelta (con 5 apps, cada una cada 5 anuncios, siempre que los límites lo permitan). Con una sola candidata se repite en cada turno. Con el límite de 3 por sesión solo se ven las 3 primeras de la vuelta; la siguiente sesión continúa donde quedó.

El catálogo se comprueba al abrir la app o pasar a primer plano, no en bucle mientras está abierta:

- Si no hay caché o pasaron al menos `catalogRefreshIntervalMs` (24 h por defecto) desde la última descarga correcta, se intenta actualizar en segundo plano. Si hay Internet y la descarga es válida, se reemplaza el catálogo completo en SQLite y se usa en los siguientes anuncios.
- Si no hay Internet, vence `requestTimeoutMs`, falla la red o la respuesta es inválida, **se conserva el último catálogo guardado** y los anuncios siguen funcionando. Se emite un diagnóstico y se reintenta en la siguiente apertura/primer plano o al pulsar **Actualizar catálogo** (`refreshCatalog()`).
- Si es una instalación nueva sin caché y falla la primera descarga, no se muestran anuncios y el estado queda en `error` hasta que se recupere la conexión y se reintente.
- `refreshCatalog()` siempre intenta una descarga completa, aunque no hayan pasado 24 h.

## API pública

| Export | Descripción |
| --- | --- |
| `ApklisAdsProvider` | Provider React que carga, cachea, rota y muestra los anuncios. |
| `useApklisAds()` | Hook con `status`, `appCount`, `currentAd`, `lastError`, `showNow()`, `dismissAd()` y `refreshCatalog()`. |
| `createConfigFromEnv(raw)` | Valida y convierte variables ya leídas por la app anfitriona en `ApklisAdsConfig`. Devuelve `null` si `enabled=false` y lanza `ApklisAdsConfigError` si algo es inválido. |
| `ApklisAdsConfigError` | Error con la lista de problemas de configuración. |
| `filterPromotedApps`, `selectNextApp` | Utilidades puras de filtrado y rotación. |
| `canShowAd`, `computeNextDelayMs`, `getLocalDayKey`, `shouldRefreshCatalog` | Utilidades puras de límites, tiempos y política de actualización. |
| Tipos | `ApklisAdsConfig`, `ApklisAdsPlacement`, `PromotedApp`, `ApklisAdsEnvSource`, etc. |

## Estructura del repositorio

```text
AnunciosApklis/
├── apps/demo/                         App Expo de demostración (Expo Go)
├── packages/react-native-apklis-ads/  Librería publicable con npm pack
├── docs/                              Integración, configuración y arquitectura
├── package.json                       Workspaces npm y scripts raíz
├── .gitignore                         Ignora .env, secretos, node_modules, builds y artefactos
└── README.md
```

## Comandos de desarrollo

```bash
npm install               # instala workspaces
npm test                  # 42 pruebas unitarias de la librería
npm run typecheck         # compila la librería y revisa tipos de librería y demo
npm run build:lib         # compila la librería a packages/react-native-apklis-ads/dist
npm run pack:lib          # genera artifacts/react-native-apklis-ads-1.0.0.tgz
npm run demo:start        # Metro local para Android
npm run demo:tunnel       # Metro con túnel temporal para Expo Go
```

## Construcción

Requisitos: Node.js 20+ y npm. La demo se prueba en Expo Go; para un build nativo de Android hace falta Android Studio/SDK y JDK (o una cuenta de Expo para EAS Build).

### Librería

```bash
npm run build:lib    # TypeScript -> packages/react-native-apklis-ads/dist (JS + .d.ts)
npm run pack:lib     # genera artifacts/react-native-apklis-ads-1.0.0.tgz
npm test
npm run typecheck
```

### Demo y verificación de Android

```bash
# Comprobar proyecto Expo (dentro de apps/demo)
cd apps/demo
npx expo-doctor

# Exportar el bundle Android sin compilar APK
npx expo export --platform android

# Build nativo local (requiere Android SDK/JDK)
npx expo prebuild --platform android
npx expo run:android
```

No hay APK ni AAB publicado en el repositorio. Para distribuir la demo con EAS Build hay que configurar `eas.json` y una cuenta de Expo.

## Licencias

- **Código del proyecto:** el paquete `react-native-apklis-ads` está declarado como `UNLICENSED` en `packages/react-native-apklis-ads/package.json`; no se ha definido una licencia de código abierto para la librería.
- **Demo:** conserva el archivo `apps/demo/LICENSE` de la plantilla de Expo (MIT, Copyright 2015-present 650 Industries, Inc.).
- **Dependencias principales utilizadas:**

| Dependencia | Uso | Licencia |
| --- | --- | --- |
| `expo`, `expo-constants`, `expo-sqlite`, `expo-status-bar` | App demo / SQLite | MIT |
| `react`, `react-native` | Base de la app y de la librería (peer) | MIT |
| `react-native-safe-area-context` | Áreas seguras (peer) | MIT |
| `@expo/ngrok` | Túnel de desarrollo de la demo | BSD-2-Clause |
| `typescript` | Compilación y tipos | Apache-2.0 |
| `tsx` | Pruebas de la librería | MIT |
| `@types/node`, `@types/react` | Tipos de desarrollo | MIT |

Las dependencias transitivas mantienen sus propias licencias; se pueden consultar en sus paquetes dentro de `node_modules`.

## Documentación

- [docs/CONFIGURACION.md](docs/CONFIGURACION.md): todas las variables `.env`, su equivalente en `ApklisAdsConfig`, frecuencia de aparición y tema.
- [docs/INTEGRACION.md](docs/INTEGRACION.md): instalación en la app anfitriona, empaquetado, comportamiento y diagnóstico.
- [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md): flujo de datos, SQLite, caché, rotación, pruebas y limitaciones.

## Notas y alcance

- Solo Android; la librería no incluye código nativo propio y la demo está pensada para Expo Go.
- No se implementa compra ni licenciamiento: solo se muestra la app promocionada y se abre su ficha pública.
- La URL del catálogo es un recurso interno de la web de Apklis, aislado en `src/catalog/fetchDeveloperCatalog.ts`; si Apklis cambia su respuesta, solo hay que adaptar ese archivo.
- No se guardan tokens, credenciales ni datos personales; solo catálogo, última app mostrada y contador diario de impresiones.
- `apps/demo/.env` está ignorado por Git; usa `apps/demo/.env.example` como plantilla.
- No se suben `.env` reales, secretos, `node_modules`, `.expo`, `dist`, `artifacts` ni logs: están cubiertos por `.gitignore`.
