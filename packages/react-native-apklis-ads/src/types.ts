import type { ReactNode } from 'react';

export type ApklisAdsPlacement = 'top' | 'bottom';

export interface ApklisAdsTheme {
  background: string;
  title: string;
  subtitle: string;
  border: string;
}

export interface ApklisAdsTiming {
  initialDelayMs: number;
  intervalMs: number;
  visibleMs: number;
  cooldownMs: number;
  requestTimeoutMs: number;
  /** Cada cuánto, como mínimo, se intenta actualizar el catálogo al abrir/volver a primer plano. */
  catalogRefreshIntervalMs: number;
  maxPerSession: number;
  maxPerDay: number;
}

export interface ApklisAdsCopy {
  subtitleTemplate: string;
  closeLabel: string;
}

export interface ApklisAdsConfig {
  developer: string;
  catalogUrlTemplate: string;
  appUrlTemplate: string;
  databaseName: string;
  currentAppPackage?: string;
  allowPackages: string[];
  excludePackages: string[];
  allowedIconHosts: string[];
  placement: ApklisAdsPlacement;
  cornerRadius: number;
  theme: ApklisAdsTheme;
  timing: ApklisAdsTiming;
  copy: ApklisAdsCopy;
  maxPages: number;
}

export interface PromotedApp {
  packageName: string;
  name: string;
  iconUrl?: string;
}

export type ApklisAdsStatus = 'disabled' | 'loading' | 'ready' | 'error';

export type ApklisAdsErrorCode =
  | 'config'
  | 'storage'
  | 'catalog'
  | 'network'
  | 'timeout'
  | 'http'
  | 'invalid-response'
  | 'link'
  | 'unknown';

export interface ApklisAdsDiagnostic {
  code: ApklisAdsErrorCode;
  message: string;
}

export interface ApklisAdsContextValue {
  status: ApklisAdsStatus;
  appCount: number;
  currentAd: PromotedApp | null;
  lastError: ApklisAdsDiagnostic | null;
  showNow(options?: { ignoreLimits?: boolean }): Promise<boolean>;
  dismissAd(): void;
  refreshCatalog(): Promise<boolean>;
}

export interface ApklisAdsProviderProps {
  config: ApklisAdsConfig | null;
  children: ReactNode;
  onDiagnostic?: (diagnostic: ApklisAdsDiagnostic) => void;
}

export interface ApklisAdsEnvSource {
  enabled?: string;
  developer?: string;
  catalogUrlTemplate?: string;
  appUrlTemplate?: string;
  databaseName?: string;
  currentAppPackage?: string;
  placement?: string;
  allowPackages?: string;
  excludePackages?: string;
  allowedIconHosts?: string;
  themeBackground?: string;
  themeTitle?: string;
  themeSubtitle?: string;
  themeBorder?: string;
  cornerRadius?: string;
  initialDelayMs?: string;
  intervalMs?: string;
  visibleMs?: string;
  cooldownMs?: string;
  requestTimeoutMs?: string;
  catalogRefreshIntervalMs?: string;
  maxPerSession?: string;
  maxPerDay?: string;
  maxPages?: string;
  subtitleTemplate?: string;
  closeLabel?: string;
}
