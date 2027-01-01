import { Image } from 'expo-image';
import { X } from 'lucide-react-native';
import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { Radii } from '../../constants/theme';
import { useTheme } from '../../hooks/use-theme';
import { resolveMediaUrl } from '../../services/api';
import { getInitials } from '../../utils/format';

export function SurfaceCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.backgroundElement, borderColor: colors.border },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'success';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useTheme();
  const bgMap = {
    primary: colors.primary,
    secondary: colors.cardLight,
    outline: 'transparent',
    danger: colors.danger,
    success: colors.success,
  };
  const textMap = {
    primary: '#ffffff',
    secondary: colors.text,
    outline: colors.text,
    danger: '#ffffff',
    success: '#ffffff',
  };
  const borderColor = variant === 'outline' ? colors.border : variant === 'secondary' ? colors.border : 'transparent';
  const height = size === 'sm' ? 36 : size === 'lg' ? 50 : 44;
  const fontSize = size === 'sm' ? 12.5 : size === 'lg' ? 15.5 : 14;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        {
          height,
          backgroundColor: bgMap[variant],
          borderColor,
          borderWidth: variant === 'outline' || variant === 'secondary' ? 1 : 0,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={textMap[variant]} />
      ) : (
        <>
          {icon}
          <Text style={[styles.btnText, { color: textMap[variant], fontSize }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function StatusBadge({
  label,
  tone = 'primary',
  icon,
}: {
  label: string;
  tone?: 'primary' | 'success' | 'warning' | 'danger' | 'purple' | 'muted' | 'cyan';
  icon?: React.ReactNode;
}) {
  const colors = useTheme();
  const toneColors = {
    primary: { bg: colors.primarySoft, fg: colors.primary },
    success: { bg: colors.successSoft, fg: colors.success },
    warning: { bg: colors.warningSoft, fg: colors.warning },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
    purple: { bg: colors.purpleSoft, fg: colors.purple },
    cyan: { bg: colors.cyanSoft, fg: colors.cyan },
    muted: { bg: colors.cardLight, fg: colors.textSecondary },
  }[tone];

  return (
    <View style={[styles.badge, { backgroundColor: toneColors.bg }]}>
      {icon}
      <Text style={[styles.badgeText, { color: toneColors.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export function FilterChip({
  label,
  active,
  onPress,
  icon,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  icon?: React.ReactNode;
}) {
  const colors = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: active ? colors.primary : colors.backgroundElement,
          borderColor: active ? colors.primary : colors.border,
        },
      ]}
    >
      {icon}
      <Text style={[styles.chipText, { color: active ? '#ffffff' : colors.textSecondary }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function SegmentedTabs<T extends string>({
  tabs,
  value,
  onChange,
  scrollable = false,
}: {
  tabs: Array<{ key: T; label: string; badge?: number }>;
  value: T;
  onChange: (key: T) => void;
  scrollable?: boolean;
}) {
  const colors = useTheme();
  const content = tabs.map((t) => {
    const active = value === t.key;
    return (
      <Pressable
        key={t.key}
        onPress={() => onChange(t.key)}
        style={[
          scrollable ? styles.segTabScroll : styles.segTab,
          active && { backgroundColor: colors.primary },
        ]}
      >
        <Text
          style={[
            styles.segTabText,
            { color: active ? '#ffffff' : colors.textSecondary },
          ]}
          numberOfLines={1}
        >
          {t.label}
        </Text>
        {t.badge && t.badge > 0 ? (
          <View style={[styles.segBadge, { backgroundColor: active ? 'rgba(255,255,255,0.25)' : colors.primary }]}>
            <Text style={styles.segBadgeText}>{t.badge > 99 ? '99+' : t.badge}</Text>
          </View>
        ) : null}
      </Pressable>
    );
  });

  if (scrollable) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.segWrapScroll, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}
        contentContainerStyle={styles.segScrollInner}
      >
        {content}
      </ScrollView>
    );
  }

  return (
    <View style={[styles.segWrap, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
      {content}
    </View>
  );
}

export function ModalSheet({
  visible,
  title,
  subtitle,
  onClose,
  children,
  footer,
  maxHeight = '88%',
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxHeight?: `${number}%` | number;
}) {
  const colors = useTheme();
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={[styles.sheetOverlay, { backgroundColor: colors.overlay }]} onPress={onClose}>
        <Pressable
          style={[
            styles.sheetCard,
            {
              backgroundColor: colors.backgroundElement,
              borderColor: colors.border,
              maxHeight,
            },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={[styles.sheetHeader, { borderBottomColor: colors.border }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.sheetTitle, { color: colors.text }]} numberOfLines={1}>
                {title}
              </Text>
              {subtitle ? (
                <Text style={[styles.sheetSub, { color: colors.textSecondary }]} numberOfLines={1}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <Pressable onPress={onClose} hitSlop={10} style={[styles.closeCircle, { backgroundColor: colors.cardLight }]}>
              <X size={18} color={colors.textSecondary} />
            </Pressable>
          </View>
          <ScrollView
            style={styles.sheetScroll}
            contentContainerStyle={styles.sheetBody}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
          {footer ? <View style={[styles.sheetFooter, { borderTopColor: colors.border }]}>{footer}</View> : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function FormField({
  label,
  hint,
  error,
  inputProps,
  leftIcon,
}: {
  label?: string;
  hint?: string;
  error?: string;
  inputProps: TextInputProps;
  leftIcon?: React.ReactNode;
}) {
  const colors = useTheme();
  const isMultiline = Boolean(inputProps.multiline);
  return (
    <View style={styles.fieldWrap}>
      {label ? <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{label}</Text> : null}
      <View
        style={[
          styles.inputBox,
          isMultiline && styles.inputBoxMultiline,
          {
            backgroundColor: colors.inputBg,
            borderColor: error ? colors.danger : colors.inputBorder,
          },
        ]}
      >
        {leftIcon}
        <TextInput
          placeholderTextColor={colors.textMuted}
          {...inputProps}
          style={[
            styles.input,
            isMultiline && styles.inputMultiline,
            { color: colors.text },
            inputProps.style,
          ]}
        />
      </View>
      {error ? (
        <Text style={[styles.fieldError, { color: colors.danger }]}>{error}</Text>
      ) : hint ? (
        <Text style={[styles.fieldHint, { color: colors.textMuted }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function UserAvatar({
  name,
  uri,
  size = 40,
  ringColor,
}: {
  name?: string | null;
  uri?: string | null;
  size?: number;
  ringColor?: string;
}) {
  const colors = useTheme();
  const resolved = resolveMediaUrl(uri);
  const borderRadius = Math.round(size * 0.32);

  if (resolved) {
    return (
      <Image
        source={{ uri: resolved }}
        style={{
          width: size,
          height: size,
          borderRadius,
          backgroundColor: colors.inputBg,
          borderWidth: ringColor ? 2 : 0,
          borderColor: ringColor,
        }}
        contentFit="cover"
      />
    );
  }

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius,
        backgroundColor: colors.primarySoft,
        borderWidth: ringColor ? 2 : 1,
        borderColor: ringColor || 'rgba(37, 99, 235, 0.25)',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: colors.primary, fontSize: Math.max(11, Math.round(size * 0.36)), fontWeight: '800' }}>
        {getInitials(name)}
      </Text>
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  message,
  actionLabel,
  onAction,
}: {
  icon: React.ReactNode;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const colors = useTheme();
  return (
    <View style={[styles.emptyWrap, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.cardLight }]}>{icon}</View>
      <Text style={[styles.emptyTitle, { color: colors.text }]}>{title}</Text>
      {message ? <Text style={[styles.emptyMsg, { color: colors.textSecondary }]}>{message}</Text> : null}
      {actionLabel && onAction ? (
        <AppButton label={actionLabel} onPress={onAction} size="sm" style={{ marginTop: 6 }} />
      ) : null}
    </View>
  );
}

export function LoadingView({ message = 'Loading...' }: { message?: string }) {
  const colors = useTheme();
  return (
    <View style={[styles.loadingWrap, { backgroundColor: colors.background }]}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={[styles.loadingText, { color: colors.textSecondary }]}>{message}</Text>
    </View>
  );
}

export function SectionTitle({
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const colors = useTheme();
  return (
    <View style={styles.secRow}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.secTitle, { color: colors.text }]}>{title}</Text>
        {subtitle ? <Text style={[styles.secSub, { color: colors.textSecondary }]}>{subtitle}</Text> : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text style={[styles.secAction, { color: colors.primary }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radii.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: Radii.md,
    borderCurve: 'continuous',
  },
  btnText: {
    fontWeight: '700',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  segWrap: {
    flexDirection: 'row',
    borderRadius: Radii.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segWrapScroll: {
    borderRadius: Radii.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    maxHeight: 46,
  },
  segScrollInner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
    gap: 4,
  },
  segTab: {
    flex: 1,
    height: 36,
    borderRadius: Radii.sm,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 6,
  },
  segTabScroll: {
    height: 36,
    borderRadius: Radii.sm,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 13,
  },
  segTabText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  segBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetCard: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  sheetSub: {
    fontSize: 12,
  },
  closeCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetScroll: {
    flexGrow: 0,
  },
  sheetBody: {
    padding: 18,
    gap: 12,
  },
  sheetFooter: {
    padding: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  fieldWrap: {
    gap: 5,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: Radii.md,
    borderCurve: 'continuous',
    paddingHorizontal: 12,
    minHeight: 46,
  },
  inputBoxMultiline: {
    alignItems: 'flex-start',
    paddingVertical: 10,
    minHeight: 92,
  },
  input: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '500',
    paddingVertical: 8,
  },
  inputMultiline: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  fieldError: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  fieldHint: {
    fontSize: 11.5,
  },
  emptyWrap: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptyMsg: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
  },
  secRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  secTitle: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  secSub: {
    fontSize: 12,
  },
  secAction: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
