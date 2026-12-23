import type { PromotedApp } from '../types';

export interface CachedCatalog {
  developer: string;
  fetchedAt: number;
  apps: PromotedApp[];
}

export interface AdStore {
  getCatalog(): Promise<CachedCatalog | null>;
  replaceCatalog(
    developer: string,
    apps: readonly PromotedApp[],
    fetchedAt: number,
  ): Promise<void>;
  getLastShownPackage(): Promise<string | null>;
  getDailyImpressions(dayKey: string): Promise<number>;
  recordImpression(dayKey: string, packageName: string): Promise<void>;
}
