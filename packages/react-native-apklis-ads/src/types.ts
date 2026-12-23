import type { ReactNode } from 'react';

export type ApklisAdsPlacement = 'top' | 'bottom' | 'modal';

export interface ApklisAdsTheme {
  background: string;
  title: string;
  subtitle: string;
  accent: string;
  accentText: string;
  border: string;
  backdrop: string;
}

export interface ApklisAdsTiming {
  initialDelayMs: number;
  intervalMs: number;
  visibleMs: number;
  cooldownMs: number;
  requestTimeoutMs: number;
  cacheTtlMs: number;
  cacheMaxStaleMs: number;
  maxPerSession: number;
  maxPerDay: number;
}

export interface ApklisAdsCopy {
  subtitleTemplate: string;
  actionLabel: string;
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
  themeAccent?: string;
  themeAccentText?: string;
  themeBorder?: string;
  themeBackdrop?: string;
  cornerRadius?: string;
  initialDelayMs?: string;
  intervalMs?: string;
  visibleMs?: string;
  cooldownMs?: string;
  requestTimeoutMs?: string;
  cacheTtlMs?: string;
  cacheMaxStaleMs?: string;
  maxPerSession?: string;
  maxPerDay?: string;
  maxPages?: string;
  subtitleTemplate?: string;
  actionLabel?: string;
  closeLabel?: string;
}
