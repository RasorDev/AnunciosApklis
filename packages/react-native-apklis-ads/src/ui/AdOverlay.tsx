import { useContext, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import type { EdgeInsets } from 'react-native-safe-area-context';

import type { ApklisAdsConfig, PromotedApp } from '../types';
import { expandTemplate } from '../utils/template';

const ZERO_INSETS: EdgeInsets = { top: 0, right: 0, bottom: 0, left: 0 };

interface AdOverlayProps {
  app: PromotedApp;
  config: ApklisAdsConfig;
  onOpenApp: () => void;
  onDismiss: () => void;
}

interface AdIconProps {
  app: PromotedApp;
  size: number;
  config: ApklisAdsConfig;
}

function AdIcon({ app, size, config }: AdIconProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [app.iconUrl]);

  const radius = Math.min(16, Math.max(8, Math.round(config.cornerRadius * 0.45)));
  const initial = app.name.trim().slice(0, 1).toUpperCase() || 'A';

  if (!app.iconUrl || failed) {
    return (
      <View
        accessible={false}
        importantForAccessibility="no"
        style={[
          styles.iconFallback,
          {
            width: size,
            height: size,
            borderRadius: radius,
            backgroundColor: config.theme.border,
          },
        ]}
      >
        <Text
          style={[
            styles.iconInitial,
            { color: config.theme.title, fontSize: Math.round(size * 0.42) },
          ]}
        >
          {initial}
        </Text>
      </View>
    );
  }

  return (
    <Image
      accessible={false}
      importantForAccessibility="no"
      source={{ uri: app.iconUrl }}
      onError={() => setFailed(true)}
      resizeMode="cover"
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: config.theme.border,
      }}
    />
  );
}

export function AdOverlay({ app, config, onOpenApp, onDismiss }: AdOverlayProps) {
  const insets = useContext(SafeAreaInsetsContext) ?? ZERO_INSETS;
  const appearance = useRef(new Animated.Value(0)).current;
  const subtitle = expandTemplate(config.copy.subtitleTemplate, {
    developer: config.developer,
    name: app.name,
  });
  const isModal = config.placement === 'modal';
  const isTop = config.placement === 'top';

  useEffect(() => {
    appearance.setValue(0);

    const animation = Animated.timing(appearance, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    });
    animation.start();

    return () => {
      animation.stop();
    };
  }, [app.packageName, appearance]);

  const animatedStyle = isModal
    ? {
        opacity: appearance,
        transform: [
          {
            scale: appearance.interpolate({
              inputRange: [0, 1],
              outputRange: [0.96, 1],
            }),
          },
        ],
      }
    : {
        opacity: appearance,
        transform: [
          {
            translateY: appearance.interpolate({
              inputRange: [0, 1],
              outputRange: [isTop ? -12 : 12, 0],
            }),
          },
        ],
      };

  const cardBorder = {
    backgroundColor: config.theme.background,
    borderColor: config.theme.border,
    borderRadius: config.cornerRadius,
  };

  const actionButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${config.copy.actionLabel}: ${app.name}`}
      onPress={onOpenApp}
      style={({ pressed }) => [
        styles.actionButton,
        isModal ? styles.actionButtonModal : styles.actionButtonSnackbar,
        {
          backgroundColor: config.theme.accent,
          borderRadius: Math.min(config.cornerRadius, 24),
          opacity: pressed ? 0.82 : 1,
        },
      ]}
    >
      <Text
        numberOfLines={1}
        style={[styles.actionText, { color: config.theme.accentText }]}
      >
        {config.copy.actionLabel}
      </Text>
    </Pressable>
  );

  const closeButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={config.copy.closeLabel}
      onPress={onDismiss}
      hitSlop={4}
      style={({ pressed }) => [
        styles.closeButton,
        {
          borderColor: config.theme.border,
          backgroundColor: config.theme.background,
          opacity: pressed ? 0.65 : 1,
        },
      ]}
    >
      <Text style={[styles.closeIcon, { color: config.theme.title }]}>×</Text>
    </Pressable>
  );

  if (isModal) {
    return (
      <Modal
        visible
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={onDismiss}
      >
        <View
          style={[
            styles.modalRoot,
            {
              paddingTop: insets.top + 20,
              paddingBottom: insets.bottom + 20,
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={config.copy.closeLabel}
            onPress={onDismiss}
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: config.theme.backdrop },
            ]}
          />
          <Animated.View
            accessibilityLiveRegion="polite"
            style={[
              styles.modalCard,
              cardBorder,
              animatedStyle,
              {
                shadowColor: config.theme.title,
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <AdIcon app={app} size={64} config={config} />
              <View style={styles.modalText}>
                <Text
                  numberOfLines={3}
                  style={[styles.title, { color: config.theme.title }]}
                >
                  {app.name}
                </Text>
                <Text
                  numberOfLines={3}
                  style={[styles.subtitle, { color: config.theme.subtitle }]}
                >
                  {subtitle}
                </Text>
              </View>
            </View>
            <View style={styles.modalActions}>{actionButton}</View>
            <View style={styles.modalClose}>{closeButton}</View>
          </Animated.View>
        </View>
      </Modal>
    );
  }

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.snackbarHost,
        isTop ? { top: insets.top + 12 } : { bottom: insets.bottom + 12 },
      ]}
    >
      <Animated.View
        accessibilityLiveRegion="polite"
        style={[
          styles.snackbarCard,
          cardBorder,
          animatedStyle,
          { shadowColor: config.theme.title },
        ]}
      >
        <View style={styles.snackbarRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${config.copy.actionLabel}: ${app.name}`}
            onPress={onOpenApp}
            style={({ pressed }) => [styles.appInfo, { opacity: pressed ? 0.75 : 1 }]}
          >
            <AdIcon app={app} size={44} config={config} />
            <View style={styles.appText}>
              <Text
                numberOfLines={1}
                style={[styles.title, { color: config.theme.title }]}
              >
                {app.name}
              </Text>
              <Text
                numberOfLines={2}
                style={[styles.subtitle, { color: config.theme.subtitle }]}
              >
                {subtitle}
              </Text>
            </View>
          </Pressable>
          {closeButton}
        </View>
        <View style={styles.snackbarActions}>{actionButton}</View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  snackbarHost: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 1000,
  },
  snackbarCard: {
    borderWidth: 1,
    padding: 12,
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 10,
  },
  snackbarRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  snackbarActions: {
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  appInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
  },
  appText: {
    flex: 1,
    gap: 2,
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    borderWidth: 1,
    padding: 20,
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingRight: 34,
  },
  modalText: {
    flex: 1,
    gap: 4,
  },
  modalActions: {
    marginTop: 20,
  },
  modalClose: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  actionButton: {
    minHeight: 44,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonSnackbar: {
    alignSelf: 'flex-start',
  },
  actionButtonModal: {
    alignSelf: 'stretch',
  },
  actionText: {
    fontSize: 14,
    fontWeight: '700',
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: {
    fontSize: 24,
    lineHeight: 26,
    fontWeight: '500',
  },
  iconFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconInitial: {
    fontWeight: '800',
  },
});
