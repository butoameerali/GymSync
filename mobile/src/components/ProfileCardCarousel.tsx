import { Image } from 'expo-image';
import {
  Crown,
  Dumbbell,
  Flame,
  HeartPulse,
  Ruler,
  Scale,
  Trophy,
  Users,
  Zap,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  Dimensions,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { CardSettings, getCardColorTheme } from '../constants/cardThemes';

export interface ProfileCardCarouselProps {
  displayName: string;
  subtitle?: string;
  profilePic?: string | null;
  powerRating: number;
  rankLabel: string;
  leagueName: string;
  leagueColor: string;
  streak: number;
  workouts: number;
  points: number;
  heightVal: string;
  weightVal: string;
  baseVal: string;
  followersCount: number;
  followingCount: number;
  cardSettings: CardSettings;
  compact?: boolean;
  onEditProfile?: () => void;
  onOpenCardSettings?: () => void;
  onPressRank?: () => void;
}

const SCREEN_WIDTH = Dimensions.get('window').width;

export function ProfileCardCarousel({
  displayName,
  subtitle = 'Fitness & Strength Profile',
  profilePic,
  powerRating,
  rankLabel,
  leagueName,
  streak,
  workouts,
  points,
  heightVal,
  weightVal,
  baseVal,
  followersCount,
  followingCount,
  cardSettings,
  compact = false,
  onPressRank,
}: ProfileCardCarouselProps) {
  const flipProgress = useSharedValue(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const cardWidth = compact
    ? Math.min(SCREEN_WIDTH - 56, 330)
    : Math.min(SCREEN_WIDTH - 32, 372);
  const cardHeight = compact ? 420 : 470;

  const theme = getCardColorTheme(cardSettings.color);
  const design = cardSettings.design || 'metallic';

  const initials = displayName
    .split(' ')
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const toggleFlip = (target?: boolean) => {
    const next = typeof target === 'boolean' ? target : !isFlipped;
    setIsFlipped(next);
    flipProgress.value = withTiming(next ? 1 : 0, { duration: 480 });
  };

  const frontAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1200 },
      { rotateY: `${interpolate(flipProgress.value, [0, 1], [0, 180])}deg` },
    ],
  }));

  const backAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1200 },
      { rotateY: `${interpolate(flipProgress.value, [0, 1], [180, 360])}deg` },
    ],
  }));

  const statTiles = [
    cardSettings.showStreak !== false && {
      key: 'streak',
      icon: <Flame size={17} color="#f97316" />,
      val: String(streak),
      lbl: 'STREAK',
    },
    cardSettings.showWorkouts !== false && {
      key: 'workouts',
      icon: <Dumbbell size={17} color="#2563eb" />,
      val: String(workouts),
      lbl: 'WORKOUTS',
    },
    cardSettings.showXp !== false && {
      key: 'xp',
      icon: <Trophy size={17} color="#16a34a" />,
      val: points.toLocaleString(),
      lbl: 'XP POINTS',
    },
  ].filter(Boolean) as { key: string; icon: React.ReactNode; val: string; lbl: string }[];

  const designBorderWidth = design === 'neon' ? 3 : 2.5;

  return (
    <View style={[styles.wrapper, { width: cardWidth }]}>
      <Pressable
        onPress={() => toggleFlip()}
        style={[styles.flipStage, { width: cardWidth, height: cardHeight }]}
        accessibilityLabel="Tap card to flip between stats and portrait"
      >
        {/* ── FRONT FACE: Stats & Physical Specs Card ── */}
        <Animated.View
          style={[
            styles.cardFace,
            styles.flipFace,
            {
              width: cardWidth,
              height: cardHeight,
              backgroundColor: theme.surfaceBg,
              borderColor: theme.borderColor,
              borderWidth: designBorderWidth,
            },
            frontAnimatedStyle,
          ]}
        >
          {profilePic ? (
            <Image
              source={{ uri: profilePic }}
              style={styles.bgBlurPhoto}
              contentFit="cover"
              contentPosition="top"
              blurRadius={12}
            />
          ) : null}

          {design === 'metallic' ? (
            <View pointerEvents="none" style={styles.metallicSheen} />
          ) : null}
          {design === 'carbon' ? (
            <View pointerEvents="none" style={styles.carbonOverlay} />
          ) : null}

          <View
            pointerEvents="none"
            style={[
              styles.bgScrim,
              {
                backgroundColor: theme.isDark
                  ? 'rgba(2, 6, 23, 0.45)'
                  : 'rgba(255, 255, 255, 0.22)',
              },
            ]}
          />

          <View pointerEvents="none" style={styles.innerRim} />

          <View style={styles.cardContent}>
            <View style={styles.headerRow}>
              <View style={styles.headerTextCol}>
                <Text style={[styles.statsName, { color: theme.text }]} numberOfLines={1}>
                  {displayName}
                </Text>
                <Text style={[styles.statsSub, { color: theme.subText }]} numberOfLines={1}>
                  {subtitle}
                </Text>
              </View>
            </View>

            {cardSettings.showPowerRank !== false ? (
              <Pressable
                onPress={onPressRank}
                style={[styles.powerPill, { backgroundColor: theme.pillBg }]}
              >
                <View style={styles.powerPart}>
                  <Zap size={14} color={theme.pillText} />
                  <Text style={[styles.powerText, { color: theme.pillText }]}>
                    POWER {powerRating} OVR
                  </Text>
                </View>
                <View style={[styles.powerDivider, { backgroundColor: theme.pillText }]} />
                <View style={styles.powerPart}>
                  <Crown size={13} color={theme.pillText} />
                  <Text style={[styles.powerText, { color: theme.pillText }]}>
                    {rankLabel} &middot; {leagueName}
                  </Text>
                </View>
              </Pressable>
            ) : null}

            {statTiles.length > 0 ? (
              <View style={styles.statsGrid}>
                {statTiles.map((t) => (
                  <View
                    key={t.key}
                    style={[
                      styles.statTile,
                      { backgroundColor: theme.tileBg, borderColor: theme.tileBorder },
                    ]}
                  >
                    {t.icon}
                    <Text style={[styles.statVal, { color: theme.text }]}>{t.val}</Text>
                    <Text style={[styles.statLbl, { color: theme.subText }]}>{t.lbl}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {cardSettings.showPhysicalSpecs !== false ? (
              <View
                style={[
                  styles.physicalBox,
                  { backgroundColor: theme.tileBg, borderColor: theme.tileBorder },
                ]}
              >
                <Text style={[styles.physicalTitle, { color: theme.subText }]}>
                  PHYSICAL SPECS
                </Text>
                <View style={styles.physicalGrid}>
                  <View style={styles.physItem}>
                    <Ruler size={14} color={theme.subText} />
                    <Text style={[styles.physLbl, { color: theme.subText }]}>Height</Text>
                    <Text style={[styles.physVal, { color: theme.text }]} numberOfLines={1}>
                      {heightVal}
                    </Text>
                  </View>

                  <View style={[styles.physDivider, { backgroundColor: theme.tileBorder }]} />

                  <View style={styles.physItem}>
                    <Scale size={14} color={theme.subText} />
                    <Text style={[styles.physLbl, { color: theme.subText }]}>Weight</Text>
                    <Text style={[styles.physVal, { color: theme.text }]} numberOfLines={1}>
                      {weightVal}
                    </Text>
                  </View>

                  <View style={[styles.physDivider, { backgroundColor: theme.tileBorder }]} />

                  <View style={styles.physItem}>
                    <HeartPulse size={14} color={theme.subText} />
                    <Text style={[styles.physLbl, { color: theme.subText }]}>Base</Text>
                    <Text style={[styles.physVal, { color: theme.text }]} numberOfLines={1}>
                      {baseVal}
                    </Text>
                  </View>
                </View>
              </View>
            ) : null}

            {cardSettings.showSocialCounts !== false ? (
              <View
                style={[
                  styles.socialRow,
                  { backgroundColor: theme.tileBg, borderColor: theme.tileBorder },
                ]}
              >
                <View style={styles.socialPart}>
                  <Users size={14} color={theme.subText} />
                  <Text style={[styles.socialNum, { color: theme.text }]}>{followersCount}</Text>
                  <Text style={[styles.socialLbl, { color: theme.subText }]}>Followers</Text>
                </View>
                <View style={[styles.socialDivider, { backgroundColor: theme.tileBorder }]} />
                <View style={styles.socialPart}>
                  <Text style={[styles.socialNum, { color: theme.text }]}>{followingCount}</Text>
                  <Text style={[styles.socialLbl, { color: theme.subText }]}>Following</Text>
                </View>
              </View>
            ) : null}
          </View>
        </Animated.View>

        {/* ── BACK FACE: Full-Bleed Portrait Photo Card + Crown TOP Rank Badge ── */}
        <Animated.View
          style={[
            styles.cardFace,
            styles.flipFace,
            styles.photoCardOuter,
            {
              width: cardWidth,
              height: cardHeight,
              backgroundColor: theme.surfaceBg,
              borderColor: theme.borderColor,
              borderWidth: designBorderWidth,
            },
            backAnimatedStyle,
          ]}
        >
          <View style={[styles.photoFrame, { backgroundColor: theme.photoBg }]}>
            {profilePic ? (
              <Image
                source={{ uri: profilePic }}
                style={styles.fullPhoto}
                contentFit="cover"
                contentPosition="top"
              />
            ) : (
              <View style={styles.initialsWrap}>
                <Text style={styles.initialsText}>{initials}</Text>
              </View>
            )}

            <View pointerEvents="none" style={styles.photoBottomScrim} />

            {cardSettings.showPhotoRankBadge !== false ? (
              <Pressable onPress={onPressRank} style={styles.topRankBadge}>
                <View style={styles.topRankCrown}>
                  <Crown size={20} color="#fde047" fill="#eab308" />
                </View>
                <View style={[styles.topRankPill, { borderColor: theme.borderColor }]}>
                  <Text style={styles.topRankLbl}>TOP</Text>
                  <Text style={styles.topRankNum}>{rankLabel.replace('#', '')}</Text>
                </View>
              </Pressable>
            ) : null}

            <View style={styles.photoBottomCentered}>
              <Text style={styles.photoName} numberOfLines={1}>
                {displayName}
              </Text>
              {cardSettings.showMotto !== false ? (
                <Text style={styles.photoMotto} numberOfLines={1}>
                  {(cardSettings.motto || 'TRAIN HARD. GROW STRONGER.').toUpperCase()}
                </Text>
              ) : null}
            </View>
          </View>
        </Animated.View>
      </Pressable>

      {/* Tap to Flip Dots */}
      <View style={styles.dotsWrap}>
        <View style={styles.dotsRow}>
          <Pressable
            onPress={() => toggleFlip(false)}
            hitSlop={10}
            style={[
              styles.dot,
              !isFlipped
                ? [styles.dotActive, { backgroundColor: theme.borderColor }]
                : styles.dotInactive,
            ]}
            accessibilityLabel="Front Stats Card"
          />
          <Pressable
            onPress={() => toggleFlip(true)}
            hitSlop={10}
            style={[
              styles.dot,
              isFlipped
                ? [styles.dotActive, { backgroundColor: theme.borderColor }]
                : styles.dotInactive,
            ]}
            accessibilityLabel="Back Portrait Card"
          />
        </View>
        <Text style={styles.flipHintText}>Tap card to flip</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignSelf: 'center',
    gap: 8,
  },
  flipStage: {
    position: 'relative',
  },
  flipFace: {
    position: 'absolute',
    inset: 0,
    backfaceVisibility: 'hidden',
  },
  cardFace: {
    borderRadius: 24,
    borderCurve: 'continuous',
    overflow: 'hidden',
    position: 'relative',
    boxShadow: '0 18px 36px rgba(0, 0, 0, 0.3)',
  },
  bgBlurPhoto: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    opacity: 0.54,
  },
  metallicSheen: {
    position: 'absolute',
    top: -60,
    left: -80,
    width: 180,
    height: '160%',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    transform: [{ rotate: '24deg' }],
  },
  carbonOverlay: {
    position: 'absolute',
    inset: 0,
    backgroundColor: 'rgba(2, 6, 23, 0.28)',
  },
  bgScrim: {
    position: 'absolute',
    inset: 0,
  },
  innerRim: {
    position: 'absolute',
    inset: 6,
    borderRadius: 19,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.42)',
  },
  cardContent: {
    flex: 1,
    padding: 18,
    justifyContent: 'space-between',
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  headerTextCol: {
    flex: 1,
    minWidth: 0,
  },
  statsName: {
    fontSize: 21,
    fontWeight: '900',
    fontStyle: 'italic',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  statsSub: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  powerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 99,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.55)',
  },
  powerPart: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  powerText: {
    fontSize: 12.5,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  powerDivider: {
    width: 1.5,
    height: 14,
    opacity: 0.35,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  statTile: {
    flex: 1,
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 3,
  },
  statVal: {
    fontSize: 19,
    fontWeight: '900',
  },
  statLbl: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  physicalBox: {
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  physicalTitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  physicalGrid: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  physItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 4,
  },
  physDivider: {
    width: 1,
    height: 36,
  },
  physLbl: {
    fontSize: 11,
    fontWeight: '600',
  },
  physVal: {
    fontSize: 13.5,
    fontWeight: '900',
  },
  socialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 99,
    borderWidth: 1,
  },
  socialPart: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  socialNum: {
    fontSize: 13,
    fontWeight: '900',
  },
  socialLbl: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  socialDivider: {
    width: 1,
    height: 14,
  },
  photoCardOuter: {
    padding: 7,
  },
  photoFrame: {
    flex: 1,
    borderRadius: 17,
    borderCurve: 'continuous',
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.55)',
    position: 'relative',
  },
  fullPhoto: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
  },
  initialsWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsText: {
    color: 'rgba(255, 255, 255, 0.92)',
    fontSize: 58,
    fontWeight: '900',
    letterSpacing: 3,
  },
  photoBottomScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 150,
    backgroundColor: 'rgba(0, 0, 0, 0.54)',
  },
  photoBottomCentered: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 14,
    alignItems: 'center',
  },
  photoName: {
    fontSize: 20,
    fontWeight: '900',
    fontStyle: 'italic',
    textTransform: 'uppercase',
    color: '#ffffff',
    letterSpacing: 0.6,
    textAlign: 'center',
  },
  photoMotto: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: 'rgba(255, 255, 255, 0.92)',
    marginTop: 2,
    textAlign: 'center',
  },
  topRankBadge: {
    position: 'absolute',
    right: 14,
    bottom: 70,
    alignItems: 'center',
  },
  topRankCrown: {
    marginBottom: -5,
    zIndex: 2,
  },
  topRankPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 5,
    borderRadius: 11,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    backgroundColor: 'rgba(42, 30, 6, 0.92)',
  },
  topRankLbl: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: '#fef08a',
  },
  topRankNum: {
    fontSize: 22,
    fontWeight: '900',
    color: '#fde047',
    lineHeight: 24,
  },
  dotsWrap: {
    alignItems: 'center',
    gap: 4,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dot: {
    height: 8,
    borderRadius: 99,
  },
  dotActive: {
    width: 24,
  },
  dotInactive: {
    width: 8,
    backgroundColor: 'rgba(148, 163, 184, 0.45)',
  },
  flipHintText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94a3b8',
  },
});
