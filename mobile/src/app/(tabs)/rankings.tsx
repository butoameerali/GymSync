import { Href, useRouter } from 'expo-router';
import { Crown, Dumbbell, Flame, Trophy } from 'lucide-react-native';
import React, { memo, useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SegmentedTabs, UserAvatar } from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/use-theme';
import { apiGet } from '../../services/api';

type Period = 'weekly' | 'monthly' | 'yearly';

interface RankedUser {
  userId: string;
  name: string;
  rank: number;
  league: string;
  leagueColor: string;
  rankScore: number;
  exercisesCount: number;
  streak: number;
  missedDays: number;
  penaltyPoints: number;
}

interface RankingsResponse {
  period: Period;
  periodLabel: string;
  daysRemaining: number;
  topWinners: RankedUser[];
  leaderboard: RankedUser[];
  currentUserRank: RankedUser | null;
}

const RankRow = memo(function RankRow({
  item,
  isMe,
  onPress,
}: {
  item: RankedUser;
  isMe: boolean;
  onPress: () => void;
}) {
  const colors = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.row,
        {
          backgroundColor: isMe ? colors.primarySoft : colors.backgroundElement,
          borderColor: isMe ? colors.primary : colors.border,
        },
      ]}
    >
      <View style={styles.rowLeft}>
        <Text style={[styles.posText, { color: item.rank <= 3 ? colors.warning : colors.textSecondary }]}>
          #{item.rank}
        </Text>
        <UserAvatar name={item.name} size={34} />
        <View style={styles.userMeta}>
          <Text style={[styles.userName, { color: colors.text }]} numberOfLines={1}>
            {item.name}
            {isMe ? ' (You)' : ''}
          </Text>
          <View style={styles.userSubRow}>
            <Dumbbell size={11} color={colors.textSecondary} />
            <Text style={[styles.userSubText, { color: colors.textSecondary }]}>{item.exercisesCount}</Text>
            <Flame size={11} color="#f97316" />
            <Text style={[styles.userSubText, { color: colors.textSecondary }]}>{item.streak}d</Text>
            {item.missedDays > 0 ? (
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.danger }}>
                -{item.penaltyPoints}
              </Text>
            ) : null}
          </View>
        </View>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Text style={{ fontSize: 11, fontWeight: '800', color: item.leagueColor }}>{item.league}</Text>
        <Text style={{ fontSize: 13, fontWeight: '900', color: colors.text }}>{item.rankScore} pts</Text>
      </View>
    </Pressable>
  );
});

export default function RankingsTabScreen() {
  const colors = useTheme();
  const router = useRouter();
  const { userName } = useAuth();

  const [period, setPeriod] = useState<Period>('weekly');
  const [data, setData] = useState<RankingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadRankings = useCallback(async () => {
    try {
      const query = `period=${period}${
        userName && userName !== 'Guest User' ? `&userName=${encodeURIComponent(userName)}` : ''
      }`;
      const res = await apiGet<RankingsResponse>(`/users/rankings?${query}`);
      setData(res);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [period, userName]);

  useEffect(() => {
    setLoading(true);
    loadRankings();
  }, [loadRankings]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <FlatList
        data={data?.leaderboard || []}
        keyExtractor={(item) => item.userId}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadRankings();
            }}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <SegmentedTabs
              tabs={[
                { key: 'weekly', label: 'Weekly' },
                { key: 'monthly', label: 'Monthly' },
                { key: 'yearly', label: 'Yearly' },
              ]}
              value={period}
              onChange={setPeriod}
            />

            {data?.topWinners?.length ? (
              <View
                style={[
                  styles.podiumCard,
                  { backgroundColor: colors.backgroundElement, borderColor: 'rgba(245, 158, 11, 0.35)' },
                ]}
              >
                <View style={styles.podiumTop}>
                  <View style={styles.podiumTitleRow}>
                    <Trophy size={15} color={colors.warning} />
                    <Text style={{ color: colors.warning, fontSize: 13, fontWeight: '800' }}>
                      {data.periodLabel} Leaders
                    </Text>
                  </View>
                  <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '600' }}>
                    {data.daysRemaining}d left
                  </Text>
                </View>

                <View style={styles.podiumRow}>
                  {data.topWinners.map((w, idx) => (
                    <Pressable
                      key={w.userId}
                      onPress={() => router.push(`/profile/${encodeURIComponent(w.name)}` as Href)}
                      style={[
                        styles.podiumSlot,
                        { backgroundColor: colors.inputBg },
                        idx === 0 && { borderWidth: 1, borderColor: 'rgba(245, 158, 11, 0.45)' },
                      ]}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '900', color: w.leagueColor }}>
                        #{w.rank} {w.league}
                      </Text>
                      <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>
                        {w.name}
                      </Text>
                      <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '800' }}>
                        {w.rankScore} pts
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}

            <View style={[styles.ruleBanner, { backgroundColor: colors.primarySoft }]}>
              <Crown size={14} color={colors.primary} />
              <Text style={{ color: colors.textSecondary, flex: 1, fontSize: 12 }}>
                Score = Daily XP + Exercises + Streak &minus; 15 pts/missed day
              </Text>
            </View>

            {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 10 }} /> : null}
          </View>
        }
        renderItem={({ item }) => (
          <RankRow
            item={item}
            isMe={Boolean(userName && item.name.toLowerCase() === userName.toLowerCase())}
            onPress={() => router.push(`/profile/${encodeURIComponent(item.name)}` as Href)}
          />
        )}
        ListEmptyComponent={
          loading ? undefined : (
            <Text style={{ textAlign: 'center', padding: 24, fontSize: 13, color: colors.textSecondary }}>
              No ranked athletes for this period yet.
            </Text>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  listContent: { padding: 14, gap: 8 },
  headerBlock: { gap: 10, marginBottom: 4 },
  podiumCard: { borderRadius: 14, borderWidth: 1, padding: 12, gap: 10 },
  podiumTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  podiumTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  podiumRow: { flexDirection: 'row', gap: 8 },
  podiumSlot: { flex: 1, borderRadius: 10, padding: 8, alignItems: 'center', gap: 3 },
  ruleBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 11, borderRadius: 13, borderWidth: 1, gap: 10 },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
  posText: { width: 28, fontSize: 13, fontWeight: '900', textAlign: 'center' },
  userMeta: { flex: 1, minWidth: 0, gap: 2 },
  userName: { fontSize: 14, fontWeight: '700' },
  userSubRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  userSubText: { fontSize: 11, fontWeight: '600' },
});
