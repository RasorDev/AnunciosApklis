import type { ApklisAdsEnvSource, ApklisAdsPlacement } from './types';

export const PACKAGE_NAME_PATTERN =
  /^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+$/;

const DEVELOPER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const DATABASE_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const HOSTNAME_PATTERN =
  /^(?=.{1,253}$)[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$/;
const COLOR_PATTERN = /^#(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{4}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/;

const DEFAULT_COPY = {
  subtitleTemplate: 'Más apps de {developer}',
  actionLabel: 'Ver en Apklis',
  closeLabel: 'Cerrar anuncio',
} as const;

export class ApklisAdsConfigError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(`Configuración de anuncios Apklis inválida:\n- ${issues.join('\n- ')}`);
    this.name = 'ApklisAdsConfigError';
    this.issues = issues;
  }
}

function readRequired(
  raw: string | undefined,
  field: string,
  issues: string[],
): string {
  const value = raw?.trim();

  if (!value) {
    issues.push(`${field}: es obligatorio.`);
    return '';
  }

  return value;
}

function readInteger(
  raw: string | undefined,
  field: string,
  min: number,
  max: number,
  issues: string[],
): number {
  const text = readRequired(raw, field, issues);

  if (!text) {
    return min;
  }

  if (!/^-?\d+$/.test(text)) {
    issues.push(`${field}: debe ser un número entero.`);
    return min;
  }

  const value = Number(text);

  if (!Number.isSafeInteger(value) || value < min || value > max) {
    issues.push(`${field}: debe estar entre ${min} y ${max}.`);
    return min;
  }

  return value;
}

function readColor(
  raw: string | undefined,
  field: string,
  issues: string[],
): string {
  const value = readRequired(raw, field, issues);

  if (value && !COLOR_PATTERN.test(value)) {
    issues.push(`${field}: debe ser un color hexadecimal válido.`);
    return '';
  }

  return value;
}

function parseCsv(raw: string | undefined): string[] {
  if (!raw) {
    return [];
  }

  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function readPackageList(
  raw: string | undefined,
  field: string,
  issues: string[],
): string[] {
  const result: string[] = [];

  for (const item of parseCsv(raw)) {
    if (!PACKAGE_NAME_PATTERN.test(item)) {
      issues.push(`${field}: "${item}" no es un package name válido.`);
      continue;
    }

    if (!result.includes(item)) {
      result.push(item);
    }
  }

  return result;
}

function readIconHosts(
  raw: string | undefined,
  field: string,
  issues: string[],
): string[] {
  const result: string[] = [];

  for (const item of parseCsv(raw)) {
    const host = item.toLowerCase();

    if (!HOSTNAME_PATTERN.test(host)) {
      issues.push(`${field}: "${item}" no es un host válido.`);
      continue;
    }

    if (!result.includes(host)) {
      result.push(host);
    }
  }

  return result;
}

function readOptionalPackage(
  raw: string | undefined,
  field: string,
  issues: string[],
): string | undefined {
  const value = raw?.trim();

  if (!value) {
    return undefined;
  }

  if (!PACKAGE_NAME_PATTERN.test(value)) {
    issues.push(`${field}: "${value}" no es un package name válido.`);
    return undefined;
  }

  return value;
}

function readOptionalCopy(
  raw: string | undefined,
  field: string,
  maxLength: number,
  fallback: string,
  issues: string[],
): string {
  if (raw === undefined) {
    return fallback;
  }

  const value = raw.trim();

  if (!value) {
    issues.push(`${field}: no puede estar vacío.`);
    return fallback;
  }

  if (value.length > maxLength) {
    issues.push(`${field}: no puede superar ${maxLength} caracteres.`);
    return fallback;
  }

  return value;
}

function validateTemplatePlaceholders(
  template: string,
  placeholders: readonly string[],
  field: string,
  issues: string[],
): void {
  for (const placeholder of placeholders) {
    if (!template.includes(placeholder)) {
      issues.push(`${field}: debe incluir ${placeholder}.`);
    }
  }
}

/**
 * Convierte variables de entorno ya leídas por la app anfitriona en una
 * configuración validada. Esta función no lee archivos .env ni process.env.
 */
export function createConfigFromEnv(raw: ApklisAdsEnvSource): import('./types').ApklisAdsConfig | null {
  const enabled = raw.enabled?.trim().toLowerCase();

  if (enabled !== 'true' && enabled !== 'false') {
    throw new ApklisAdsConfigError([
      "enabled: debe ser 'true' o 'false'.",
    ]);
  }

  if (enabled === 'false') {
    return null;
  }

  const issues: string[] = [];

  const developer = readRequired(raw.developer, 'developer', issues);
  if (developer && !DEVELOPER_PATTERN.test(developer)) {
    issues.push('developer: contiene caracteres no permitidos.');
  }

  const catalogUrlTemplate = readRequired(
    raw.catalogUrlTemplate,
    'catalogUrlTemplate',
    issues,
  );
  validateTemplatePlaceholders(
    catalogUrlTemplate,
    ['{username}', '{limit}', '{offset}'],
    'catalogUrlTemplate',
    issues,
  );
  if (
    catalogUrlTemplate &&
    !/^https:\/\/(?:[A-Za-z0-9.-]+|localhost)(?::\d{1,5})?(?:[/?#][^\\\s]*)?$/.test(
      catalogUrlTemplate,
    )
  ) {
    issues.push('catalogUrlTemplate: debe ser una URL HTTPS válida.');
  }

  const appUrlTemplate = readRequired(raw.appUrlTemplate, 'appUrlTemplate', issues);
  validateTemplatePlaceholders(appUrlTemplate, ['{package}'], 'appUrlTemplate', issues);
  if (
    appUrlTemplate &&
    !/^https:\/\/(?:[A-Za-z0-9.-]+|localhost)(?::\d{1,5})?(?:[/?#][^\\\s]*)?$/.test(
      appUrlTemplate,
    )
  ) {
    issues.push('appUrlTemplate: debe ser una URL HTTPS válida.');
  }

  const databaseName = readRequired(raw.databaseName, 'databaseName', issues);
  if (databaseName) {
    if (
      !DATABASE_NAME_PATTERN.test(databaseName) ||
      databaseName.includes('..')
    ) {
      issues.push(
        'databaseName: usa solo letras, números, punto, guion o guion bajo, sin rutas.',
      );
    }
  }

  const currentAppPackage = readOptionalPackage(
    raw.currentAppPackage,
    'currentAppPackage',
    issues,
  );

  const allowPackages = readPackageList(raw.allowPackages, 'allowPackages', issues);
  const excludePackages = readPackageList(raw.excludePackages, 'excludePackages', issues);
  const allowedIconHosts = readIconHosts(raw.allowedIconHosts, 'allowedIconHosts', issues);

  const placement = readRequired(raw.placement, 'placement', issues);
  if (placement && !['top', 'bottom', 'modal'].includes(placement)) {
    issues.push("placement: debe ser 'top', 'bottom' o 'modal'.");
  }

  const cornerRadius = readInteger(raw.cornerRadius, 'cornerRadius', 0, 64, issues);

  const theme = {
    background: readColor(raw.themeBackground, 'themeBackground', issues),
    title: readColor(raw.themeTitle, 'themeTitle', issues),
    subtitle: readColor(raw.themeSubtitle, 'themeSubtitle', issues),
    accent: readColor(raw.themeAccent, 'themeAccent', issues),
    accentText: readColor(raw.themeAccentText, 'themeAccentText', issues),
    border: readColor(raw.themeBorder, 'themeBorder', issues),
    backdrop: readColor(raw.themeBackdrop, 'themeBackdrop', issues),
  };

  const initialDelayMs = readInteger(
    raw.initialDelayMs,
    'initialDelayMs',
    0,
    86_400_000,
    issues,
  );
  const intervalMs = readInteger(
    raw.intervalMs,
    'intervalMs',
    1_000,
    86_400_000,
    issues,
  );
  const visibleMs = readInteger(
    raw.visibleMs,
    'visibleMs',
    1_000,
    600_000,
    issues,
  );
  const cooldownMs = readInteger(
    raw.cooldownMs,
    'cooldownMs',
    0,
    86_400_000,
    issues,
  );
  const requestTimeoutMs = readInteger(
    raw.requestTimeoutMs,
    'requestTimeoutMs',
    1_000,
    60_000,
    issues,
  );
  const cacheTtlMs = readInteger(
    raw.cacheTtlMs,
    'cacheTtlMs',
    60_000,
    2_592_000_000,
    issues,
  );
  const cacheMaxStaleMs = readInteger(
    raw.cacheMaxStaleMs,
    'cacheMaxStaleMs',
    60_000,
    31_536_000_000,
    issues,
  );
  if (cacheMaxStaleMs < cacheTtlMs) {
    issues.push('cacheMaxStaleMs: debe ser mayor o igual que cacheTtlMs.');
  }
  const maxPerSession = readInteger(
    raw.maxPerSession,
    'maxPerSession',
    0,
    1_000,
    issues,
  );
  const maxPerDay = readInteger(raw.maxPerDay, 'maxPerDay', 0, 1_000, issues);
  const maxPages = readInteger(raw.maxPages, 'maxPages', 1, 100, issues);

  const copy = {
    subtitleTemplate: readOptionalCopy(
      raw.subtitleTemplate,
      'subtitleTemplate',
      120,
      DEFAULT_COPY.subtitleTemplate,
      issues,
    ),
    actionLabel: readOptionalCopy(
      raw.actionLabel,
      'actionLabel',
      30,
      DEFAULT_COPY.actionLabel,
      issues,
    ),
    closeLabel: readOptionalCopy(
      raw.closeLabel,
      'closeLabel',
      40,
      DEFAULT_COPY.closeLabel,
      issues,
    ),
  };

  if (issues.length > 0) {
    throw new ApklisAdsConfigError(issues);
  }

  return {
    developer,
    catalogUrlTemplate,
    appUrlTemplate,
    databaseName,
    currentAppPackage,
    allowPackages,
    excludePackages,
    allowedIconHosts,
    placement: placement as ApklisAdsPlacement,
    cornerRadius,
    theme,
    timing: {
      initialDelayMs,
      intervalMs,
      visibleMs,
      cooldownMs,
      requestTimeoutMs,
      cacheTtlMs,
      cacheMaxStaleMs,
      maxPerSession,
      maxPerDay,
    },
    copy,
    maxPages,
  };
}
