import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  buildSystemContext,
  getSkillUnlockClue,
  getTitleProgress,
  getTitleUnlockClue,
  type GameState,
  type SkillKey,
} from '../system';
import {
  PulseIconFrame,
  SystemIcon,
  getSkillIconName,
  getTitleIconName,
} from '../components/system';
import {
  ArtifactDetailModal,
  SkillTargetModal,
  type SkillRuntime,
} from './skills/SkillModals';

type SkillArtifactSelection =
  | { kind: 'title'; key: string }
  | { kind: 'skill'; key: SkillKey };

const fonts = {
  displayBold: 'ChakraPetch_700Bold',
  monoRegular: 'JetBrainsMono_400Regular',
  monoMedium: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
};

export default function SkillsScreen({
  game,
  onUseSkill,
}: {
  game: GameState;
  onUseSkill: (skillKey: SkillKey, questId?: string) => void;
}) {
  const activeSkills = game.skills.filter((skill) => skill.type === 'active');
  const equippedTitle = game.titles.find((title) => title.unlocked);
  const pendingQuests = game.quests.filter((quest) => quest.status === 'pending');
  const [targetingSkill, setTargetingSkill] = useState<SkillKey | null>(null);
  const [selectedArtifact, setSelectedArtifact] = useState<SkillArtifactSelection | null>(null);
  const now = Date.now();
  const skillEffects = buildSystemContext(game).skillEffects;
  const unlockedTitles = game.titles.filter((title) => title.unlocked).length;
  const unlockedSkills = activeSkills.filter((skill) => skill.unlocked).length;
  const selectedTitle = selectedArtifact?.kind === 'title'
    ? game.titles.find((title) => title.key === selectedArtifact.key) ?? null
    : null;
  const selectedSkill = selectedArtifact?.kind === 'skill'
    ? game.skills.find((skill) => skill.key === selectedArtifact.key) ?? null
    : null;

  function getSkillRuntime(skill: GameState['skills'][number]): SkillRuntime {
    const effect = skillEffects.find((item) => item.key === skill.key);
    const effectiveCost = effect?.cost ?? skill.mpCost;
    const effectiveCooldown = effect?.cooldownHours ?? skill.cooldownHours;
    const onCooldown = skill.cooldownUntil !== null && skill.cooldownUntil > now;
    const cooldownRemaining = onCooldown && skill.cooldownUntil
      ? Math.max(0, Math.ceil((skill.cooldownUntil - now) / 60000))
      : 0;
    const blockedReason = !skill.unlocked
      ? `LOCKED / ${skill.unlockRequirement}`
      : onCooldown
      ? `COOLDOWN / ${cooldownRemaining}m`
      : game.mp < effectiveCost
      ? `LOW MP / NEED ${effectiveCost}`
      : null;

    return {
      effectiveCost,
      effectiveCooldown,
      onCooldown,
      cooldownRemaining,
      blockedReason,
      ready: !blockedReason,
    };
  }

  function handleSkillActivate(skillKey: SkillKey) {
    if (skillKey === 'REROLL' || skillKey === 'BREAKDOWN') {
      if (pendingQuests.length === 0) return;
      if (pendingQuests.length === 1) {
        onUseSkill(skillKey, pendingQuests[0].id);
        setSelectedArtifact(null);
        return;
      }
      setSelectedArtifact(null);
      setTargetingSkill(skillKey);
      return;
    }
    onUseSkill(skillKey);
    setSelectedArtifact(null);
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.screenContent}>
      <Panel>
        <View style={styles.skillPanelHeaderRow}>
          <BracketLabel>TITLES</BracketLabel>
          <Text style={styles.artifactCount}>{unlockedTitles}/{game.titles.length} OWNED</Text>
        </View>
        <View style={styles.artifactGridCompact}>
          {game.titles.map((title) => {
            const progress = getTitleProgress(game, title.key);
            const progressPct = Math.min(100, Math.round((progress.current / progress.target) * 100));
            const mysteryName = title.unlocked ? title.name : '??? TITLE';
            const clue = getTitleUnlockClue(game, title.key);
            return (
              <Pressable
                key={title.key}
                onPress={() => setSelectedArtifact({ kind: 'title', key: title.key })}
                style={({ pressed }) => [
                  styles.artifactTile,
                  title.unlocked && styles.artifactTileUnlocked,
                  !title.unlocked && styles.artifactTileLocked,
                  pressed && styles.artifactPressed,
                ]}
              >
                <PulseIconFrame active={title.unlocked} style={[styles.skillIconDiamond, !title.unlocked && styles.skillIconDiamondLocked]}>
                  <SystemIcon
                    name={getTitleIconName(title)}
                    size={15}
                    color={title.unlocked ? '#02101F' : '#6BDBFF'}
                  />
                </PulseIconFrame>
                <View style={styles.artifactTileBody}>
                  <View style={styles.artifactLineTop}>
                    <Text style={styles.skillName} numberOfLines={1}>{mysteryName}</Text>
                    <Text style={styles.skillLevel}>{title.unlocked ? 'OWNED' : 'HIDDEN'}</Text>
                  </View>
                  <View style={styles.titleProgressTrackCompact}>
                    <View style={[styles.titleProgressFill, { width: `${progressPct}%` }]} />
                  </View>
                  <Text style={styles.artifactMeta} numberOfLines={1}>
                    {title.unlocked ? 'Unlocked' : clue}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </Panel>

      <Panel>
        <View style={styles.skillPanelHeaderRow}>
          <BracketLabel>SKILLS</BracketLabel>
          <Text style={styles.artifactCount}>{unlockedSkills}/{activeSkills.length} READY</Text>
        </View>
        <View style={styles.artifactListCompact}>
          {activeSkills.map((skill) => {
            const runtime = getSkillRuntime(skill);
            const mysteryName = skill.unlocked ? `${skill.name} / LV.${skill.level}` : '??? SKILL';
            return (
              <Pressable
                key={skill.key}
                onPress={() => setSelectedArtifact({ kind: 'skill', key: skill.key })}
                style={({ pressed }) => [
                  styles.artifactSkillRow,
                  runtime.ready && styles.artifactSkillRowReady,
                  !skill.unlocked && styles.artifactTileLocked,
                  pressed && styles.artifactPressed,
                ]}
              >
                <PulseIconFrame active={runtime.ready} style={styles.activeSkillIcon}>
                  <SystemIcon name={getSkillIconName(skill)} size={21} color="#C8F2FF" />
                </PulseIconFrame>
                <View style={styles.artifactTileBody}>
                  <View style={styles.artifactLineTop}>
                    <Text style={styles.skillName} numberOfLines={1}>{mysteryName}</Text>
                    <Text style={[styles.artifactState, runtime.ready && styles.artifactStateReady]}>
                      {runtime.ready ? 'READY' : skill.unlocked ? 'LIMIT' : 'HIDDEN'}
                    </Text>
                  </View>
                  <Text style={styles.artifactMeta} numberOfLines={1}>
                    {skill.unlocked ? runtime.blockedReason ?? `${runtime.effectiveCost} MP / CD ${runtime.effectiveCooldown}h` : getSkillUnlockClue(game, skill.key)}
                  </Text>
                </View>
                <SystemIcon name="chevron-right" size={18} color="rgba(186, 230, 253, 0.48)" />
              </Pressable>
            );
          })}
        </View>
      </Panel>

      {equippedTitle ? (
        <Panel>
          <View style={styles.equippedCompactRow}>
            <PulseIconFrame active style={styles.activeSkillIcon}>
              <SystemIcon name={getTitleIconName(equippedTitle)} size={20} color="#C8F2FF" />
            </PulseIconFrame>
            <View style={{ flex: 1 }}>
              <BracketLabel>EQUIPPED TITLE</BracketLabel>
              <Text style={styles.equippedTitleCompact}>{equippedTitle.name}</Text>
            </View>
            <Pressable onPress={() => setSelectedArtifact({ kind: 'title', key: equippedTitle.key })} style={styles.artifactMiniButton}>
              <Text style={styles.artifactMiniButtonText}>VIEW</Text>
            </Pressable>
          </View>
        </Panel>
      ) : null}

      {selectedTitle ? (
        <ArtifactDetailModal
          game={game}
          artifact={{ kind: 'title', item: selectedTitle }}
          onClose={() => setSelectedArtifact(null)}
        />
      ) : null}

      {selectedSkill ? (
        <ArtifactDetailModal
          game={game}
          artifact={{ kind: 'skill', item: selectedSkill, runtime: getSkillRuntime(selectedSkill) }}
          onClose={() => setSelectedArtifact(null)}
          onActivate={() => handleSkillActivate(selectedSkill.key)}
        />
      ) : null}

      {targetingSkill ? (
        <SkillTargetModal
          skillKey={targetingSkill}
          pendingQuests={pendingQuests}
          onClose={() => setTargetingSkill(null)}
          onSelect={(questId) => {
            onUseSkill(targetingSkill, questId);
            setTargetingSkill(null);
          }}
        />
      ) : null}
    </ScrollView>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.panel}>
      <CornerBrackets />
      {children}
    </View>
  );
}

function CornerBrackets() {
  return (
    <View pointerEvents="none" style={styles.cornerLayer}>
      <View style={[styles.cornerMark, styles.cornerTopLeft]} />
      <View style={[styles.cornerMark, styles.cornerTopRight]} />
      <View style={[styles.cornerMark, styles.cornerBottomLeft]} />
      <View style={[styles.cornerMark, styles.cornerBottomRight]} />
    </View>
  );
}

function BracketLabel({ children }: { children: React.ReactNode }) {
  return <Text style={styles.bracketLabel}>[ {children} ]</Text>;
}

const styles = StyleSheet.create({
  screenContent: {
    paddingBottom: 138,
    gap: 12,
  },
  panel: {
    borderWidth: 1,
    borderRadius: 0,
    borderColor: 'rgba(107, 219, 255, 0.34)',
    backgroundColor: 'rgba(7, 24, 48, 0.84)',
    padding: 16,
    shadowColor: '#6BDBFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
  },
  cornerLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  cornerMark: {
    position: 'absolute',
    width: 11,
    height: 11,
    borderColor: '#C8F2FF',
  },
  cornerTopLeft: {
    top: -1,
    left: -1,
    borderTopWidth: 2,
    borderLeftWidth: 2,
  },
  cornerTopRight: {
    top: -1,
    right: -1,
    borderTopWidth: 2,
    borderRightWidth: 2,
  },
  cornerBottomLeft: {
    bottom: -1,
    left: -1,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
  },
  cornerBottomRight: {
    right: -1,
    bottom: -1,
    borderRightWidth: 2,
    borderBottomWidth: 2,
  },
  bracketLabel: {
    color: '#C8F2FF',
    fontFamily: fonts.displayBold,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2.2,
    textTransform: 'uppercase',
  },
  bodyText: {
    color: '#CBD5E1',
    fontFamily: fonts.monoRegular,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 10,
  },
  skillPanelHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingBottom: 14,
  },
  artifactCount: {
    color: 'rgba(186, 230, 253, 0.48)',
    fontFamily: fonts.monoBold,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.1,
  },
  artifactGridCompact: {
    gap: 8,
  },
  artifactListCompact: {
    gap: 8,
  },
  artifactTile: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.22)',
    backgroundColor: 'rgba(7, 24, 48, 0.56)',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  artifactTileUnlocked: {
    borderColor: 'rgba(196, 181, 253, 0.52)',
    backgroundColor: 'rgba(107, 219, 255, 0.08)',
    shadowColor: '#C4B5FD',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
  },
  artifactTileLocked: {
    opacity: 0.62,
  },
  artifactPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.992 }],
  },
  artifactSkillRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.18)',
    backgroundColor: 'rgba(2, 10, 24, 0.48)',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  artifactSkillRowReady: {
    borderColor: 'rgba(107, 219, 255, 0.46)',
    backgroundColor: 'rgba(14, 165, 233, 0.1)',
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
  },
  artifactTileBody: {
    flex: 1,
    minWidth: 0,
  },
  artifactLineTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  artifactMeta: {
    marginTop: 4,
    color: 'rgba(219, 243, 255, 0.46)',
    fontFamily: fonts.monoRegular,
    fontSize: 9,
    fontWeight: '600',
    lineHeight: 13,
  },
  artifactState: {
    color: 'rgba(219, 243, 255, 0.38)',
    fontFamily: fonts.monoBold,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1,
  },
  artifactStateReady: {
    color: '#5BFFA0',
    textShadowColor: 'rgba(91, 255, 160, 0.55)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  skillIconDiamond: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#6BDBFF',
    backgroundColor: 'rgba(107, 219, 255, 0.9)',
    shadowColor: '#6BDBFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.32,
    shadowRadius: 10,
  },
  skillIconDiamondLocked: {
    backgroundColor: 'transparent',
    opacity: 0.9,
  },
  skillLevel: {
    color: 'rgba(219, 243, 255, 0.5)',
    fontFamily: fonts.monoMedium,
    fontSize: 8,
    fontWeight: '500',
  },
  skillName: {
    color: '#DBF3FF',
    fontFamily: fonts.displayBold,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  skillDesc: {
    marginTop: 4,
    color: 'rgba(219, 243, 255, 0.55)',
    fontFamily: fonts.monoRegular,
    fontSize: 9,
    fontWeight: '400',
    lineHeight: 13.5,
  },
  titleProgressTrackCompact: {
    height: 3,
    marginTop: 7,
    backgroundColor: 'rgba(107, 219, 255, 0.1)',
    overflow: 'hidden',
  },
  titleProgressTrackDetail: {
    height: 5,
    marginTop: 14,
    marginBottom: 12,
    backgroundColor: 'rgba(107, 219, 255, 0.12)',
    overflow: 'hidden',
  },
  titleProgressFill: {
    height: 4,
    backgroundColor: '#C4B5FD',
  },
  activeSkillIcon: {
    width: 34,
    height: 34,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#6BDBFF',
    backgroundColor: 'rgba(107, 219, 255, 0.1)',
    shadowColor: '#6BDBFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
  },
  equippedCompactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  equippedTitleCompact: {
    marginTop: 5,
    color: '#C8F2FF',
    fontFamily: fonts.displayBold,
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1.2,
    textShadowColor: 'rgba(107, 219, 255, 0.75)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  artifactMiniButton: {
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.42)',
    backgroundColor: 'rgba(107, 219, 255, 0.08)',
    paddingHorizontal: 12,
  },
  artifactMiniButtonText: {
    color: '#BAE6FD',
    fontFamily: fonts.monoBold,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.3,
  },
});
