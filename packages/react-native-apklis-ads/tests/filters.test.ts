import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { filterAppsForConfig, filterPromotedApps, selectNextApp } from '../src/engine/filters';
import {
  canShowAd,
  computeNextDelayMs,
  getLocalDayKey,
  shouldRefreshCatalog,
} from '../src/engine/scheduling';
import type { PromotedApp } from '../src/types';

const APPS: PromotedApp[] = [
  { packageName: 'cu.peterr.uno', name: 'Uno' },
  { packageName: 'cu.peterr.dos', name: 'Dos' },
  { packageName: 'cu.otro.tres', name: 'Tres' },
];

describe('filtros de aplicaciones', () => {
  it('muestra todas las apps por defecto', () => {
    assert.deepEqual(
      filterPromotedApps(APPS, { allowPackages: [], excludePackages: [] }).map(
        (app) => app.packageName,
      ),
      ['cu.peterr.uno', 'cu.peterr.dos', 'cu.otro.tres'],
    );
  });

  it('aplica allowPackages y excludePackages', () => {
    assert.deepEqual(
      filterPromotedApps(APPS, {
        allowPackages: ['cu.peterr.uno', 'cu.peterr.dos'],
        excludePackages: ['cu.peterr.dos'],
      }).map((app) => app.packageName),
      ['cu.peterr.uno'],
    );
  });

  it('excluye siempre la app anfitriona aunque esté permitida', () => {
    assert.deepEqual(
      filterPromotedApps(APPS, {
        allowPackages: ['cu.peterr.uno'],
        excludePackages: [],
        currentAppPackage: 'cu.peterr.uno',
      }),
      [],
    );
  });

  it('respeta la configuración de la librería', () => {
    const result = filterAppsForConfig(APPS, {
      allowPackages: [],
      excludePackages: ['cu.otro.tres'],
      currentAppPackage: 'cu.peterr.dos',
    });

    assert.deepEqual(result.map((app) => app.packageName), ['cu.peterr.uno']);
  });
});

describe('rotación de anuncios', () => {
  it('empieza por la primera app y avanza en orden', () => {
    assert.equal(selectNextApp(APPS, null)?.packageName, 'cu.peterr.uno');
    assert.equal(selectNextApp(APPS, 'cu.peterr.uno')?.packageName, 'cu.peterr.dos');
    assert.equal(selectNextApp(APPS, 'cu.peterr.dos')?.packageName, 'cu.otro.tres');
  });

  it('vuelve a la primera app al terminar la lista', () => {
    assert.equal(selectNextApp(APPS, 'cu.otro.tres')?.packageName, 'cu.peterr.uno');
  });

  it('no repite la única app disponible', () => {
    const onlyOne = APPS.slice(0, 1);

    assert.equal(selectNextApp(onlyOne, 'cu.peterr.uno')?.packageName, 'cu.peterr.uno');
  });

  it('empieza por la primera si la última app ya no está en la lista', () => {
    assert.equal(selectNextApp(APPS, 'cu.eliminada.app')?.packageName, 'cu.peterr.uno');
  });

  it('devuelve null si no hay candidatas', () => {
    assert.equal(selectNextApp([], null), null);
  });
});

describe('límites y tiempos', () => {
  it('respeta los límites de sesión y diarios', () => {
    assert.equal(
      canShowAd({ sessionCount: 2, dailyCount: 9, maxPerSession: 3, maxPerDay: 10 }),
      true,
    );
    assert.equal(
      canShowAd({ sessionCount: 3, dailyCount: 9, maxPerSession: 3, maxPerDay: 10 }),
      false,
    );
    assert.equal(
      canShowAd({ sessionCount: 0, dailyCount: 10, maxPerSession: 3, maxPerDay: 10 }),
      false,
    );
  });

  it('trata 0 como sin límite y permite ignorar límites explícitamente', () => {
    assert.equal(
      canShowAd({ sessionCount: 50, dailyCount: 50, maxPerSession: 0, maxPerDay: 0 }),
      true,
    );
    assert.equal(
      canShowAd({
        sessionCount: 50,
        dailyCount: 50,
        maxPerSession: 1,
        maxPerDay: 1,
        ignoreLimits: true,
      }),
      true,
    );
  });

  it('calcula el siguiente retardo según cómo se cerró el anuncio', () => {
    const timing = { intervalMs: 45_000, cooldownMs: 60_000 };

    assert.equal(computeNextDelayMs('timeout', timing), 45_000);
    assert.equal(computeNextDelayMs('background', timing), 45_000);
    assert.equal(computeNextDelayMs('dismissed', timing), 60_000);
    assert.equal(computeNextDelayMs('action', timing), 60_000);
    assert.equal(computeNextDelayMs('catalog', timing), 60_000);
    assert.equal(
      computeNextDelayMs('dismissed', { intervalMs: 45_000, cooldownMs: 10_000 }),
      45_000,
    );
  });

  it('genera la clave de día local con ceros a la izquierda', () => {
    assert.equal(getLocalDayKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  });
});

describe('actualización del catálogo', () => {
  const DAY_MS = 24 * 60 * 60 * 1000;
  const NOW = 1_800_000_000_000;

  it('actualiza si no hay caché o si ya pasaron 24 horas', () => {
    assert.equal(shouldRefreshCatalog(null, NOW, DAY_MS), true);
    assert.equal(shouldRefreshCatalog(NOW - DAY_MS, NOW, DAY_MS), true);
    assert.equal(shouldRefreshCatalog(NOW - 2 * DAY_MS, NOW, DAY_MS), true);
  });

  it('no actualiza antes de cumplir el intervalo', () => {
    assert.equal(shouldRefreshCatalog(NOW - DAY_MS + 1, NOW, DAY_MS), false);
    assert.equal(shouldRefreshCatalog(NOW - 1000, NOW, DAY_MS), false);
    assert.equal(shouldRefreshCatalog(NOW, NOW, DAY_MS), false);
  });
});
