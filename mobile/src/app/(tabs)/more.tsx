import { Href, useRouter } from 'expo-router';
import {
  Activity,
  Bell,
  Building2,
  Calendar,
  ChevronRight,
  ClipboardList,
  Dumbbell,
  FileText,
  Film,
  Footprints,
  HelpCircle,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  MessageSquare,
  Moon,
  Scale,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Trophy,
  User,
  Utensils,
} from 'lucide-react-native';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBadge, UserAvatar } from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { useThemeMode } from '../../context/ThemeContext';
import { useTheme } from '../../hooks/use-theme';
import { formatRoleLabel, isAdminRole, isGymOwnerRole, isGymTrainerRole, isStaffRole } from '../../utils/roles';

interface MenuItem {
  title: string;
  sub: string;
  href: string;
  color: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
}

export default function MoreTabScreen() {
  const colors = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { scheme, toggleTheme } = useThemeMode();
  const { user, userName, role, isGuest, logout } = useAuth();
  const isDark = scheme === 'dark';

  const showOwnerPortal = isGymOwnerRole(role) || isAdminRole(role);
  const showTrainerPortal = isGymTrainerRole(role) || isAdminRole(role);
  const isStaff = isStaffRole(role);

  const sections: Array<{ label: string; items: MenuItem[] }> = [
    {
      label: 'ACCOUNT & GYM',
      items: [
        { title: 'My Profile', sub: isGuest ? 'Guest preview' : 'Athlete card, timeline & bio', href: '/(tabs)/profile', color: '#3b82f6', icon: User },
        ...(!isStaff
          ? [
              { title: 'Fitness Dashboard', sub: 'Overview, streak, membership & history', href: '/dashboard', color: '#2563eb', icon: LayoutDashboard },
              { title: 'Your Gym', sub: 'Membership, schedule & attendance', href: '/my-gym', color: '#8b5cf6', icon: Building2 },
            ]
          : []),
        { title: 'Messages', sub: 'Direct chats & trainer threads', href: '/(tabs)/messages', color: '#6366f1', icon: MessageSquare },
      ],
    },
    ...(showOwnerPortal || showTrainerPortal
      ? [
          {
            label: 'MANAGEMENT PORTALS',
            items: [
              ...(showOwnerPortal
                ? [{ title: 'Gym Owner Portal', sub: 'Branches, slots, payments & tours', href: '/gym-owner', color: '#10b981', icon: Shield }]
                : []),
              ...(showTrainerPortal
                ? [{ title: 'Gym Trainer Portal', sub: 'Trainees, attendance & plans', href: '/gym-trainer', color: '#06b6d4', icon: ClipboardList }]
                : []),
            ],
          },
        ]
      : []),
    ...(!isStaff
      ? [
          {
            label: 'TRAINING & NUTRITION',
            items: [
              { title: 'GymSync AI Coach', sub: 'Smart coaching chat & saved AI plans', href: '/ai-coach', color: '#8b5cf6', icon: Sparkles },
              { title: 'Weight Loss Program', sub: 'Projections, eligibility & weigh-ins', href: '/weight-loss', color: '#10b981', icon: Scale },
              { title: 'Food Log & Body', sub: 'Daily diary, PK foods & measurements', href: '/food-log', color: '#f59e0b', icon: Utensils },
              { title: 'Running & NEAT Tracker', sub: 'Live GPS route map & checkpoints', href: '/running', color: '#0ea5e9', icon: Footprints },
              { title: 'Workout Hub', sub: 'Active plan, exercises & programs', href: '/(tabs)/workout', color: '#3b82f6', icon: Dumbbell },
            ],
          },
          {
            label: 'COMMUNITY & DISCOVERY',
            items: [
              { title: 'Events', sub: 'Upcoming workouts & group runs', href: '/events', color: '#10b981', icon: Calendar },
              { title: 'Reels', sub: 'Short-form training videos', href: '/reels', color: '#ec4899', icon: Film },
              { title: 'League Rankings', sub: 'Weekly, monthly & yearly leaderboards', href: '/(tabs)/rankings', color: '#eab308', icon: Trophy },
              { title: 'Global Search', sub: 'Find athletes, gyms, posts & programs', href: '/(tabs)/search', color: '#06b6d4', icon: Search },
            ],
          },
          {
            label: 'EXPLORE & SHOP',
            items: [
              { title: 'Explore Partner Gyms', sub: 'Map, filters, slots & tour booking', href: '/gyms', color: '#10b981', icon: MapPin },
              { title: 'GymSync Store', sub: 'Supplements, orders, wishlist & tracking', href: '/store', color: '#3b82f6', icon: ShoppingBag },
            ],
          },
        ]
      : [
          {
            label: 'DISCOVERY',
            items: [
              { title: 'Global Search', sub: 'Find athletes, gyms, posts & programs', href: '/(tabs)/search', color: '#06b6d4', icon: Search },
            ],
          },
        ]),
    {
      label: 'LEGAL & POLICIES',
      items: [
        { title: 'Privacy Policy', sub: 'How we protect your data', href: '/legal/privacy', color: '#64748b', icon: FileText },
        { title: 'Terms & Regulations', sub: 'Community & platform rules', href: '/legal/terms', color: '#64748b', icon: FileText },
        { title: 'Medical Disclaimer', sub: 'Health & exercise safety notice', href: '/legal/disclaimer', color: '#f59e0b', icon: Activity },
      ],
    },
  ];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: 14, paddingBottom: Math.max(insets.bottom, 16) + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          onPress={() => router.push('/(tabs)/profile' as Href)}
          style={[
            styles.profileBanner,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}
        >
          <UserAvatar name={userName} uri={user?.profilePic} size={48} ringColor={colors.primary} />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[styles.profileName, { color: colors.text }]} numberOfLines={1}>
              {userName}
            </Text>
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <StatusBadge label={formatRoleLabel(role)} tone={isGuest ? 'muted' : 'primary'} />
              {user?.points ? (
                <Text style={[styles.xpText, { color: colors.textSecondary }]}>
                  {user.points} XP
                </Text>
              ) : null}
            </View>
          </View>
          <ChevronRight size={18} color={colors.textSecondary} />
        </Pressable>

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
                  onPress={() => router.push(item.href as Href)}
                  style={[
                    styles.menuRow,
                    { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                  ]}
                >
                  <View style={[styles.iconWrap, { backgroundColor: `${item.color}1F` }]}>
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
                {isDark ? 'Dark palette active' : 'Light palette active'}
              </Text>
            </View>
            <Switch
              value={isDark}
              onValueChange={toggleTheme}
              trackColor={{ false: '#cbd5e1', true: colors.primary }}
            />
          </View>

          <Pressable
            onPress={() => router.push('/notifications' as Href)}
            style={[
              styles.menuRow,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <View style={[styles.iconWrap, { backgroundColor: 'rgba(59, 130, 246, 0.14)' }]}>
              <Bell size={18} color="#3b82f6" />
            </View>
            <View style={styles.meta}>
              <Text style={[styles.itemTitle, { color: colors.text }]}>Notifications</Text>
              <Text style={[styles.itemSub, { color: colors.textSecondary }]}>
                Activity alerts &amp; reminders
              </Text>
            </View>
            <ChevronRight size={16} color={colors.textSecondary} />
          </Pressable>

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
                Security, 2FA, trusted devices &amp; card style
              </Text>
            </View>
            <ChevronRight size={16} color={colors.textSecondary} />
          </Pressable>

          <Pressable
            onPress={() => router.push('/complaints' as Href)}
            style={[
              styles.menuRow,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <View style={[styles.iconWrap, { backgroundColor: 'rgba(245, 158, 11, 0.16)' }]}>
              <HelpCircle size={18} color="#f59e0b" />
            </View>
            <View style={styles.meta}>
              <Text style={[styles.itemTitle, { color: colors.text }]}>Support &amp; Complaints</Text>
              <Text style={[styles.itemSub, { color: colors.textSecondary }]}>
                Submit tickets &amp; chat with moderation
              </Text>
            </View>
            <ChevronRight size={16} color={colors.textSecondary} />
          </Pressable>
        </View>

        <Pressable
          onPress={() => {
            if (isGuest) router.push('/(auth)/login' as Href);
            else logout();
          }}
          style={[
            styles.menuRow,
            isGuest
              ? { backgroundColor: colors.backgroundElement, borderColor: colors.border }
              : { backgroundColor: colors.dangerSoft, borderColor: 'rgba(239,68,68,0.3)' },
          ]}
        >
          <View
            style={[
              styles.iconWrap,
              { backgroundColor: isGuest ? colors.primarySoft : 'rgba(239, 68, 68, 0.16)' },
            ]}
          >
            {isGuest ? <LogIn size={18} color={colors.primary} /> : <LogOut size={18} color={colors.danger} />}
          </View>
          <View style={styles.meta}>
            <Text style={[styles.itemTitle, { color: isGuest ? colors.text : colors.danger }]}>
              {isGuest ? 'Log In to GymSync' : 'Log Out'}
            </Text>
            <Text style={[styles.itemSub, { color: colors.textSecondary }]}>
              {isGuest ? 'Unlock cloud backup, chat & orders' : 'Sign out of your account'}
            </Text>
          </View>
          <ChevronRight size={16} color={isGuest ? colors.textSecondary : colors.danger} />
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 14, gap: 14 },
  profileBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  profileName: { fontSize: 16, fontWeight: '800' },
  xpText: { fontSize: 12, fontWeight: '700' },
  section: { gap: 7 },
  sectionLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.7, paddingHorizontal: 4 },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: { flex: 1, minWidth: 0, gap: 1 },
  itemTitle: { fontSize: 14.5, fontWeight: '700' },
  itemSub: { fontSize: 12 },
});
