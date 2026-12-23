import type { ApklisAdsEnvSource } from 'react-native-apklis-ads';

/**
 * La librería no lee archivos .env ni process.env. La app anfitriona mapea
 * explícitamente sus variables EXPO_PUBLIC_* a esta estructura.
 */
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
