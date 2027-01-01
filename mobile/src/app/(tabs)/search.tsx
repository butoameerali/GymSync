import { Href, useRouter } from 'expo-router';
import { Building2, Dumbbell, FileText, Search, Sparkles, User, X } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SegmentedTabs, StatusBadge } from '../../components/ui/Primitives';
import { useTheme } from '../../hooks/use-theme';
import { apiGet, apiPost } from '../../services/api';

interface SearchResultItem {
  id: string;
  targetId: string;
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
  }>;
}

export default function SearchTabScreen() {
  const router = useRouter();
  const colors = useTheme();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'program' | 'gym' | 'user' | 'post'>('all');
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [aiHint, setAiHint] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSearch = useCallback(async (text: string) => {
    setQuery(text);
    const q = text.trim();
    if (q.length < 2) {
      setResults([]);
      setAiHint(null);
      return;
    }
    setLoading(true);
    try {
      const data = await apiGet<SearchApiResponse>(`/search?q=${encodeURIComponent(q)}`);
      const combined: SearchResultItem[] = [
        ...(data.programs || []).map((pr, i) => ({
          id: `pr-${pr._id || i}`,
          targetId: pr._id || '',
          type: 'program' as const,
          title: pr.title,
          subtitle: [pr.difficulty, pr.goal || pr.category, pr.durationWeeks ? `${pr.durationWeeks}w` : null]
            .filter(Boolean)
            .join(' • '),
        })),
        ...(data.gyms || []).map((g, i) => ({
          id: `g-${g._id || i}`,
          targetId: g._id || g.name,
          type: 'gym' as const,
          title: g.name,
          subtitle: g.city || g.location || 'Partner Gym',
        })),
        ...(data.users || []).map((u, i) => ({
          id: `u-${u._id || i}`,
          targetId: u.name,
          type: 'user' as const,
          title: u.name,
          subtitle: u.city || u.role || 'Athlete',
        })),
        ...(data.posts || []).map((p, i) => ({
          id: `p-${p._id || i}`,
          targetId: p._id || '',
          type: 'post' as const,
          title: p.authorName || 'Post',
          subtitle: (p.content || '').slice(0, 90),
        })),
      ];
      setResults(combined);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleAiParse = async () => {
    if (query.trim().length < 3) return;
    try {
      const res = await apiPost<{ summary?: string; parsed?: Record<string, unknown> }>(
        '/search/ai-parse',
        { query: query.trim() }
      );
      if (res.summary) setAiHint(res.summary);
      else if (res.parsed) setAiHint(`AI parsed: ${Object.keys(res.parsed).slice(0, 3).join(', ')}`);
    } catch {
      // optional
    }
  };

  const filtered = useMemo(
    () => (filter === 'all' ? results : results.filter((r) => r.type === filter)),
    [filter, results]
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.topControls}>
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
            onSubmitEditing={handleAiParse}
            placeholder="Search athletes, gyms, programs, posts..."
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            style={[styles.input, { color: colors.text }]}
          />
          {loading ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : query ? (
            <Pressable onPress={() => handleSearch('')}>
              <X size={16} color={colors.textSecondary} />
            </Pressable>
          ) : null}
          <Pressable onPress={handleAiParse} hitSlop={8}>
            <Sparkles size={17} color={colors.purple} />
          </Pressable>
        </View>

        {aiHint ? (
          <View style={[styles.hintBox, { backgroundColor: colors.purpleSoft }]}>
            <Sparkles size={13} color={colors.purple} />
            <Text style={{ color: colors.purple, fontSize: 12, fontWeight: '700', flex: 1 }}>
              {aiHint}
            </Text>
          </View>
        ) : null}

        <SegmentedTabs
          scrollable
          tabs={[
            { key: 'all', label: 'All', badge: results.length },
            { key: 'program', label: 'Programs' },
            { key: 'gym', label: 'Gyms' },
            { key: 'user', label: 'Athletes' },
            { key: 'post', label: 'Posts' },
          ]}
          value={filter}
          onChange={setFilter}
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => {
              if (item.type === 'program') router.push('/(tabs)/workout' as Href);
              else if (item.type === 'gym') router.push(`/gym/${encodeURIComponent(item.targetId)}` as Href);
              else if (item.type === 'user') router.push(`/profile/${encodeURIComponent(item.targetId)}` as Href);
              else if (item.targetId) router.push(`/post/${encodeURIComponent(item.targetId)}` as Href);
              else router.push('/(tabs)' as Href);
            }}
            style={[
              styles.resultRow,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <View style={[styles.iconWrap, { backgroundColor: colors.primarySoft }]}>
              {item.type === 'program' ? (
                <Dumbbell size={18} color={colors.warning} />
              ) : item.type === 'gym' ? (
                <Building2 size={18} color={colors.success} />
              ) : item.type === 'post' ? (
                <FileText size={18} color={colors.purple} />
              ) : (
                <User size={18} color={colors.primary} />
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
            <StatusBadge label={item.type.toUpperCase()} tone="muted" />
          </Pressable>
        )}
        ListEmptyComponent={
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            {query.trim().length < 2
              ? 'Type at least 2 characters to search GymSync.'
              : loading
              ? 'Searching...'
              : 'No matching results found.'}
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topControls: { padding: 14, paddingBottom: 8, gap: 10 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
  },
  input: { flex: 1, fontSize: 14.5 },
  hintBox: { flexDirection: 'row', alignItems: 'center', gap: 7, padding: 9, borderRadius: 10 },
  listContent: { padding: 14, paddingTop: 4, gap: 8 },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  iconWrap: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  meta: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: 14.5, fontWeight: '700' },
  sub: { fontSize: 12 },
  emptyText: { textAlign: 'center', padding: 28, fontSize: 13 },
});
