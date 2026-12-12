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
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/use-theme';
import { apiRequest } from '../../services/api';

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

const PERIODS: Array<{ key: Period; label: string }> = [
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'yearly', label: 'Yearly' },
];

const RankRow = memo(function RankRow({
  item,
  isMe,
  cardBg,
  borderColor,
  textColor,
  secondaryColor,
}: {
  item: RankedUser;
  isMe: boolean;
  cardBg: string;
  borderColor: string;
  textColor: string;
  secondaryColor: string;
}) {
  return (
    <View
      style={[
        styles.row,
        {
          backgroundColor: isMe ? 'rgba(59, 130, 246, 0.1)' : cardBg,
          borderColor: isMe ? '#3b82f6' : borderColor,
        },
      ]}
    >
      <View style={styles.rowLeft}>
        <Text style={[styles.posText, { color: item.rank <= 3 ? '#f59e0b' : secondaryColor }]}>
          #{item.rank}
        </Text>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarInitial}>{(item.name || 'U')[0].toUpperCase()}</Text>
        </View>
        <View style={styles.userMeta}>
          <Text style={[styles.userName, { color: textColor }]} numberOfLines={1}>
            {item.name}
            {isMe ? ' (You)' : ''}
          </Text>
          <View style={styles.userSubRow}>
            <Dumbbell size={11} color={secondaryColor} />
            <Text style={[styles.userSubText, { color: secondaryColor }]}>
              {item.exercisesCount}
            </Text>
            <Flame size={11} color="#f97316" />
            <Text style={[styles.userSubText, { color: secondaryColor }]}>{item.streak}d</Text>
            {item.missedDays > 0 ? (
              <Text style={styles.penaltyText}>-{item.penaltyPoints}</Text>
            ) : null}
          </View>
        </View>
      </View>

      <View style={styles.rowRight}>
        <Text style={[styles.leagueLabel, { color: item.leagueColor }]}>{item.league}</Text>
        <Text style={[styles.scoreLabel, { color: textColor }]}>{item.rankScore} pts</Text>
      </View>
    </View>
  );
});

export default function RankingsTabScreen() {
  const colors = useTheme();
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
      const res = await apiRequest<RankingsResponse>(`/users/rankings?${query}`);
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

  const renderItem = useCallback(
    ({ item }: { item: RankedUser }) => (
      <RankRow
        item={item}
        isMe={Boolean(userName && item.name.toLowerCase() === userName.toLowerCase())}
        cardBg={colors.backgroundElement}
        borderColor={colors.border}
        textColor={colors.text}
        secondaryColor={colors.textSecondary}
      />
    ),
    [colors, userName]
  );

  const keyExtractor = useCallback((item: RankedUser) => item.userId, []);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <FlatList
        data={data?.leaderboard || []}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        contentInsetAdjustmentBehavior="automatic"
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
            <View
              style={[
                styles.tabsWrap,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}
            >
              {PERIODS.map((p) => (
                <Pressable
                  key={p.key}
                  onPress={() => setPeriod(p.key)}
                  style={[
                    styles.tabBtn,
                    period === p.key && { backgroundColor: colors.primary },
                  ]}
                >
                  <Text
                    style={[
                      styles.tabText,
                      { color: period === p.key ? '#ffffff' : colors.textSecondary },
                    ]}
                  >
                    {p.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            {data?.topWinners?.length ? (
              <View
                style={[
                  styles.podiumCard,
                  { backgroundColor: colors.backgroundElement, borderColor: 'rgba(245, 158, 11, 0.35)' },
                ]}
              >
                <View style={styles.podiumTop}>
                  <View style={styles.podiumTitleRow}>
                    <Trophy size={15} color="#f59e0b" />
                    <Text style={styles.podiumTitle}>{data.periodLabel} Leaders</Text>
                  </View>
                  <Text style={[styles.daysLeft, { color: colors.textSecondary }]}>
                    {data.daysRemaining}d left
                  </Text>
                </View>

                <View style={styles.podiumRow}>
                  {data.topWinners.map((w, idx) => (
                    <View
                      key={w.userId}
                      style={[
                        styles.podiumSlot,
                        { backgroundColor: colors.inputBg },
                        idx === 0 && styles.podiumFirst,
                      ]}
                    >
                      <Text style={[styles.podiumRank, { color: w.leagueColor }]}>
                        #{w.rank} {w.league}
                      </Text>
                      <Text style={[styles.podiumName, { color: colors.text }]} numberOfLines={1}>
                        {w.name}
                      </Text>
                      <Text style={styles.podiumPts}>{w.rankScore} pts</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            <View style={styles.ruleBanner}>
              <Crown size={14} color="#3b82f6" />
              <Text style={[styles.ruleText, { color: colors.textSecondary }]}>
                Score = Daily XP + Exercises + Streak &minus; 15 pts/missed day
              </Text>
            </View>

            {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 12 }} /> : null}
          </View>
        }
        ListEmptyComponent={
          loading ? undefined : (
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              No ranked athletes for this period yet.
            </Text>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  listContent: {
    padding: 14,
    gap: 8,
  },
  headerBlock: {
    gap: 10,
    marginBottom: 4,
  },
  tabsWrap: {
    flexDirection: 'row',
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    height: 36,
    borderRadius: 9,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
  },
  podiumCard: {
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  podiumTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  podiumTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  podiumTitle: {
    color: '#f59e0b',
    fontSize: 13,
    fontWeight: '800',
  },
  daysLeft: {
    fontSize: 12,
    fontWeight: '600',
  },
  podiumRow: {
    flexDirection: 'row',
    gap: 8,
  },
  podiumSlot: {
    flex: 1,
    borderRadius: 10,
    borderCurve: 'continuous',
    padding: 8,
    alignItems: 'center',
    gap: 3,
  },
  podiumFirst: {
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.45)',
  },
  podiumRank: {
    fontSize: 11,
    fontWeight: '900',
  },
  podiumName: {
    fontSize: 12,
    fontWeight: '700',
  },
  podiumPts: {
    fontSize: 11,
    fontWeight: '800',
    color: '#3b82f6',
  },
  ruleBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(59, 130, 246, 0.08)',
  },
  ruleText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 11,
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
    gap: 10,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  posText: {
    width: 28,
    fontSize: 13,
    fontWeight: '900',
    textAlign: 'center',
  },
  avatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(59, 130, 246, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: '#3b82f6',
    fontSize: 14,
    fontWeight: '800',
  },
  userMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  userName: {
    fontSize: 14,
    fontWeight: '700',
  },
  userSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  userSubText: {
    fontSize: 11,
    fontWeight: '600',
  },
  penaltyText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ef4444',
  },
  rowRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  leagueLabel: {
    fontSize: 11,
    fontWeight: '800',
  },
  scoreLabel: {
    fontSize: 13,
    fontWeight: '800',
  },
  emptyText: {
    textAlign: 'center',
    padding: 24,
    fontSize: 13,
  },
});
