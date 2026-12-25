import { useRouter } from 'expo-router';
import { Building2, Dumbbell, FileText, Search, User } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useTheme } from '../../hooks/use-theme';
import { apiRequest } from '../../services/api';

interface SearchResultItem {
  id: string;
  type: 'user' | 'gym' | 'post' | 'program';
  title: string;
  subtitle?: string;
}

interface SearchApiResponse {
  users?: Array<{ _id?: string; name: string; role?: string; city?: string }>;
  gyms?: Array<{ _id?: string; name: string; city?: string; location?: string }>;
  posts?: Array<{ _id?: string; authorName?: string; content?: string }>;
  programs?: Array<{
    _id?: string;
    title: string;
    goal?: string;
    category?: string;
    difficulty?: string;
    durationWeeks?: number;
    daysPerWeek?: number;
  }>;
}

export default function SearchTabScreen() {
  const router = useRouter();
  const colors = useTheme();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [loading, setLoading] = useState(false);

  const handleSearch = useCallback(async (text: string) => {
    setQuery(text);
    const q = text.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    setLoading(true);
    try {
      const data = await apiRequest<SearchApiResponse>(`/search?q=${encodeURIComponent(q)}`);
      const combined: SearchResultItem[] = [
        ...(data.programs || []).map((pr, i) => ({
          id: `pr-${pr._id || i}`,
          type: 'program' as const,
          title: pr.title,
          subtitle: [
            pr.difficulty || 'Beginner',
            pr.goal || pr.category || 'Fitness',
            pr.durationWeeks ? `${pr.durationWeeks}w` : null,
          ]
            .filter(Boolean)
            .join(' · '),
        })),
        ...(data.gyms || []).map((g, i) => ({
          id: `g-${g._id || i}`,
          type: 'gym' as const,
          title: g.name,
          subtitle: g.city || g.location || 'Partner Gym',
        })),
        ...(data.users || []).map((u, i) => ({
          id: `u-${u._id || i}`,
          type: 'user' as const,
          title: u.name,
          subtitle: u.city || u.role || 'Athlete',
        })),
        ...(data.posts || []).map((p, i) => ({
          id: `p-${p._id || i}`,
          type: 'post' as const,
          title: p.authorName || 'Post',
          subtitle: (p.content || '').slice(0, 80),
        })),
      ];
      setResults(combined);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const sections = useMemo(() => {
    const groups: Array<{ title: string; data: SearchResultItem[] }> = [
      { title: 'Programs', data: results.filter((r) => r.type === 'program') },
      { title: 'Partner Gyms', data: results.filter((r) => r.type === 'gym') },
      { title: 'Athletes & Trainers', data: results.filter((r) => r.type === 'user') },
      { title: 'Posts', data: results.filter((r) => r.type === 'post') },
    ];
    return groups.filter((g) => g.data.length > 0);
  }, [results]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.searchBarWrap}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}
        >
          <Search size={18} color={colors.textSecondary} />
          <TextInput
            value={query}
            onChangeText={handleSearch}
            placeholder="Search athletes, gyms, posts, programs..."
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="none"
            style={[styles.input, { color: colors.text }]}
          />
          {loading ? <ActivityIndicator size="small" color={colors.primary} /> : null}
        </View>
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
              {section.title.toUpperCase()} ({section.data.length})
            </Text>
          </View>
        )}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => {
              if (item.type === 'program') {
                router.push('/(tabs)/workout' as any);
              } else if (item.type === 'gym') {
                router.push('/gyms' as any);
              } else if (item.type === 'user') {
                router.push(`/chat/${encodeURIComponent(item.title)}` as any);
              } else {
                router.push('/(tabs)' as any);
              }
            }}
            style={[
              styles.resultRow,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <View style={styles.iconWrap}>
              {item.type === 'program' ? (
                <Dumbbell size={18} color="#f59e0b" />
              ) : item.type === 'gym' ? (
                <Building2 size={18} color="#10b981" />
              ) : item.type === 'post' ? (
                <FileText size={18} color="#a855f7" />
              ) : (
                <User size={18} color="#3b82f6" />
              )}
            </View>
            <View style={styles.meta}>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                {item.title}
              </Text>
              {item.subtitle ? (
                <Text style={[styles.sub, { color: colors.textSecondary }]} numberOfLines={1}>
                  {item.subtitle}
                </Text>
              ) : null}
            </View>
            <Text style={styles.typeTag}>{item.type.toUpperCase()}</Text>
          </Pressable>
        )}
        ListEmptyComponent={
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            {query.trim().length < 2
              ? 'Type at least 2 characters to search.'
              : loading
              ? 'Searching...'
              : 'No results found.'}
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  searchBarWrap: { padding: 14, paddingBottom: 8 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    borderCurve: 'continuous',
    paddingHorizontal: 12,
    height: 46,
  },
  input: { flex: 1, fontSize: 15 },
  listContent: { padding: 14, paddingTop: 6, gap: 8 },
  sectionHeader: { paddingTop: 10, paddingBottom: 2 },
  sectionTitle: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: 14, fontWeight: '700' },
  sub: { fontSize: 12 },
  typeTag: { fontSize: 10, fontWeight: '800', color: '#3b82f6' },
  emptyText: { textAlign: 'center', padding: 28, fontSize: 13 },
});
