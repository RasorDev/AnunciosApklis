# Anuncios Apklis

Librería para **React Native (Android)** que muestra anuncios de las aplicaciones publicadas por un desarrollador de Apklis dentro de una app anfitriona. Usa **SQLite** para cachear el catálogo y recordar la rotación y los límites diarios, y ofrece dos posiciones configurables: `top` y `bottom`.

- Sin backend propio: consume el recurso JSON que utiliza la web pública de Apklis (no es una API oficial con contrato de estabilidad).
- Sin botón de compra ni botón de acción: el anuncio solo tiene botón de cerrar; tocar el anuncio (fuera de la ×) abre la ficha de la app en Apklis.
- Catálogo actualizado en segundo plano al abrir la app o volver al primer plano: solo se intenta si no hay caché o si pasaron **24 h** desde la última actualización correcta (configurable), y si la descarga falla o no hay Internet se conserva el último catálogo guardado.
- Sin secretos en el código: las URLs, el desarrollador, los colores y los tiempos salen de la configuración que la app anfitriona construye desde su `.env`.

> Estado: **integrable localmente y lista para probar en Expo Go**. El paquete se entrega como tarball con `npm pack`; todavía no está publicado en npm y el repositorio no tiene remoto.

## Demo en Expo Go (Android)

El enlace de Expo Go se publica al iniciar el túnel de Metro:

Abre este enlace desde **Expo Go** en tu Android (funciona con datos móviles o desde otra red, no requiere estar en la misma Wi-Fi):

**`exps://anuncios-apklis-demo-7c4b.ngrok.io`**

- Usa `exps://` (con `s`), porque el túnel es HTTPS.
- El subdominio `anuncios-apklis-demo-7c4b` evita guiones bajos en el hostname: Android no resuelve nombres como `..._...exp.direct` (el nombre de usuario de Expo era `tecno_cuban`).
- `npm run demo:tunnel` fija `EXPO_TUNNEL_SUBDOMAIN=anuncios-apklis-demo-7c4b` para que el enlace sea estable en cada arranque.
- El túnel está activo mientras siga en ejecución el proceso iniciado en este entorno (se puede comprobar con `curl -I http://127.0.0.1:8081`). Si deja de responder, ejecuta `npm run demo:tunnel` y abre el enlace `exps://...` que imprima Expo. El enlace es temporal y no sustituye a una publicación.

Para arrancarla en local:

```bash
npm install
cp apps/demo/.env.example apps/demo/.env
npm run demo:tunnel   # túnel para abrir desde el móvil con Expo Go
# o
npm run demo:start    # misma red local
```

Requisitos: Node 24+, npm 11+, Expo Go con SDK 58 en un Android conectado a Internet. La demo pide primero el catálogo público del desarrollador `peterr`, lo guarda en SQLite y muestra un anuncio a los 3 segundos. Desde la pantalla se puede cambiar entre `top` y `bottom`, cerrar el anuncio, forzarlo sin límites, refrescar el catálogo manualmente y ver los diagnósticos. Tocar el anuncio abre su ficha en Apklis.

La demo incluye `EXPO_PUBLIC_APKLIS_CURRENT_APP_PACKAGE=com.anunciosapklis.demo`; el package de la demo no pertenece al catálogo de `peterr`, así que para ver la exclusión de la app anfitriona en acción cambia `EXPO_PUBLIC_APKLIS_DEVELOPER` y `EXPO_PUBLIC_APKLIS_CURRENT_APP_PACKAGE` por un desarrollador que sí publique la app anfitriona, o añade el package al catálogo de pruebas.

## Estructura

```text
AnunciosApklis/
├── apps/demo/                         App Expo de demostración (Expo Go)
├── packages/react-native-apklis-ads/  Librería publicable con npm pack
├── docs/                              Integración, configuración y arquitectura
├── package.json                       Workspaces npm y scripts raíz
└── README.md
```

## Uso mínimo en una app anfitriona

```tsx
import { useMemo } from 'react';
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
  // ...resto de variables EXPO_PUBLIC_APKLIS_* (ver docs/CONFIGURACION.md)
});

export default function App() {
  return (
    <ApklisAdsProvider config={config}>
      <TuApp />
    </ApklisAdsProvider>
  );
}
```

El provider carga la caché, actualiza el catálogo en segundo plano cuando corresponde, filtra las apps y programa los anuncios. La pantalla anfitriona no necesita hacer nada más. Si `enabled=false` o `config` es `null`, no se muestra ningún anuncio ni se abre la base de datos.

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

## Documentación

- [docs/CONFIGURACION.md](docs/CONFIGURACION.md): todas las variables `.env` y su equivalente en `ApklisAdsConfig`, además de la frecuencia de aparición y el tema.
- [docs/INTEGRACION.md](docs/INTEGRACION.md): instalación en la app anfitriona, empaquetado, comportamiento y diagnóstico.
- [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md): flujo de datos, SQLite, caché, rotación, pruebas y limitaciones.

## Comandos

```bash
npm install               # instala workspaces
npm test                  # 42 pruebas unitarias de la librería
npm run typecheck         # compila la librería y revisa tipos de librería y demo
npm run build:lib         # compila la librería a packages/react-native-apklis-ads/dist
npm run pack:lib          # genera artifacts/react-native-apklis-ads-1.0.0.tgz
npm run demo:start        # Metro local para Android
npm run demo:tunnel       # Metro con túnel para Expo Go
```

## Notas y alcance

- Solo Android; la librería no incluye código nativo propio y la demo está pensada para Expo Go.
- No se implementa compra ni licenciamiento: solo se muestra la app promocionada y se abre su ficha pública.
- La URL del catálogo es un recurso interno de la web de Apklis, aislado en `src/catalog/fetchDeveloperCatalog.ts`; si Apklis cambia su respuesta, solo hay que adaptar ese archivo.
- La librería no lee `.env` ni `process.env`: la app anfitriona mapea sus variables y entrega la configuración validada.
- No se guardan tokens, credenciales ni datos personales; solo catálogo, última app mostrada y contador diario de impresiones.
- `apps/demo/.env` está ignorado por Git; usa `apps/demo/.env.example` como plantilla.
