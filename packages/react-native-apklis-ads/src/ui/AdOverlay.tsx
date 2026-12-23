import { useContext, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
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

  const animatedStyle = {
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Abrir ${app.name} en Apklis`}
          accessibilityHint={subtitle}
          onPress={onOpenApp}
          style={({ pressed }) => [
            styles.cardPress,
            { borderRadius: config.cornerRadius },
            pressed && styles.pressed,
          ]}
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
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 10,
  },
  cardPress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 68,
    padding: 12,
    paddingRight: 60,
  },
  pressed: {
    opacity: 0.72,
  },
  appText: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  closeButton: {
    position: 'absolute',
    top: 10,
    right: 10,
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
