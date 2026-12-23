import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ApklisAdsConfigError, createConfigFromEnv } from '../src/config';
import type { ApklisAdsEnvSource } from '../src/types';

function validEnv(overrides: Partial<ApklisAdsEnvSource> = {}): ApklisAdsEnvSource {
  return {
    enabled: 'true',
    developer: 'peterr',
    catalogUrlTemplate:
      'https://api.apklis.cu/v2/application/?owner_username={username}&limit={limit}&offset={offset}',
    appUrlTemplate: 'https://www.apklis.cu/application/{package}',
    databaseName: 'apklis_ads_demo.db',
    currentAppPackage: 'com.example.host',
    placement: 'bottom',
    allowPackages: '',
    excludePackages: 'com.example.other',
    allowedIconHosts: 'apklis.cu, media.apklis.cu',
    themeBackground: '#FFFFFF',
    themeTitle: '#111827',
    themeSubtitle: '#4B5563',
    themeBorder: '#E5E7EB',
    cornerRadius: '16',
    initialDelayMs: '4000',
    intervalMs: '45000',
    visibleMs: '8000',
    cooldownMs: '60000',
    requestTimeoutMs: '10000',
    maxPerSession: '3',
    maxPerDay: '10',
    maxPages: '10',
    ...overrides,
  };
}

function expectConfigError(
  env: ApklisAdsEnvSource,
  pattern: RegExp,
): ApklisAdsConfigError {
  try {
    createConfigFromEnv(env);
  } catch (error) {
    assert.ok(error instanceof ApklisAdsConfigError);
    assert.match(error.message, pattern);
    return error;
  }

  assert.fail('Se esperaba un ApklisAdsConfigError.');
}

describe('createConfigFromEnv', () => {
  it('devuelve null cuando la publicidad está desactivada', () => {
    assert.equal(createConfigFromEnv({ enabled: 'false' }), null);
    assert.equal(createConfigFromEnv({ enabled: ' FALSE ' }), null);
  });

  it('convierte un entorno válido en configuración tipada', () => {
    const config = createConfigFromEnv(validEnv());

    assert.ok(config);
    assert.equal(config.developer, 'peterr');
    assert.equal(config.placement, 'bottom');
    assert.equal(config.currentAppPackage, 'com.example.host');
    assert.deepEqual(config.excludePackages, ['com.example.other']);
    assert.deepEqual(config.allowedIconHosts, ['apklis.cu', 'media.apklis.cu']);
    assert.equal(config.cornerRadius, 16);
    assert.equal(config.timing.intervalMs, 45000);
    assert.equal(config.timing.catalogRefreshIntervalMs, 86_400_000);
    assert.equal(config.timing.maxPerSession, 3);
    assert.equal(config.copy.subtitleTemplate, 'Más apps de {developer}');
    assert.equal(config.copy.closeLabel, 'Cerrar anuncio');
    assert.equal('actionLabel' in config.copy, false);
    assert.equal('cacheTtlMs' in config.timing, false);
    assert.equal('cacheMaxStaleMs' in config.timing, false);
  });

  it('aplica valores por defecto al refresco y a los textos opcionales', () => {
    const config = createConfigFromEnv(
      validEnv({ subtitleTemplate: 'De {developer}', closeLabel: '  Cerrar  ' }),
    );

    assert.ok(config);
    assert.equal(config.copy.closeLabel, 'Cerrar');
    assert.equal(config.copy.subtitleTemplate, 'De {developer}');
    assert.equal(config.timing.catalogRefreshIntervalMs, 86_400_000);
  });

  it('permite ajustar el intervalo de actualización del catálogo', () => {
    const config = createConfigFromEnv(
      validEnv({ catalogRefreshIntervalMs: '43200000' }),
    );

    assert.ok(config);
    assert.equal(config.timing.catalogRefreshIntervalMs, 43_200_000);
  });

  it('exige enabled explícito', () => {
    expectConfigError(validEnv({ enabled: undefined }), /enabled/);
    expectConfigError(validEnv({ enabled: 'quizas' }), /enabled/);
  });

  it('rechaza campos obligatorios vacíos', () => {
    const error = expectConfigError(
      validEnv({ developer: '  ', placement: '', databaseName: '' }),
      /developer/,
    );

    assert.ok(error.issues.some((issue) => issue.startsWith('developer')));
    assert.ok(error.issues.some((issue) => issue.startsWith('placement')));
    assert.ok(error.issues.some((issue) => issue.startsWith('databaseName')));
  });

  it('valida placement, URL, base de datos y color', () => {
    expectConfigError(validEnv({ placement: 'center' }), /placement/);
    expectConfigError(validEnv({ placement: 'modal' }), /placement/);
    expectConfigError(
      validEnv({ catalogUrlTemplate: 'http://api.apklis.cu/{username}/{limit}/{offset}' }),
      /catalogUrlTemplate/,
    );
    expectConfigError(
      validEnv({ catalogUrlTemplate: 'https://api.apklis.cu/?owner={username}' }),
      /catalogUrlTemplate/,
    );
    expectConfigError(
      validEnv({ appUrlTemplate: 'https://www.apklis.cu/application/fija' }),
      /appUrlTemplate/,
    );
    expectConfigError(validEnv({ databaseName: '../fuera.db' }), /databaseName/);
    expectConfigError(validEnv({ themeTitle: 'azul' }), /themeTitle/);
  });

  it('valida listas de package names y hosts', () => {
    expectConfigError(validEnv({ allowPackages: 'paquete-sin-punto' }), /allowPackages/);
    expectConfigError(validEnv({ currentAppPackage: 'invalido' }), /currentAppPackage/);
    expectConfigError(validEnv({ allowedIconHosts: 'https://apklis.cu' }), /allowedIconHosts/);
  });

  it('valida números, rangos e intervalo de actualización', () => {
    expectConfigError(validEnv({ intervalMs: 'abc' }), /intervalMs/);
    expectConfigError(validEnv({ intervalMs: '10' }), /intervalMs/);
    expectConfigError(
      validEnv({ catalogRefreshIntervalMs: 'abc' }),
      /catalogRefreshIntervalMs/,
    );
    expectConfigError(
      validEnv({ catalogRefreshIntervalMs: '10' }),
      /catalogRefreshIntervalMs/,
    );
    expectConfigError(validEnv({ maxPerSession: '-1' }), /maxPerSession/);
  });

  it('valida textos opcionales', () => {
    expectConfigError(validEnv({ closeLabel: '' }), /closeLabel/);
    expectConfigError(validEnv({ closeLabel: 'x'.repeat(41) }), /closeLabel/);
    expectConfigError(validEnv({ subtitleTemplate: 'x'.repeat(121) }), /subtitleTemplate/);
  });
});
