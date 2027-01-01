import { BookOpen, Newspaper } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../hooks/use-theme';
import { apiGet } from '../services/api';
import { asArray, formatShortDate, stripMarkdown } from '../utils/format';
import { EmptyState, ModalSheet, StatusBadge } from './ui/Primitives';

interface ArticleItem {
  _id: string;
  title: string;
  category?: string;
  summary?: string;
  content?: string;
  authorName?: string;
  readTime?: string | number;
  createdAt?: string;
}

export function ArticlesTab() {
  const colors = useTheme();
  const [articles, setArticles] = useState<ArticleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<ArticleItem | null>(null);

  const loadArticles = useCallback(async () => {
    try {
      const data = await apiGet<ArticleItem[] | { articles?: ArticleItem[] }>('/articles');
      setArticles(asArray<ArticleItem>(data, 'articles'));
    } catch {
      setArticles([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadArticles();
  }, [loadArticles]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={articles}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => setSelected(item)}
            style={[
              styles.card,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}
          >
            <View style={styles.rowBetween}>
              <StatusBadge label={item.category || 'Guide'} tone="primary" icon={<BookOpen size={10} color={colors.primary} />} />
              {item.readTime ? (
                <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>{item.readTime} min read</Text>
              ) : null}
            </View>
            <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 19 }} numberOfLines={3}>
              {item.summary || stripMarkdown(item.content || '').slice(0, 160)}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>
              {[item.authorName || 'GymSync Editorial', formatShortDate(item.createdAt)].filter(Boolean).join(' • ')}
            </Text>
          </Pressable>
        )}
        ListEmptyComponent={
          <EmptyState
            icon={<Newspaper size={24} color={colors.textSecondary} />}
            title="No Articles Published Yet"
            message="Training, recovery, and nutrition guides from GymSync instructors will appear here."
          />
        }
      />

      <ModalSheet
        visible={Boolean(selected)}
        title={selected?.title || ''}
        subtitle={selected ? [selected.category, selected.authorName].filter(Boolean).join(' • ') : undefined}
        onClose={() => setSelected(null)}
      >
        <Text style={{ color: colors.text, fontSize: 14, lineHeight: 22 }}>
          {stripMarkdown(selected?.content || selected?.summary || '')}
        </Text>
      </ModalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  list: { padding: 14, gap: 11 },
  card: { padding: 14, borderRadius: 16, borderWidth: 1, gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 16, fontWeight: '800' },
});
