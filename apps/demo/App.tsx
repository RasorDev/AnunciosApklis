import Constants from 'expo-constants';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ApklisAdsConfigError,
  ApklisAdsProvider,
  createConfigFromEnv,
  useApklisAds,
} from 'react-native-apklis-ads';
import type {
  ApklisAdsConfig,
  ApklisAdsDiagnostic,
  ApklisAdsPlacement,
} from 'react-native-apklis-ads';
import {
  SafeAreaProvider,
  SafeAreaView,
  initialWindowMetrics,
} from 'react-native-safe-area-context';

import { apklisAdsEnv } from './src/env';

type ParsedConfig =
  | { base: ApklisAdsConfig; error: null }
  | { base: null; error: string | null };

function parseDemoConfig(): ParsedConfig {
  try {
    return { base: createConfigFromEnv(apklisAdsEnv), error: null };
  } catch (error) {
    return {
      base: null,
      error:
        error instanceof ApklisAdsConfigError
          ? error.message
          : 'No se pudo interpretar la configuración de la demo.',
    };
  }
}

const PARSED_CONFIG = parseDemoConfig();

const PLACEMENTS: ReadonlyArray<{ value: ApklisAdsPlacement; label: string }> = [
  { value: 'top', label: 'Arriba (top)' },
  { value: 'bottom', label: 'Abajo (bottom)' },
];

const STATUS_LABELS: Record<string, string> = {
  disabled: 'Desactivado',
  loading: 'Cargando catálogo…',
  ready: 'Listo',
  error: 'Error',
};

interface DemoHomeProps {
  error: string | null;
  placement: ApklisAdsPlacement;
  onChangePlacement: (placement: ApklisAdsPlacement) => void;
  diagnostics: ApklisAdsDiagnostic[];
}

function DemoHome({
  error,
  placement,
  onChangePlacement,
  diagnostics,
}: DemoHomeProps) {
  const {
    status,
    appCount,
    currentAd,
    lastError,
    showNow,
    dismissAd,
    refreshCatalog,
  } = useApklisAds();
  const [notice, setNotice] = useState<string | null>(null);
  const base = PARSED_CONFIG.base;

  const handleShowNow = useCallback(async () => {
    const shown = await showNow();

    if (!shown) {
      setNotice(
        'No se mostró: puede que el anuncio actual siga visible, no haya catálogo o se alcanzó el límite.',
      );
    }
  }, [showNow]);

  const handleForceShow = useCallback(async () => {
    const shown = await showNow({ ignoreLimits: true });

    if (!shown) {
      setNotice('No se mostró: el anuncio actual sigue visible o no hay apps candidatas.');
    }
  }, [showNow]);

  const handleRefresh = useCallback(async () => {
    setNotice('Actualizando catálogo…');
    const ok = await refreshCatalog();
    setNotice(
      ok
        ? 'Catálogo actualizado y guardado en SQLite.'
        : 'No se pudo actualizar el catálogo; se conserva la caché anterior.',
    );
  }, [refreshCatalog]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.hero}>
          <Text style={styles.kicker}>React Native · SQLite · Expo Go</Text>
          <Text style={styles.heading}>Anuncios Apklis</Text>
          <Text style={styles.lead}>
            Demo de la librería que promociona las apps de un desarrollador de
            Apklis sin salir de la app anfitriona. Toca el anuncio para abrir
            su ficha en Apklis; solo tiene botón de cerrar y no hay flujo de
            compra.
          </Text>
          <Text style={styles.sdk}>
            Expo SDK {Constants.expoConfig?.sdkVersion ?? 'desconocido'}
          </Text>
        </View>

        {error ? (
          <View style={[styles.card, styles.errorCard]}>
            <Text style={styles.cardTitle}>Configuración inválida</Text>
            <Text style={styles.errorText}>{error}</Text>
            <Text style={styles.helpText}>
              Revisa apps/demo/.env y reinicia Expo con caché limpia
              (npm run start -w demo -- --clear).
            </Text>
          </View>
        ) : null}

        {!error && !base ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Anuncios desactivados</Text>
            <Text style={styles.bodyText}>
              EXPO_PUBLIC_APKLIS_ADS_ENABLED es false. Cambia el valor a true en
              apps/demo/.env para activar la demo.
            </Text>
          </View>
        ) : null}

        {!error && base ? (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Estado</Text>
              <View style={styles.statusRow}>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: status === 'ready' ? '#16A34A' : '#F59E0B' },
                  ]}
                />
                <Text style={styles.statusText}>
                  {STATUS_LABELS[status] ?? status}
                </Text>
              </View>
              <View style={styles.metaGrid}>
                <View style={styles.metaItem}>
                  <Text style={styles.metaLabel}>Desarrollador</Text>
                  <Text style={styles.metaValue}>{base.developer}</Text>
                </View>
                <View style={styles.metaItem}>
                  <Text style={styles.metaLabel}>Apps en catálogo</Text>
                  <Text style={styles.metaValue}>{appCount}</Text>
                </View>
                <View style={styles.metaItem}>
                  <Text style={styles.metaLabel}>Base SQLite</Text>
                  <Text style={styles.metaValue}>{base.databaseName}</Text>
                </View>
                <View style={styles.metaItem}>
                  <Text style={styles.metaLabel}>Anuncio visible</Text>
                  <Text style={styles.metaValue}>
                    {currentAd ? currentAd.name : 'Ninguno'}
                  </Text>
                </View>
              </View>
              {lastError ? (
                <Text style={styles.diagnosticInline}>
                  Último aviso: {lastError.message}
                </Text>
              ) : null}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Posición del anuncio</Text>
              <Text style={styles.bodyText}>
                Elige dónde se muestra el anuncio. Los cambios se aplican al
                instante en la demo.
              </Text>
              <View style={styles.segmented}>
                {PLACEMENTS.map((option) => {
                  const selected = placement === option.value;

                  return (
                    <Pressable
                      key={option.value}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => onChangePlacement(option.value)}
                      style={({ pressed }) => [
                        styles.segment,
                        selected && styles.segmentSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          selected && styles.segmentTextSelected,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Controles de prueba</Text>
              <View style={styles.actions}>
                <Pressable
                  accessibilityRole="button"
                  disabled={status !== 'ready' || !currentAd}
                  onPress={() => void dismissAd()}
                  style={({ pressed }) => [
                    styles.button,
                    styles.buttonSecondary,
                    (status !== 'ready' || !currentAd) && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.buttonSecondaryText}>Cerrar anuncio</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={status !== 'ready'}
                  onPress={() => void handleShowNow()}
                  style={({ pressed }) => [
                    styles.button,
                    styles.buttonPrimary,
                    status !== 'ready' && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.buttonPrimaryText}>Mostrar ahora</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={status !== 'ready'}
                  onPress={() => void handleForceShow()}
                  style={({ pressed }) => [
                    styles.button,
                    styles.buttonSecondary,
                    status !== 'ready' && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.buttonSecondaryText}>Forzar sin límites</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void handleRefresh()}
                  style={({ pressed }) => [
                    styles.button,
                    styles.buttonSecondary,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.buttonSecondaryText}>Actualizar catálogo</Text>
                </Pressable>
              </View>
              {notice ? <Text style={styles.notice}>{notice}</Text> : null}
              <Text style={styles.helpText}>
                La demo permite cerrar el anuncio y forzarlo para probar la UI;
                en una app real basta con el provider. «Forzar sin límites»
                ignora maxPerSession y maxPerDay y no se recomienda en
                producción. Tocar la tarjeta (fuera de la ×) abre la ficha en
                Apklis.
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Configuración efectiva</Text>
              <Text style={styles.monoText}>placement: {placement}</Text>
              <Text style={styles.monoText}>
                initialDelayMs: {base.timing.initialDelayMs} · intervalMs:{' '}
                {base.timing.intervalMs} · visibleMs: {base.timing.visibleMs}
              </Text>
              <Text style={styles.monoText}>
                cooldownMs: {base.timing.cooldownMs} · catálogo cada{' '}
                {base.timing.catalogRefreshIntervalMs} ms al abrir la app
              </Text>
              <Text style={styles.monoText}>
                maxPerSession: {base.timing.maxPerSession} · maxPerDay:{' '}
                {base.timing.maxPerDay}
              </Text>
              <Text style={styles.monoText}>
                allowPackages: {base.allowPackages.join(', ') || '(todas)'} ·
                excludePackages: {base.excludePackages.join(', ') || '(ninguna)'}
              </Text>
              <Text style={styles.monoText}>
                app anfitriona excluida:{' '}
                {base.currentAppPackage ?? '(no configurada)'}
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Diagnóstico</Text>
              {diagnostics.length === 0 ? (
                <Text style={styles.bodyText}>
                  Sin avisos por ahora. Si la red falla o el catálogo responde
                  algo inesperado, el detalle aparece aquí.
                </Text>
              ) : (
                diagnostics.map((diagnostic, index) => (
                  <View key={`${diagnostic.code}-${index}`} style={styles.logRow}>
                    <Text style={styles.logCode}>{diagnostic.code}</Text>
                    <Text style={styles.logMessage}>{diagnostic.message}</Text>
                  </View>
                ))
              )}
            </View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

export default function App() {
  const [placement, setPlacement] = useState<ApklisAdsPlacement>(
    PARSED_CONFIG.base?.placement ?? 'bottom',
  );
  const [diagnostics, setDiagnostics] = useState<ApklisAdsDiagnostic[]>([]);

  const config = useMemo<ApklisAdsConfig | null>(
    () =>
      PARSED_CONFIG.base
        ? { ...PARSED_CONFIG.base, placement }
        : null,
    [placement],
  );

  const handleDiagnostic = useCallback((diagnostic: ApklisAdsDiagnostic) => {
    setDiagnostics((previous) => [diagnostic, ...previous].slice(0, 5));
  }, []);

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <ApklisAdsProvider config={config} onDiagnostic={handleDiagnostic}>
        <DemoHome
          error={PARSED_CONFIG.error}
          placement={placement}
          onChangePlacement={setPlacement}
          diagnostics={diagnostics}
        />
      </ApklisAdsProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#EEF2F7',
  },
  content: {
    padding: 18,
    paddingBottom: 40,
    gap: 14,
  },
  hero: {
    backgroundColor: '#0F172A',
    borderRadius: 22,
    padding: 22,
    gap: 8,
  },
  kicker: {
    color: '#93C5FD',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '800',
  },
  lead: {
    color: '#CBD5E1',
    fontSize: 14,
    lineHeight: 21,
  },
  sdk: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 4,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 18,
    gap: 10,
  },
  errorCard: {
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
  },
  cardTitle: {
    color: '#0F172A',
    fontSize: 17,
    fontWeight: '700',
  },
  bodyText: {
    color: '#475569',
    fontSize: 14,
    lineHeight: 20,
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 13,
    lineHeight: 19,
  },
  helpText: {
    color: '#64748B',
    fontSize: 12,
    lineHeight: 18,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  statusText: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '600',
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 4,
  },
  metaItem: {
    minWidth: '44%',
    flexGrow: 1,
  },
  metaLabel: {
    color: '#64748B',
    fontSize: 12,
    marginBottom: 2,
  },
  metaValue: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '600',
  },
  diagnosticInline: {
    color: '#B45309',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
  },
  segmented: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  segment: {
    flexGrow: 1,
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentSelected: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  segmentText: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '600',
  },
  segmentTextSelected: {
    color: '#FFFFFF',
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  button: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPrimary: {
    backgroundColor: '#2563EB',
  },
  buttonPrimaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  buttonSecondary: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  buttonSecondaryText: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.75,
  },
  notice: {
    color: '#1D4ED8',
    fontSize: 13,
    lineHeight: 19,
  },
  monoText: {
    color: '#334155',
    fontSize: 12,
    lineHeight: 18,
  },
  logRow: {
    gap: 2,
    borderLeftWidth: 3,
    borderLeftColor: '#F59E0B',
    paddingLeft: 10,
  },
  logCode: {
    color: '#B45309',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  logMessage: {
    color: '#334155',
    fontSize: 13,
    lineHeight: 19,
  },
});
