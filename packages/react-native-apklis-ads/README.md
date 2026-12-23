# react-native-apklis-ads

Anuncios configurables para promocionar las aplicaciones de un desarrollador de Apklis dentro de una app Android hecha con React Native y Expo. Usa SQLite (`expo-sqlite`) para cachear el catálogo, recordar la rotación y limitar las impresiones por sesión y por día.

- Posiciones: `top` y `bottom`.
- El anuncio solo tiene botón de cerrar (×). Tocar la tarjeta abre la ficha de la app en Apklis; no hay botón de compra ni botón de acción adicional.
- El catálogo se actualiza en segundo plano al abrir la app o volver al primer plano solo si no hay caché o si pasaron 24 h desde la última actualización correcta (configurable). Si falla o no hay Internet, se conserva el último catálogo guardado.
- Colores del toast configurables por la app anfitriona (`background`, `title`, `subtitle`, `border` y `cornerRadius`).
- Sin backend propio y sin código nativo: funciona en Expo Go.
- La app anfitriona mapea sus variables `.env` a `createConfigFromEnv`; la librería no lee `.env`.

## Instalación

```bash
npm install react-native-apklis-ads
npx expo install expo-sqlite react-native-safe-area-context
```

Dependencias peer: `react >= 18`, `react-native >= 0.72`, `expo-sqlite >= 15`, `react-native-safe-area-context >= 4`.

Mientras no esté publicado en npm, se puede instalar el tarball generado con `npm run pack:lib` desde el repositorio público `https://github.com/RasorDev/AnunciosApklis`.

## Uso

```tsx
import {
  ApklisAdsProvider,
  createConfigFromEnv,
  type ApklisAdsConfig,
} from 'react-native-apklis-ads';

const config: ApklisAdsConfig | null = createConfigFromEnv({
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
});

export default function App() {
  return (
    <ApklisAdsProvider config={config}>
      <TuApp />
    </ApklisAdsProvider>
  );
}
```

Envuelve la llamada a `createConfigFromEnv` en `try/catch` para capturar `ApklisAdsConfigError` y pasar `null` ante una configuración inválida.

## Hook

```ts
const {
  status,         // 'disabled' | 'loading' | 'ready' | 'error'
  appCount,
  currentAd,
  lastError,
  showNow,        // (options?: { ignoreLimits?: boolean }) => Promise<boolean>
  dismissAd,
  refreshCatalog, // () => Promise<boolean>
} = useApklisAds();
```

## Documentación completa

- Configuración: `docs/CONFIGURACION.md`
- Integración: `docs/INTEGRACION.md`
- Arquitectura: `docs/ARQUITECTURA.md`

## Notas

- Solo Android.
- El catálogo se obtiene de un recurso JSON interno de la web pública de Apklis; no es una API oficial con contrato estable. La URL se configura desde la app anfitriona.
- Usa una base SQLite dedicada (por ejemplo `apklis_ads.db`): la librería gestiona `PRAGMA user_version` y tablas con prefijo `apklis_`.
- No se hardcodean URLs, credenciales ni tokens. No se muestra compra ni se procesan pagos.
