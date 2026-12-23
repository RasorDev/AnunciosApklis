import type { ApklisAdsConfig, PromotedApp } from '../types';

export interface FilterOptions {
  allowPackages: readonly string[];
  excludePackages: readonly string[];
  currentAppPackage?: string;
}

export function filterPromotedApps(
  apps: readonly PromotedApp[],
  options: FilterOptions,
): PromotedApp[] {
  const allow = new Set(options.allowPackages);
  const exclude = new Set(options.excludePackages);

  if (options.currentAppPackage) {
    exclude.add(options.currentAppPackage);
  }

  return apps.filter((app) => {
    if (allow.size > 0 && !allow.has(app.packageName)) {
      return false;
    }

    return !exclude.has(app.packageName);
  });
}

export function filterAppsForConfig(
  apps: readonly PromotedApp[],
  config: Pick<
    ApklisAdsConfig,
    'allowPackages' | 'excludePackages' | 'currentAppPackage'
  >,
): PromotedApp[] {
  return filterPromotedApps(apps, {
    allowPackages: config.allowPackages,
    excludePackages: config.excludePackages,
    currentAppPackage: config.currentAppPackage,
  });
}

export function selectNextApp(
  apps: readonly PromotedApp[],
  lastShownPackage: string | null,
): PromotedApp | null {
  if (apps.length === 0) {
    return null;
  }

  if (!lastShownPackage) {
    return apps[0];
  }

  const lastIndex = apps.findIndex((app) => app.packageName === lastShownPackage);

  if (lastIndex === -1) {
    return apps[0];
  }

  return apps[(lastIndex + 1) % apps.length];
}
