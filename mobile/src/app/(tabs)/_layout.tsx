import { Href, Tabs, useRouter } from 'expo-router';
import {
  Activity,
  Bell,
  Dumbbell,
  Home,
  Menu,
  MessageSquare,
  Search,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { UserAvatar } from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/use-theme';
import { apiGet } from '../../services/api';

function HeaderActions() {
  const colors = useTheme();
  const router = useRouter();
  const { user, userName, isGuest } = useAuth();
  const [unreadNotif, setUnreadNotif] = useState(0);

  const loadUnread = useCallback(async () => {
    if (isGuest) {
      setUnreadNotif(0);
      return;
    }
    try {
      const data = await apiGet<{ unreadCount?: number }>('/notifications/unread-count');
      setUnreadNotif(Number(data?.unreadCount) || 0);
    } catch {
      // ignore
    }
  }, [isGuest]);

  useEffect(() => {
    loadUnread();
    const timer = setInterval(loadUnread, 45000);
    return () => clearInterval(timer);
  }, [loadUnread]);

  return (
    <View style={styles.headerActions}>
      <Pressable
        onPress={() => router.push('/(tabs)/search' as Href)}
        hitSlop={8}
        style={[styles.iconBtn, { backgroundColor: colors.cardLight }]}
        accessibilityLabel="Search"
      >
        <Search size={18} color={colors.text} />
      </Pressable>
      <Pressable
        onPress={() => router.push('/notifications' as Href)}
        hitSlop={8}
        style={[styles.iconBtn, { backgroundColor: colors.cardLight }]}
        accessibilityLabel="Notifications"
      >
        <Bell size={18} color={colors.text} />
        {unreadNotif > 0 ? (
          <View style={[styles.badgeDot, { backgroundColor: colors.danger }]}>
            <Text style={styles.badgeText}>{unreadNotif > 9 ? '9+' : unreadNotif}</Text>
          </View>
        ) : null}
      </Pressable>
      <Pressable
        onPress={() => router.push('/(tabs)/profile' as Href)}
        hitSlop={8}
        accessibilityLabel="My Profile"
      >
        <UserAvatar name={userName} uri={user?.profilePic} size={32} />
      </Pressable>
    </View>
  );
}

function BrandTitle() {
  const colors = useTheme();
  return (
    <View style={styles.brandRow}>
      <Activity size={22} color={colors.primary} />
      <Text style={[styles.brandText, { color: colors.text }]}>GymSync</Text>
    </View>
  );
}

export default function TabsLayout() {
  const colors = useTheme();
  const { isGuest } = useAuth();
  const [unreadChat, setUnreadChat] = useState(0);

  useEffect(() => {
    if (isGuest) {
      setUnreadChat(0);
      return;
    }
    let active = true;
    const loadChatUnread = () => {
      apiGet<{ unreadCount?: number }>('/chat/unread-count')
        .then((d) => {
          if (active) setUnreadChat(Number(d?.unreadCount) || 0);
        })
        .catch(() => {});
    };
    loadChatUnread();
    const t = setInterval(loadChatUnread, 30000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, [isGuest]);

  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        headerStyle: {
          backgroundColor: colors.backgroundElement,
        },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        headerRight: () => <HeaderActions />,
        sceneStyle: {
          flex: 1,
          backgroundColor: colors.background,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelPosition: 'below-icon',
        tabBarStyle: {
          backgroundColor: colors.backgroundElement,
          borderTopColor: colors.border,
          height: Platform.OS === 'web' ? 68 : undefined,
          paddingTop: 6,
          paddingBottom: Platform.OS === 'web' ? 10 : undefined,
        },
        tabBarItemStyle: {
          height: Platform.OS === 'web' ? 56 : undefined,
          paddingVertical: 4,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          lineHeight: 15,
          height: Platform.OS === 'web' ? 16 : undefined,
          fontWeight: '700',
          marginBottom: Platform.OS === 'web' ? 2 : 0,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          headerTitle: () => <BrandTitle />,
          tabBarIcon: ({ color, size }) => <Home size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          href: null,
          title: 'Search',
          headerTitle: 'Global Search',
        }}
      />
      <Tabs.Screen
        name="workout"
        options={{
          title: 'Workout',
          headerTitle: 'Workout Hub',
          tabBarIcon: ({ color, size }) => <Dumbbell size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: 'Chat',
          headerTitle: 'Messages',
          tabBarBadge: unreadChat > 0 ? (unreadChat > 99 ? '99+' : unreadChat) : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.primary, color: '#ffffff', fontSize: 10 },
          tabBarIcon: ({ color, size }) => <MessageSquare size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          href: null,
          title: 'Profile',
          headerTitle: 'My Profile',
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'More',
          headerTitle: 'Menu',
          tabBarIcon: ({ color, size }) => <Menu size={size} color={color} />,
        }}
      />
      <Tabs.Screen name="rankings" options={{ href: null, headerTitle: 'League Rankings' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandText: {
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginRight: 14,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badgeDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '800',
  },
});
