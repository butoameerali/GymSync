import { Href, useRouter } from 'expo-router';
import {
  Building2,
  Calendar,
  ChevronRight,
  Dumbbell,
  HelpCircle,
  LogIn,
  LogOut,
  MapPin,
  MessageSquare,
  Moon,
  Search,
  Settings,
  ShoppingBag,
  Trophy,
  User,
} from 'lucide-react-native';
import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { useThemeMode } from '../../context/ThemeContext';
import { useTheme } from '../../hooks/use-theme';

interface MenuItem {
  title: string;
  sub: string;
  href?: string;
  color: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
  onPress?: () => void;
}

export default function MoreTabScreen() {
  const colors = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { scheme, toggleTheme } = useThemeMode();
  const { isGuest, logout } = useAuth();
  const isDark = scheme === 'dark';

  const toggleDarkMode = () => {
    toggleTheme();
  };

  const sections: { label: string; items: MenuItem[] }[] = [
    {
      label: 'ACCOUNT & GYM',
      items: [
        {
          title: 'My Profile',
          sub: isGuest ? 'View local profile & bio' : 'View personal account',
          href: '/(tabs)/profile',
          color: '#3b82f6',
          icon: User,
        },
        {
          title: 'Your Gym',
          sub: 'Plans, access & attendance',
          href: '/my-gym',
          color: '#8b5cf6',
          icon: Building2,
        },
        {
          title: 'Messages',
          sub: 'Direct chats & conversations',
          href: '/(tabs)/messages',
          color: '#6366f1',
          icon: MessageSquare,
        },
      ],
    },
    {
      label: 'FITNESS & COMMUNITY',
      items: [
        {
          title: 'League Rankings',
          sub: 'Leaderboards & ranking',
          href: '/(tabs)/rankings',
          color: '#eab308',
          icon: Trophy,
        },
        {
          title: 'Events & Challenges',
          sub: 'Community workouts & group runs',
          href: '/(tabs)/workout',
          color: '#10b981',
          icon: Calendar,
        },
        {
          title: 'Global Search',
          sub: 'Find users, gyms, posts & programs',
          href: '/(tabs)/search',
          color: '#06b6d4',
          icon: Search,
        },
      ],
    },
    {
      label: 'EXPLORE & SHOP',
      items: [
        {
          title: 'Explore Partner Gyms',
          sub: 'Find facilities & gyms near you',
          href: '/gyms',
          color: '#10b981',
          icon: MapPin,
        },
        {
          title: 'GymSync Store',
          sub: 'Supplements, gear & apparel',
          href: '/store',
          color: '#3b82f6',
          icon: ShoppingBag,
        },
      ],
    },
  ];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingTop: 16, paddingBottom: Math.max(insets.bottom, 16) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.brandMini}>
          <Dumbbell size={13} color={colors.textSecondary} />
          <Text style={[styles.brandMiniText, { color: colors.textSecondary }]}>GymSync</Text>
        </View>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Menu</Text>
      </View>

      {/* Grouped Sections */}
      {sections.map((section) => (
        <View key={section.label} style={styles.section}>
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
            {section.label}
          </Text>
          {section.items.map((item) => {
            const Icon = item.icon;
            return (
              <Pressable
                key={item.title}
                onPress={() => {
                  if (item.onPress) item.onPress();
                  else if (item.href) router.push(item.href as Href);
                }}
                style={[
                  styles.menuRow,
                  { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                ]}
              >
                <View style={[styles.iconWrap, { backgroundColor: `${item.color}20` }]}>
                  <Icon size={18} color={item.color} />
                </View>
                <View style={styles.meta}>
                  <Text style={[styles.itemTitle, { color: colors.text }]}>{item.title}</Text>
                  <Text style={[styles.itemSub, { color: colors.textSecondary }]} numberOfLines={1}>
                    {item.sub}
                  </Text>
                </View>
                <ChevronRight size={16} color={colors.textSecondary} />
              </Pressable>
            );
          })}
        </View>
      ))}

      {/* PREFERENCES & SUPPORT */}
      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
          PREFERENCES &amp; SUPPORT
        </Text>

        <View
          style={[
            styles.menuRow,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}
        >
          <View style={[styles.iconWrap, { backgroundColor: 'rgba(99, 102, 241, 0.14)' }]}>
            <Moon size={18} color="#6366f1" />
          </View>
          <View style={styles.meta}>
            <Text style={[styles.itemTitle, { color: colors.text }]}>Dark Mode</Text>
            <Text style={[styles.itemSub, { color: colors.textSecondary }]}>
              Appearance and theme
            </Text>
          </View>
          <Switch
            value={isDark}
            onValueChange={toggleDarkMode}
            trackColor={{ false: '#cbd5e1', true: '#3b82f6' }}
          />
        </View>

        <Pressable
          onPress={() => router.push('/settings' as Href)}
          style={[
            styles.menuRow,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}
        >
          <View style={[styles.iconWrap, { backgroundColor: 'rgba(100, 116, 139, 0.14)' }]}>
            <Settings size={18} color="#64748b" />
          </View>
          <View style={styles.meta}>
            <Text style={[styles.itemTitle, { color: colors.text }]}>Settings &amp; Privacy</Text>
            <Text style={[styles.itemSub, { color: colors.textSecondary }]}>
              Account &amp; security settings
            </Text>
          </View>
          <ChevronRight size={16} color={colors.textSecondary} />
        </Pressable>

        <Pressable
          onPress={() => router.push('/notifications' as Href)}
          style={[
            styles.menuRow,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}
        >
          <View style={[styles.iconWrap, { backgroundColor: 'rgba(245, 158, 11, 0.16)' }]}>
            <HelpCircle size={18} color="#f59e0b" />
          </View>
          <View style={styles.meta}>
            <Text style={[styles.itemTitle, { color: colors.text }]}>Help &amp; Support</Text>
            <Text style={[styles.itemSub, { color: colors.textSecondary }]}>
              FAQ, contact &amp; support hub
            </Text>
          </View>
          <ChevronRight size={16} color={colors.textSecondary} />
        </Pressable>
      </View>

      {/* Log Out / Sign In */}
      <Pressable
        onPress={() => {
          if (isGuest) {
            router.push('/(auth)/login' as Href);
          } else {
            logout();
          }
        }}
        style={[
          styles.menuRow,
          isGuest
            ? { backgroundColor: colors.backgroundElement, borderColor: colors.border }
            : styles.dangerRow,
        ]}
      >
        <View
          style={[
            styles.iconWrap,
            {
              backgroundColor: isGuest
                ? 'rgba(59, 130, 246, 0.14)'
                : 'rgba(239, 68, 68, 0.14)',
            },
          ]}
        >
          {isGuest ? (
            <LogIn size={18} color="#3b82f6" />
          ) : (
            <LogOut size={18} color="#ef4444" />
          )}
        </View>
        <View style={styles.meta}>
          <Text
            style={[
              styles.itemTitle,
              { color: isGuest ? colors.text : '#ef4444' },
            ]}
          >
            {isGuest ? 'Log In to GymSync' : 'Log Out'}
          </Text>
          <Text style={[styles.itemSub, { color: colors.textSecondary }]}>
            {isGuest ? 'Unlock cloud backup, chat & store' : 'Sign out of your account'}
          </Text>
        </View>
        <ChevronRight size={16} color={isGuest ? colors.textSecondary : '#ef4444'} />
      </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, width: '100%' },
  scroll: { flex: 1, width: '100%' },
  content: { flexGrow: 1, paddingHorizontal: 16, gap: 16 },
  header: {
    gap: 2,
    paddingHorizontal: 2,
  },
  brandMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  brandMiniText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  section: {
    gap: 8,
  },
  sectionLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    paddingHorizontal: 4,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  itemSub: {
    fontSize: 12.5,
  },
  dangerRow: {
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderColor: 'rgba(239, 68, 68, 0.25)',
  },
});
