import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CatalogFetchError,
  fetchDeveloperCatalog,
} from '../src/catalog/fetchDeveloperCatalog';
import type { ApklisAdsConfig } from '../src/types';

const CATALOG_TEMPLATE =
  'https://api.apklis.cu/v2/application/?owner_username={username}&limit={limit}&offset={offset}';

function config(overrides: Partial<ApklisAdsConfig> = {}): ApklisAdsConfig {
  return {
    developer: 'peterr',
    catalogUrlTemplate: CATALOG_TEMPLATE,
    appUrlTemplate: 'https://www.apklis.cu/application/{package}',
    databaseName: 'test.db',
    allowPackages: [],
    excludePackages: [],
    allowedIconHosts: ['apklis.cu'],
    placement: 'bottom',
    cornerRadius: 16,
    theme: {
      background: '#FFFFFF',
      title: '#111827',
      subtitle: '#4B5563',
      accent: '#2563EB',
      accentText: '#FFFFFF',
      border: '#E5E7EB',
      backdrop: '#11182788',
    },
    timing: {
      initialDelayMs: 1000,
      intervalMs: 45000,
      visibleMs: 8000,
      cooldownMs: 60000,
      requestTimeoutMs: 5000,
      cacheTtlMs: 21600000,
      cacheMaxStaleMs: 604800000,
      maxPerSession: 3,
      maxPerDay: 10,
    },
    copy: {
      subtitleTemplate: 'Más apps de {developer}',
      actionLabel: 'Ver en Apklis',
      closeLabel: 'Cerrar anuncio',
    },
    maxPages: 10,
    ...overrides,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function expectCatalogError(
  promise: Promise<unknown>,
  code: CatalogFetchError['code'],
): Promise<CatalogFetchError> {
  try {
    await promise;
  } catch (error) {
    assert.ok(error instanceof CatalogFetchError);
    assert.equal(error.code, code);
    return error;
  }

  assert.fail('Se esperaba un CatalogFetchError.');
}

describe('fetchDeveloperCatalog', () => {
  it('lee una sola página y normaliza los campos necesarios', async () => {
    const urls: string[] = [];
    const fakeFetch: typeof fetch = async (input) => {
      urls.push(String(input));
      return jsonResponse({
        count: 2,
        results: [
          {
            package_name: 'cu.peterr.movicash',
            name: '  MoviCash  ',
            icon: 'https://apklis.cu/media/icon.png',
            price: '0.00',
            rating: 4.8,
            download_count: 1200,
            categories: [{ name: 'Finanzas' }],
          },
          {
            package_name: 'cu.peterr.otra',
            name: 'Otra',
            icon: 'https://host-no-permitido.example/icon.png',
          },
        ],
      });
    };

    const apps = await fetchDeveloperCatalog(config(), fakeFetch);

    assert.deepEqual(urls, [
      'https://api.apklis.cu/v2/application/?owner_username=peterr&limit=50&offset=0',
    ]);
    assert.deepEqual(apps, [
      {
        packageName: 'cu.peterr.movicash',
        name: 'MoviCash',
        iconUrl: 'https://apklis.cu/media/icon.png',
      },
      { packageName: 'cu.peterr.otra', name: 'Otra' },
    ]);
  });

  it('descarga todas las páginas antes de devolver el catálogo', async () => {
    const requests: Array<{ url: string; signal?: AbortSignal | null }> = [];
    let call = 0;

    const fakeFetch: typeof fetch = async (input, init) => {
      requests.push({ url: String(input), signal: init?.signal });
      call += 1;

      if (call === 1) {
        return jsonResponse({
          count: 3,
          results: [
            { package_name: 'cu.peterr.uno', name: 'Uno' },
            { package_name: 'cu.peterr.dos', name: 'Dos' },
          ],
        });
      }

      return jsonResponse({
        count: 3,
        results: [{ package_name: 'cu.peterr.tres', name: 'Tres' }],
      });
    };

    const apps = await fetchDeveloperCatalog(config(), fakeFetch);

    assert.deepEqual(
      requests.map((request) => request.url),
      [
        'https://api.apklis.cu/v2/application/?owner_username=peterr&limit=50&offset=0',
        'https://api.apklis.cu/v2/application/?owner_username=peterr&limit=50&offset=2',
      ],
    );
    assert.ok(requests.every((request) => request.signal instanceof AbortSignal));
    assert.deepEqual(apps.map((app) => app.packageName), [
      'cu.peterr.uno',
      'cu.peterr.dos',
      'cu.peterr.tres',
    ]);
  });

  it('descarta entradas inválidas y deduplica package names', async () => {
    const fakeFetch: typeof fetch = async () =>
      jsonResponse({
        count: 5,
        results: [
          { package_name: 'cu.peterr.uno', name: 'Uno' },
          { package_name: 'cu.peterr.uno', name: 'Uno actualizada' },
          { package_name: 'sin-punto', name: 'Inválida' },
          { package_name: 'cu.peterr.dos', name: '   ' },
          { package_name: 'cu.peterr.tres', name: 'Tres\u0000\u001f' },
        ],
      });

    const apps = await fetchDeveloperCatalog(config(), fakeFetch);

    assert.deepEqual(apps, [
      { packageName: 'cu.peterr.uno', name: 'Uno actualizada' },
      { packageName: 'cu.peterr.tres', name: 'Tres' },
    ]);
  });

  it('rechaza un sobre inesperado', async () => {
    const fakeFetch: typeof fetch = async () =>
      jsonResponse({ results: [] });

    await expectCatalogError(fetchDeveloperCatalog(config(), fakeFetch), 'invalid-response');
  });

  it('rechaza una respuesta HTTP con error', async () => {
    const fakeFetch: typeof fetch = async () => jsonResponse({ detail: 'x' }, 503);

    const error = await expectCatalogError(
      fetchDeveloperCatalog(config(), fakeFetch),
      'http',
    );
    assert.match(error.message, /503/);
  });

  it('rechaza JSON inválido', async () => {
    const fakeFetch: typeof fetch = async () => new Response('no-es-json', { status: 200 });

    await expectCatalogError(
      fetchDeveloperCatalog(config(), fakeFetch),
      'invalid-response',
    );
  });

  it('informa error de red cuando fetch falla', async () => {
    const fakeFetch: typeof fetch = async () => {
      throw new TypeError('Network request failed');
    };

    await expectCatalogError(fetchDeveloperCatalog(config(), fakeFetch), 'network');
  });

  it('corta la consulta cuando vence requestTimeoutMs', async () => {
    const fakeFetch: typeof fetch = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new Error('AbortError'));
        });
      });

    const error = await expectCatalogError(
      fetchDeveloperCatalog(
        config({
          timing: { ...config().timing, requestTimeoutMs: 10 },
        }),
        fakeFetch,
      ),
      'timeout',
    );
    assert.match(error.message, /tiempo de espera/);
  });

  it('rechaza un catálogo truncado para no reemplazar la caché con datos parciales', async () => {
    let page = 0;
    const fakeFetch: typeof fetch = async () => {
      page += 1;

      return page === 1
        ? jsonResponse({ count: 5, results: [{ package_name: 'cu.peterr.uno', name: 'Uno' }] })
        : jsonResponse({ count: 5, results: [] });
    };

    await expectCatalogError(
      fetchDeveloperCatalog(config(), fakeFetch),
      'invalid-response',
    );
  });

  it('respeta maxPages', async () => {
    const fakeFetch: typeof fetch = async () =>
      jsonResponse({ count: 100, results: [{ package_name: 'cu.peterr.uno', name: 'Uno' }] });

    await expectCatalogError(
      fetchDeveloperCatalog(config({ maxPages: 2 }), fakeFetch),
      'invalid-response',
    );
  });

  it('codifica el desarrollador en la URL', async () => {
    let requestedUrl = '';
    const fakeFetch: typeof fetch = async (input) => {
      requestedUrl = String(input);
      return jsonResponse({ count: 0, results: [] });
    };

    await fetchDeveloperCatalog(config({ developer: 'dev con espacio' }), fakeFetch);

    assert.match(requestedUrl, /owner_username=dev%20con%20espacio/);
  });
});
