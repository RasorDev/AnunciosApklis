import type { ApklisAdsTiming } from '../types';

export type AdCloseReason =
  | 'timeout'
  | 'dismissed'
  | 'action'
  | 'background'
  | 'catalog';

export function computeNextDelayMs(
  reason: AdCloseReason,
  timing: Pick<ApklisAdsTiming, 'intervalMs' | 'cooldownMs'>,
): number {
  if (reason === 'timeout' || reason === 'background') {
    return timing.intervalMs;
  }

  return Math.max(timing.intervalMs, timing.cooldownMs);
}

export function canShowAd(input: {
  sessionCount: number;
  dailyCount: number;
  maxPerSession: number;
  maxPerDay: number;
  ignoreLimits?: boolean;
}): boolean {
  if (input.ignoreLimits) {
    return true;
  }

  if (input.maxPerSession > 0 && input.sessionCount >= input.maxPerSession) {
    return false;
  }

  if (input.maxPerDay > 0 && input.dailyCount >= input.maxPerDay) {
    return false;
  }

  return true;
}

export function getLocalDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Indica si toca intentar actualizar el catálogo: no hay caché o ya pasó
 * el intervalo configurado (24 h por defecto) desde la última descarga correcta.
 */
export function shouldRefreshCatalog(
  fetchedAt: number | null,
  now: number,
  refreshIntervalMs: number,
): boolean {
  if (fetchedAt === null) {
    return true;
  }

  return now - fetchedAt >= refreshIntervalMs;
}
