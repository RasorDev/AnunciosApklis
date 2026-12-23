import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Linking, StyleSheet, View } from 'react-native';
import type { AppStateStatus } from 'react-native';
import {
  SafeAreaInsetsContext,
  SafeAreaProvider,
  initialWindowMetrics,
} from 'react-native-safe-area-context';

import { CatalogFetchError, fetchDeveloperCatalog } from '../catalog/fetchDeveloperCatalog';
import { filterAppsForConfig, selectNextApp } from '../engine/filters';
import {
  canShowAd,
  computeNextDelayMs,
  getLocalDayKey,
} from '../engine/scheduling';
import type { AdCloseReason } from '../engine/scheduling';
import { createSqliteAdStore } from '../storage/SqliteAdStore';
import type { AdStore } from '../storage/types';
import type {
  ApklisAdsContextValue,
  ApklisAdsDiagnostic,
  ApklisAdsProviderProps,
  ApklisAdsStatus,
  PromotedApp,
} from '../types';
import { buildAppUrl } from '../utils/template';
import { AdOverlay } from './AdOverlay';

type AttemptMode = 'auto' | 'manual';

const REFRESH_RETRY_MS = 5 * 60 * 1000;

function currentAppState(): AppStateStatus {
  return (AppState.currentState ?? 'active') as AppStateStatus;
}

const ApklisAdsContext = createContext<ApklisAdsContextValue | undefined>(
  undefined,
);

function catalogFailure(error: unknown): ApklisAdsDiagnostic {
  if (error instanceof CatalogFetchError) {
    return { code: error.code, message: error.message };
  }

  return {
    code: 'catalog',
    message: 'No se pudo actualizar el catálogo de Apklis.',
  };
}

export function ApklisAdsProvider({
  config,
  children,
  onDiagnostic,
}: ApklisAdsProviderProps) {
  const parentInsets = useContext(SafeAreaInsetsContext);
  const [status, setStatus] = useState<ApklisAdsStatus>(
    config ? 'loading' : 'disabled',
  );
  const [appCount, setAppCount] = useState(0);
  const [currentAd, setCurrentAd] = useState<PromotedApp | null>(null);
  const [lastError, setLastError] = useState<ApklisAdsDiagnostic | null>(null);

  const configRef = useRef(config);
  configRef.current = config;
  const onDiagnosticRef = useRef(onDiagnostic);
  onDiagnosticRef.current = onDiagnostic;

  const mountedRef = useRef(true);
  const storeRef = useRef<AdStore | null>(null);
  const appsRef = useRef<PromotedApp[]>([]);
  const currentAdRef = useRef<PromotedApp | null>(null);
  const lastShownRef = useRef<string | null>(null);
  const sessionCountRef = useRef(0);
  const dailyCountRef = useRef(0);
  const dayKeyRef = useRef(getLocalDayKey(new Date()));
  const cacheFetchedAtRef = useRef<number | null>(null);
  const appStateRef = useRef<AppStateStatus>(currentAppState());
  const showLockRef = useRef(false);
  const generationRef = useRef(0);

  const nextDueAtRef = useRef<number | null>(null);
  const attemptTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshPromiseRef = useRef<Promise<boolean> | null>(null);

  const attemptShowRef = useRef<
    ((mode: AttemptMode, ignoreLimits?: boolean) => Promise<boolean>) | null
  >(null);
  const refreshRef = useRef<(() => Promise<boolean>) | null>(null);

  const clearAttemptTimer = useCallback(() => {
    if (attemptTimerRef.current !== null) {
      clearTimeout(attemptTimerRef.current);
      attemptTimerRef.current = null;
    }
  }, []);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const clearRefreshTimer = useCallback(() => {
    if (refreshTimerRef.current !== null) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
  }, []);

  const cancelScheduledAttempt = useCallback(() => {
    clearAttemptTimer();
    nextDueAtRef.current = null;
  }, [clearAttemptTimer]);

  const reportDiagnostic = useCallback((diagnostic: ApklisAdsDiagnostic) => {
    if (!mountedRef.current) {
      return;
    }

    setLastError(diagnostic);
    onDiagnosticRef.current?.(diagnostic);
  }, []);

  const scheduleAttempt = useCallback(
    (delayMs: number) => {
      if (!configRef.current || !mountedRef.current || currentAdRef.current) {
        return;
      }

      clearAttemptTimer();

      const delay = Math.max(0, delayMs);
      nextDueAtRef.current = Date.now() + delay;
      attemptTimerRef.current = setTimeout(() => {
        attemptTimerRef.current = null;
        void attemptShowRef.current?.('auto');
      }, delay);
    },
    [clearAttemptTimer],
  );

  const closeAd = useCallback(
    (reason: AdCloseReason) => {
      const ad = currentAdRef.current;
      const cfg = configRef.current;

      if (!ad || !cfg) {
        return;
      }

      clearHideTimer();
      currentAdRef.current = null;
      setCurrentAd(null);

      if (reason === 'background') {
        nextDueAtRef.current = null;
        return;
      }

      const delay = computeNextDelayMs(reason, cfg.timing);

      if (appStateRef.current === 'active' && mountedRef.current) {
        scheduleAttempt(delay);
      } else {
        nextDueAtRef.current = Date.now() + delay;
      }
    },
    [clearHideTimer, scheduleAttempt],
  );

  const attemptShow = useCallback(
    async (mode: AttemptMode, ignoreLimits = false): Promise<boolean> => {
      const cfg = configRef.current;
      const isAuto = mode === 'auto';

      if (!cfg || !mountedRef.current) {
        return false;
      }

      if (appStateRef.current !== 'active') {
        if (isAuto) {
          cancelScheduledAttempt();
        }
        return false;
      }

      if (currentAdRef.current || showLockRef.current) {
        if (isAuto) {
          cancelScheduledAttempt();
        }
        return false;
      }

      if (isAuto) {
        const due = nextDueAtRef.current;

        if (due !== null && Date.now() + 50 < due) {
          scheduleAttempt(due - Date.now());
          return false;
        }
      }

      showLockRef.current = true;

      try {
        const today = getLocalDayKey(new Date());

        if (today !== dayKeyRef.current) {
          dayKeyRef.current = today;

          try {
            dailyCountRef.current =
              (await storeRef.current?.getDailyImpressions(today)) ?? 0;
          } catch {
            dailyCountRef.current = 0;
            reportDiagnostic({
              code: 'storage',
              message: 'No se pudieron leer los contadores locales del anuncio.',
            });
          }
        }

        if (
          !mountedRef.current ||
          appStateRef.current !== 'active' ||
          currentAdRef.current
        ) {
          if (isAuto) {
            cancelScheduledAttempt();
          }
          return false;
        }

        const fetchedAt = cacheFetchedAtRef.current;

        if (
          fetchedAt === null ||
          Date.now() - fetchedAt > cfg.timing.cacheMaxStaleMs
        ) {
          if (isAuto) {
            cancelScheduledAttempt();
          }
          void refreshRef.current?.();
          return false;
        }

        const candidates = filterAppsForConfig(appsRef.current, cfg);

        if (candidates.length === 0) {
          if (isAuto) {
            cancelScheduledAttempt();
          }
          return false;
        }

        if (
          !canShowAd({
            sessionCount: sessionCountRef.current,
            dailyCount: dailyCountRef.current,
            maxPerSession: cfg.timing.maxPerSession,
            maxPerDay: cfg.timing.maxPerDay,
            ignoreLimits,
          })
        ) {
          if (isAuto) {
            cancelScheduledAttempt();
          }
          return false;
        }

        const app = selectNextApp(candidates, lastShownRef.current);

        if (!app) {
          if (isAuto) {
            cancelScheduledAttempt();
          }
          return false;
        }

        cancelScheduledAttempt();
        clearHideTimer();

        sessionCountRef.current += 1;
        dailyCountRef.current += 1;
        lastShownRef.current = app.packageName;
        currentAdRef.current = app;
        setCurrentAd(app);

        if (cfg.placement !== 'modal') {
          hideTimerRef.current = setTimeout(() => {
            hideTimerRef.current = null;
            closeAd('timeout');
          }, cfg.timing.visibleMs);
        }

        const store = storeRef.current;

        if (store) {
          void store
            .recordImpression(dayKeyRef.current, app.packageName)
            .catch(() => {
              reportDiagnostic({
                code: 'storage',
                message:
                  'No se pudieron guardar los contadores locales del anuncio.',
              });
            });
        }

        return true;
      } finally {
        showLockRef.current = false;
      }
    },
    [
      cancelScheduledAttempt,
      clearHideTimer,
      closeAd,
      reportDiagnostic,
      scheduleAttempt,
    ],
  );

  const scheduleRefresh = useCallback(
    (delayMs: number) => {
      if (!configRef.current || !mountedRef.current) {
        return;
      }

      clearRefreshTimer();
      refreshTimerRef.current = setTimeout(() => {
        refreshTimerRef.current = null;

        if (appStateRef.current === 'active') {
          void refreshRef.current?.();
        }
      }, Math.max(0, delayMs));
    },
    [clearRefreshTimer],
  );

  const refreshCatalog = useCallback((): Promise<boolean> => {
    const cfg = configRef.current;
    const store = storeRef.current;

    if (!cfg || !mountedRef.current || !store) {
      return Promise.resolve(false);
    }

    const inFlight = refreshPromiseRef.current;

    if (inFlight) {
      return inFlight;
    }

    const generation = generationRef.current;

    const run = (async (): Promise<boolean> => {
      try {
        const newApps = await fetchDeveloperCatalog(cfg);

        if (!mountedRef.current || generationRef.current !== generation) {
          return false;
        }

        const fetchedAt = Date.now();
        await store.replaceCatalog(cfg.developer, newApps, fetchedAt);

        if (!mountedRef.current || generationRef.current !== generation) {
          return false;
        }

        appsRef.current = newApps;
        cacheFetchedAtRef.current = fetchedAt;
        setAppCount(newApps.length);
        setLastError(null);
        setStatus('ready');
        scheduleRefresh(cfg.timing.cacheTtlMs);

        const candidates = filterAppsForConfig(newApps, cfg);

        if (candidates.length === 0) {
          cancelScheduledAttempt();

          if (currentAdRef.current) {
            closeAd('catalog');
          }
        } else if (
          appStateRef.current === 'active' &&
          !currentAdRef.current &&
          nextDueAtRef.current === null
        ) {
          scheduleAttempt(cfg.timing.initialDelayMs);
        }

        return true;
      } catch (error) {
        if (mountedRef.current && generationRef.current === generation) {
          reportDiagnostic(catalogFailure(error));

          if (appsRef.current.length === 0) {
            setStatus('error');
          }

          scheduleRefresh(Math.min(cfg.timing.cacheTtlMs, REFRESH_RETRY_MS));
        }

        return false;
      }
    })();

    refreshPromiseRef.current = run;
    void run.finally(() => {
      if (refreshPromiseRef.current === run) {
        refreshPromiseRef.current = null;
      }
    });

    return run;
  }, [
    cancelScheduledAttempt,
    closeAd,
    reportDiagnostic,
    scheduleAttempt,
    scheduleRefresh,
  ]);

  const showNow = useCallback(
    async (options?: { ignoreLimits?: boolean }): Promise<boolean> => {
      return (
        (await attemptShowRef.current?.(
          'manual',
          options?.ignoreLimits ?? false,
        )) ?? false
      );
    },
    [],
  );

  const dismissAd = useCallback(() => {
    closeAd('dismissed');
  }, [closeAd]);

  const openCurrentAd = useCallback(() => {
    const cfg = configRef.current;
    const app = currentAdRef.current;

    if (!cfg || !app) {
      return;
    }

    const url = buildAppUrl(cfg.appUrlTemplate, app.packageName);
    closeAd('action');

    void Linking.openURL(url).catch(() => {
      reportDiagnostic({
        code: 'link',
        message: 'No se pudo abrir la ficha de la aplicación en Apklis.',
      });
    });
  }, [closeAd, reportDiagnostic]);

  useEffect(() => {
    attemptShowRef.current = attemptShow;
    refreshRef.current = refreshCatalog;
  }, [attemptShow, refreshCatalog]);

  const placement = config?.placement;
  const configKey = config
    ? [config.developer, config.databaseName, config.catalogUrlTemplate].join(
        '\u0000',
      )
    : 'disabled';

  useEffect(() => {
    if (!placement || !currentAdRef.current) {
      return;
    }

    const cfg = configRef.current;

    if (!cfg) {
      return;
    }

    clearHideTimer();

    if (placement !== 'modal') {
      hideTimerRef.current = setTimeout(() => {
        hideTimerRef.current = null;
        closeAd('timeout');
      }, cfg.timing.visibleMs);
    }
  }, [clearHideTimer, closeAd, placement]);

  useEffect(() => {
    mountedRef.current = true;
    generationRef.current += 1;
    appStateRef.current = currentAppState();

    clearAttemptTimer();
    clearHideTimer();
    clearRefreshTimer();
    nextDueAtRef.current = null;
    currentAdRef.current = null;
    setCurrentAd(null);
    appsRef.current = [];
    setAppCount(0);
    cacheFetchedAtRef.current = null;
    lastShownRef.current = null;
    sessionCountRef.current = 0;
    dailyCountRef.current = 0;
    dayKeyRef.current = getLocalDayKey(new Date());
    showLockRef.current = false;
    refreshPromiseRef.current = null;
    setLastError(null);

    const cfg = configRef.current;

    if (!cfg) {
      storeRef.current = null;
      setStatus('disabled');
      return () => {
        mountedRef.current = false;
        clearAttemptTimer();
        clearHideTimer();
        clearRefreshTimer();
      };
    }

    setStatus('loading');
    const store = createSqliteAdStore(cfg.databaseName);
    storeRef.current = store;

    let cancelled = false;
    let subscription: { remove(): void } | null = null;

    const handleAppStateChange = (nextState: AppStateStatus) => {
      if (cancelled) {
        return;
      }

      const previous = appStateRef.current;
      appStateRef.current = nextState;

      if (nextState !== 'active') {
        clearAttemptTimer();
        nextDueAtRef.current = null;

        if (currentAdRef.current) {
          closeAd('background');
        }
        return;
      }

      if (previous === 'active') {
        return;
      }

      void (async () => {
        const activeCfg = configRef.current;

        if (!activeCfg || cancelled || !mountedRef.current) {
          return;
        }

        const now = Date.now();
        const fetchedAt = cacheFetchedAtRef.current;

        if (
          fetchedAt === null ||
          now - fetchedAt >= activeCfg.timing.cacheTtlMs
        ) {
          void refreshRef.current?.();
        }

        const today = getLocalDayKey(new Date());
        const dayChanged = today !== dayKeyRef.current;

        if (dayChanged) {
          dayKeyRef.current = today;

          try {
            dailyCountRef.current =
              (await store.getDailyImpressions(today)) ?? 0;
          } catch {
            dailyCountRef.current = 0;
            reportDiagnostic({
              code: 'storage',
              message:
                'No se pudieron leer los contadores locales del anuncio.',
            });
          }
        }

        if (
          cancelled ||
          !mountedRef.current ||
          appStateRef.current !== 'active' ||
          currentAdRef.current
        ) {
          return;
        }

        const candidates = filterAppsForConfig(appsRef.current, activeCfg);

        if (candidates.length === 0) {
          return;
        }

        const base = nextDueAtRef.current ?? now;
        const target = Math.max(
          base,
          Date.now() + activeCfg.timing.initialDelayMs,
        );
        scheduleAttempt(target - Date.now());
      })();
    };

    subscription = AppState.addEventListener('change', handleAppStateChange);

    void (async () => {
      try {
        const today = getLocalDayKey(new Date());
        const [cache, lastShown, dailyImpressions] = await Promise.all([
          store.getCatalog(),
          store.getLastShownPackage(),
          store.getDailyImpressions(today),
        ]);

        if (cancelled || !mountedRef.current) {
          return;
        }

        lastShownRef.current = lastShown;
        dayKeyRef.current = today;
        dailyCountRef.current = dailyImpressions;

        const now = Date.now();
        const matchingCache =
          cache && cache.developer === cfg.developer ? cache : null;
        const usableCache =
          matchingCache &&
          now - matchingCache.fetchedAt <= cfg.timing.cacheMaxStaleMs
            ? matchingCache
            : null;

        if (usableCache) {
          appsRef.current = usableCache.apps;
          cacheFetchedAtRef.current = usableCache.fetchedAt;
          setAppCount(usableCache.apps.length);
          setStatus('ready');

          if (filterAppsForConfig(usableCache.apps, cfg).length > 0) {
            scheduleAttempt(cfg.timing.initialDelayMs);
          }
        }

        const needsRefresh =
          !matchingCache ||
          now - matchingCache.fetchedAt >= cfg.timing.cacheTtlMs;

        if (needsRefresh) {
          void refreshCatalog();
        }
      } catch {
        if (cancelled || !mountedRef.current) {
          return;
        }

        reportDiagnostic({
          code: 'storage',
          message: 'No se pudo abrir la base de datos local de anuncios.',
        });
        setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
      mountedRef.current = false;
      generationRef.current += 1;
      subscription?.remove();
      clearAttemptTimer();
      clearHideTimer();
      clearRefreshTimer();
      nextDueAtRef.current = null;
      showLockRef.current = false;
      refreshPromiseRef.current = null;
      storeRef.current = null;
    };
  }, [
    clearAttemptTimer,
    clearHideTimer,
    clearRefreshTimer,
    closeAd,
    configKey,
    refreshCatalog,
    reportDiagnostic,
    scheduleAttempt,
  ]);

  const contextValue = useMemo<ApklisAdsContextValue>(
    () => ({
      status,
      appCount,
      currentAd,
      lastError,
      showNow,
      dismissAd,
      refreshCatalog,
    }),
    [
      appCount,
      currentAd,
      dismissAd,
      lastError,
      refreshCatalog,
      showNow,
      status,
    ],
  );

  const content = (
    <ApklisAdsContext.Provider value={contextValue}>
      <View style={styles.root}>
        {children}
        {config && currentAd ? (
          <AdOverlay
            key={`${currentAd.packageName}:${config.placement}`}
            app={currentAd}
            config={config}
            onOpenApp={openCurrentAd}
            onDismiss={dismissAd}
          />
        ) : null}
      </View>
    </ApklisAdsContext.Provider>
  );

  if (parentInsets) {
    return content;
  }

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics} style={styles.root}>
      {content}
    </SafeAreaProvider>
  );
}

export function useApklisAds(): ApklisAdsContextValue {
  const context = useContext(ApklisAdsContext);

  if (!context) {
    throw new Error(
      'useApklisAds debe usarse dentro de ApklisAdsProvider.',
    );
  }

  return context;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
