import { PACKAGE_NAME_PATTERN } from '../config';
import type { ApklisAdsConfig, PromotedApp } from '../types';
import { buildCatalogUrl } from '../utils/template';
import { extractHttpsHostname, isHttpsUrl } from '../utils/url';

const PAGE_LIMIT = 50;

export type CatalogErrorCode =
  | 'network'
  | 'timeout'
  | 'http'
  | 'invalid-response';

export class CatalogFetchError extends Error {
  readonly code: CatalogErrorCode;

  constructor(code: CatalogErrorCode, message: string) {
    super(message);
    this.name = 'CatalogFetchError';
    this.code = code;
  }
}

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanAppName(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }

  const cleaned = value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned || cleaned.length > 200) {
    return null;
  }

  return cleaned;
}

function sanitizeIconUrl(
  value: unknown,
  allowedHosts: readonly string[],
): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }

  const iconUrl = value.trim();

  if (!iconUrl || !isHttpsUrl(iconUrl)) {
    return undefined;
  }

  const host = extractHttpsHostname(iconUrl);

  if (!host) {
    return undefined;
  }

  if (allowedHosts.length > 0 && !allowedHosts.includes(host)) {
    return undefined;
  }

  return iconUrl;
}

function normalizeApp(
  value: unknown,
  allowedIconHosts: readonly string[],
): PromotedApp | null {
  if (!isRecord(value)) {
    return null;
  }

  const packageName = value.package_name;
  const name = cleanAppName(value.name);

  if (
    typeof packageName !== 'string' ||
    !PACKAGE_NAME_PATTERN.test(packageName) ||
    !name
  ) {
    return null;
  }

  const iconUrl = sanitizeIconUrl(value.icon, allowedIconHosts);

  return iconUrl
    ? { packageName, name, iconUrl }
    : { packageName, name };
}

function parseEnvelope(value: unknown): {
  count: number;
  results: unknown[];
} {
  if (
    !isRecord(value) ||
    typeof value.count !== 'number' ||
    !Number.isInteger(value.count) ||
    value.count < 0 ||
    !Array.isArray(value.results)
  ) {
    throw new CatalogFetchError(
      'invalid-response',
      'El catálogo de Apklis devolvió una estructura inesperada.',
    );
  }

  return { count: value.count, results: value.results };
}

async function requestJsonPage(
  url: string,
  timeoutMs: number,
  fetchImpl: typeof fetch,
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let response: Response;

    try {
      response = await fetchImpl(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
    } catch {
      if (controller.signal.aborted) {
        throw new CatalogFetchError(
          'timeout',
          'La consulta del catálogo de Apklis agotó el tiempo de espera.',
        );
      }

      throw new CatalogFetchError(
        'network',
        'No se pudo conectar con el catálogo de Apklis.',
      );
    }

    if (!response.ok) {
      throw new CatalogFetchError(
        'http',
        `El catálogo de Apklis respondió con estado ${response.status}.`,
      );
    }

    try {
      return await response.json();
    } catch {
      if (controller.signal.aborted) {
        throw new CatalogFetchError(
          'timeout',
          'La consulta del catálogo de Apklis agotó el tiempo de espera.',
        );
      }

      throw new CatalogFetchError(
        'invalid-response',
        'El catálogo de Apklis devolvió una respuesta que no es JSON válido.',
      );
    }
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchDeveloperCatalog(
  config: Pick<
    ApklisAdsConfig,
    | 'developer'
    | 'catalogUrlTemplate'
    | 'allowedIconHosts'
    | 'maxPages'
    | 'timing'
  >,
  fetchImpl: typeof fetch = fetch,
): Promise<PromotedApp[]> {
  const appsByPackage = new Map<string, PromotedApp>();
  let collected = 0;
  let pages = 0;

  while (true) {
    if (pages >= config.maxPages) {
      throw new CatalogFetchError(
        'invalid-response',
        'El catálogo de Apklis superó el límite de páginas configurado.',
      );
    }

    const url = buildCatalogUrl(
      config.catalogUrlTemplate,
      config.developer,
      PAGE_LIMIT,
      collected,
    );
    const payload = await requestJsonPage(
      url,
      config.timing.requestTimeoutMs,
      fetchImpl,
    );
    const page = parseEnvelope(payload);
    pages += 1;

    for (const item of page.results) {
      const app = normalizeApp(item, config.allowedIconHosts);

      if (app) {
        appsByPackage.set(app.packageName, app);
      }
    }

    collected += page.results.length;

    if (collected >= page.count) {
      break;
    }

    if (page.results.length === 0) {
      throw new CatalogFetchError(
        'invalid-response',
        'El catálogo de Apklis llegó incompleto y no se actualizó la caché.',
      );
    }
  }

  return Array.from(appsByPackage.values());
}
