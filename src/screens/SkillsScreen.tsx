import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  buildSystemContext,
  getRecoveredMp,
  getSkillUnlockClue,
  getTitleProgress,
  getTitleUnlockClue,
  type GameState,
  type SkillKey,
} from '../system';
import { buildProofDexEntries } from '../proofDex';
import {
  PulseIconFrame,
  SystemIcon,
  getSkillIconName,
  getTitleIconName,
} from '../components/system';
import {
  SegmentedControl,
  type SegmentOption,
} from '../components/app-shell/SegmentedControl';
import { useSystemTheme } from '../components/app-shell/SystemThemeProvider';
import {
  getSkillMechanicLine,
  getTitleMechanicLine,
} from '../mechanicCopy';
import {
  ArtifactDetailModal,
  SkillConfirmModal,
  SkillTargetModal,
  type SkillRuntime,
} from './skills/SkillModals';
import {
  getClassEvolutionSignal,
  getSkillBranchFlavor,
  getSkillBranchPreview,
  getTitleEvolutionBadge,
} from './skills/evolutionCopy';

type SkillArtifactSelection =
  | { kind: 'title'; key: string }
  | { kind: 'skill'; key: SkillKey };

type PendingSkillActivation = {
  skillKey: SkillKey;
  questId?: string;
};

type SkillSection = 'class' | 'titles' | 'skills' | 'proofdex' | 'equipped';

const fonts = {
  displayBold: 'ChakraPetch_700Bold',
  monoRegular: 'JetBrainsMono_400Regular',
  monoMedium: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
};

const QUEST_TARGETED_SKILLS: SkillKey[] = ['BREAKDOWN', 'REROLL', 'TIME_EXTEND'];

export default function SkillsScreen({
  game,
  onUseSkill,
  onEquipTitle,
}: {
  game: GameState;
  onUseSkill: (skillKey: SkillKey, questId?: string) => void;
  onEquipTitle: (titleKey: string) => void;
}) {
  const theme = useSystemTheme();
  const activeSkills = game.skills.filter((skill) => skill.type === 'active');
  const passiveSkills = game.skills.filter((skill) => skill.type === 'passive' && skill.unlocked);
  const proofDexEntries = buildProofDexEntries(game);
  const unlockedProofDexEntries = proofDexEntries.filter((entry) => entry.unlocked).length;
  const equippedTitle = game.titles.find((title) => title.key === game.equippedTitleKey && title.unlocked)
    ?? game.titles.find((title) => title.unlocked);
  const pendingQuests = game.quests.filter((quest) => quest.status === 'pending');
  const [selectedSection, setSelectedSection] = useState<SkillSection>('class');
  const [targetingSkill, setTargetingSkill] = useState<SkillKey | null>(null);
  const [pendingActivation, setPendingActivation] = useState<PendingSkillActivation | null>(null);
  const [selectedArtifact, setSelectedArtifact] = useState<SkillArtifactSelection | null>(null);
  const now = Date.now();
  const systemContext = buildSystemContext(game);
  const skillEffects = systemContext.skillEffects;
  const unlockedTitles = game.titles.filter((title) => title.unlocked).length;
  const unlockedSkills = activeSkills.filter((skill) => skill.unlocked).length;
  const classSignal = getClassEvolutionSignal(game);
  const branchPreview = getSkillBranchPreview(activeSkills);
  const selectedTitle = selectedArtifact?.kind === 'title'
    ? game.titles.find((title) => title.key === selectedArtifact.key) ?? null
    : null;
  const selectedSkill = selectedArtifact?.kind === 'skill'
    ? game.skills.find((skill) => skill.key === selectedArtifact.key) ?? null
    : null;
  const confirmingSkill = pendingActivation
    ? game.skills.find((skill) => skill.key === pendingActivation.skillKey) ?? null
    : null;
  const targetingSkillItem = targetingSkill
    ? game.skills.find((skill) => skill.key === targetingSkill) ?? null
    : null;
  const confirmingQuest = pendingActivation?.questId
    ? pendingQuests.find((quest) => quest.id === pendingActivation.questId)
    : undefined;
  const sectionOptions: SegmentOption<SkillSection>[] = [
    { key: 'class', label: 'Class', meta: classSignal.badge },
    { key: 'titles', label: 'Titles', meta: `${unlockedTitles}/${game.titles.length}` },
    { key: 'skills', label: 'Skills', meta: `${unlockedSkills}/${activeSkills.length}` },
    { key: 'proofdex', label: 'Proof Dex', meta: `${unlockedProofDexEntries}/${proofDexEntries.length}` },
  ];

  if (equippedTitle) {
    sectionOptions.push({ key: 'equipped', label: 'Equipped', meta: 'SYNC' });
  }

  const visibleSection: SkillSection = selectedSection === 'equipped' && !equippedTitle
    ? 'class'
    : selectedSection;
  const sectionReadout = {
    class: {
      label: 'CLASS SIGNAL',
      value: classSignal.name,
      meta: classSignal.badge,
    },
    titles: {
      label: 'TITLE ARCHIVE',
      value: `${unlockedTitles}/${game.titles.length} unlocked`,
      meta: 'GRID',
    },
    skills: {
      label: 'ACTIVE SKILLS',
      value: `${unlockedSkills}/${activeSkills.length} active / ${passiveSkills.length} passive`,
      meta: 'LIST',
    },
    proofdex: {
      label: 'PROOF DEX',
      value: `${unlockedProofDexEntries}/${proofDexEntries.length} proof signals`,
      meta: 'DEX',
    },
    equipped: {
      label: 'EQUIPPED TITLE',
      value: equippedTitle?.name ?? 'No title signal',
      meta: equippedTitle ? 'SYNCED' : 'EMPTY',
    },
  }[visibleSection];

  function getSkillRuntime(skill: GameState['skills'][number]): SkillRuntime {
    const effect = skillEffects.find((item) => item.key === skill.key);
    const effectiveCost = effect?.cost ?? skill.mpCost;
    const effectiveCooldown = effect?.cooldownHours ?? skill.cooldownHours;
    const recoveredMp = getRecoveredMp(game, now);
    const onCooldown = skill.cooldownUntil !== null && skill.cooldownUntil > now;
    const cooldownRemaining = onCooldown && skill.cooldownUntil
      ? Math.max(0, Math.ceil((skill.cooldownUntil - now) / 60000))
      : 0;
    const blockedReason = !skill.unlocked
      ? `LOCKED / ${skill.unlockRequirement}`
      : skill.type !== 'active'
      ? 'PASSIVE / ALWAYS ON'
      : QUEST_TARGETED_SKILLS.includes(skill.key) && pendingQuests.length === 0
      ? 'NO ACTIVE QUEST / OPEN QUESTS AFTER THE NEXT GATE'
      : onCooldown
      ? `COOLDOWN / ${cooldownRemaining}m`
      : recoveredMp < effectiveCost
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
        setPendingActivation({ skillKey, questId: pendingQuests[0].id });
        setSelectedArtifact(null);
        return;
      }
      setSelectedArtifact(null);
      setTargetingSkill(skillKey);
      return;
    }
    setPendingActivation({ skillKey });
    setSelectedArtifact(null);
  }

  function confirmSkillActivation() {
    if (!pendingActivation) return;
    onUseSkill(pendingActivation.skillKey, pendingActivation.questId);
    setPendingActivation(null);
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.screenContent}>
      <Panel>
        <View style={styles.skillPanelHeaderRow}>
          <BracketLabel>{theme.surfaceNoun} / MATRIX</BracketLabel>
          <Text style={[styles.artifactCount, { color: theme.textMuted }]}>{sectionReadout.meta}</Text>
        </View>
        <SegmentedControl
          options={sectionOptions}
          value={visibleSection}
          onChange={setSelectedSection}
        />
        <View style={[styles.sectionReadout, { borderColor: theme.accentSoft, backgroundColor: theme.surface }]}>
          <View style={styles.sectionReadoutCopy}>
            <Text style={[styles.sectionReadoutLabel, { color: theme.textMuted }]}>{sectionReadout.label}</Text>
            <Text style={[styles.sectionReadoutValue, { color: theme.text, textShadowColor: theme.accentGlow }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
              {sectionReadout.value}
            </Text>
          </View>
          <SystemIcon
            name={visibleSection === 'equipped' && equippedTitle ? getTitleIconName(equippedTitle) : 'diamond-stone'}
            size={20}
            color={theme.secondary}
          />
        </View>
      </Panel>

      {visibleSection === 'class' ? (
        <Panel>
          <View style={styles.skillPanelHeaderRow}>
            <BracketLabel>{theme.surfaceNoun} / EVOLUTION</BracketLabel>
            <Text style={[styles.artifactCount, { color: theme.textMuted }]}>{classSignal.badge}</Text>
          </View>
          <View style={[styles.evolutionPathCard, { borderColor: theme.accentSoft, backgroundColor: theme.surface, borderRadius: theme.panelRadius }]}>
            <View style={styles.evolutionPathHeader}>
              <View style={styles.evolutionPathMain}>
                <Text style={[styles.evolutionPathLabel, { color: theme.textMuted }]}>CLASS PATH</Text>
                <Text style={[styles.evolutionPathName, { color: theme.text, textShadowColor: theme.accentGlow }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
                  {classSignal.name}
                </Text>
              </View>
              <SystemIcon name="diamond-stone" size={22} color={theme.secondary} />
            </View>
            <Text style={[styles.evolutionPathCopy, { color: theme.textMuted }]} numberOfLines={2}>{classSignal.next}</Text>
            <View style={styles.branchPreviewGrid}>
              {classSignal.clues.map((clue) => (
                <View key={clue.label} style={[styles.branchPreviewChip, { borderColor: theme.secondarySoft, backgroundColor: theme.surface, borderRadius: theme.panelRadius }]}>
                  <Text style={[styles.branchPreviewName, { color: theme.text }]} numberOfLines={1}>{clue.value}</Text>
                  <Text style={[styles.branchPreviewBadge, { color: theme.secondary }]} numberOfLines={1}>{clue.label}</Text>
                </View>
              ))}
            </View>
            <View style={styles.branchPreviewGrid}>
              {branchPreview.map((branch) => (
                <View key={branch.key} style={[styles.branchPreviewChip, { borderColor: theme.accentSoft, backgroundColor: theme.accentDim, borderRadius: theme.panelRadius }]}>
                  <Text style={[styles.branchPreviewName, { color: theme.text }]} numberOfLines={1}>{branch.name}</Text>
                  <Text style={[styles.branchPreviewBadge, { color: theme.secondary }]} numberOfLines={1}>{branch.badge}</Text>
                </View>
              ))}
            </View>
          </View>
          {!equippedTitle ? (
            <View style={[styles.equippedInlineNotice, { borderColor: theme.secondarySoft, backgroundColor: theme.secondarySoft, borderRadius: theme.panelRadius }]}>
              <Text style={[styles.equippedInlineLabel, { color: theme.secondary }]}>EQUIPPED TITLE</Text>
              <Text style={[styles.equippedInlineCopy, { color: theme.textMuted }]}>No unlocked title signal is currently equipped.</Text>
            </View>
          ) : null}
        </Panel>
      ) : null}

      {visibleSection === 'titles' ? (
        <Panel>
          <View style={styles.skillPanelHeaderRow}>
            <BracketLabel>{theme.surfaceNoun} / TITLES</BracketLabel>
            <Text style={[styles.artifactCount, { color: theme.textMuted }]}>{unlockedTitles}/{game.titles.length} OWNED</Text>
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
                    {
                      borderColor: title.unlocked ? theme.secondarySoft : theme.accentSoft,
                      backgroundColor: title.unlocked ? theme.accentDim : theme.surface,
                      borderRadius: theme.panelRadius,
                    },
                    !title.unlocked && styles.artifactTileLocked,
                    pressed && styles.artifactPressed,
                  ]}
                >
                  <PulseIconFrame
                    active={title.unlocked}
                    style={[
                      styles.skillIconDiamond,
                      { borderColor: theme.accent, backgroundColor: title.unlocked ? theme.accent : 'transparent', shadowColor: theme.shadow },
                      !title.unlocked && styles.skillIconDiamondLocked,
                    ]}
                  >
                    <SystemIcon
                      name={getTitleIconName(title)}
                      size={15}
                      color={title.unlocked ? theme.accentText : theme.accent}
                    />
                  </PulseIconFrame>
                  <View style={styles.artifactTileBody}>
                    <View style={styles.artifactLineTop}>
                      <Text style={[styles.skillName, { color: theme.text }]} numberOfLines={1}>{mysteryName}</Text>
                      <Text style={[styles.skillLevel, { color: theme.textMuted }]}>{getTitleEvolutionBadge(title)}</Text>
                    </View>
                    <View style={styles.titleProgressTrackCompact}>
                      <View style={[styles.titleProgressFill, { width: `${progressPct}%`, backgroundColor: theme.secondary }]} />
                    </View>
                    <Text style={[styles.artifactMeta, { color: theme.textMuted }]} numberOfLines={1}>
                      {title.unlocked ? getTitleMechanicLine(game, title.key) : clue}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </Panel>
      ) : null}

      {visibleSection === 'skills' ? (
        <Panel>
          <View style={styles.skillPanelHeaderRow}>
            <BracketLabel>{theme.surfaceNoun} / SKILLS</BracketLabel>
            <Text style={[styles.artifactCount, { color: theme.textMuted }]}>{unlockedSkills}/{activeSkills.length} READY</Text>
          </View>
          <View style={styles.artifactListCompact}>
            {activeSkills.map((skill) => {
              const runtime = getSkillRuntime(skill);
              const mysteryName = skill.unlocked ? `${skill.name} / LV.${skill.level}` : '??? SKILL';
              const branch = getSkillBranchFlavor(skill);
              return (
                <Pressable
                  key={skill.key}
                  onPress={() => setSelectedArtifact({ kind: 'skill', key: skill.key })}
                  style={({ pressed }) => [
                    styles.artifactSkillRow,
                    {
                      borderColor: runtime.ready ? theme.accentGlow : theme.accentSoft,
                      backgroundColor: runtime.ready ? theme.accentDim : theme.surface,
                      borderRadius: theme.panelRadius,
                      shadowColor: theme.shadow,
                    },
                    !skill.unlocked && styles.artifactTileLocked,
                    pressed && styles.artifactPressed,
                  ]}
                >
                  <PulseIconFrame active={runtime.ready} style={[styles.activeSkillIcon, { borderColor: theme.accent, backgroundColor: theme.accentDim, shadowColor: theme.shadow }]}>
                    <SystemIcon name={getSkillIconName(skill)} size={21} color={theme.text} />
                  </PulseIconFrame>
                  <View style={styles.artifactTileBody}>
                    <View style={styles.artifactLineTop}>
                      <Text style={[styles.skillName, { color: theme.text }]} numberOfLines={1}>{mysteryName}</Text>
                      <Text style={[styles.artifactState, { color: runtime.ready ? theme.accent : theme.textMuted }, runtime.ready && { textShadowColor: theme.accentGlow }]}>
                        {runtime.ready ? 'READY' : skill.unlocked ? 'LIMIT' : 'HIDDEN'}
                      </Text>
                    </View>
                    <View style={styles.skillBranchRow}>
                      <Text style={[styles.skillBranchName, { color: theme.secondary }]} numberOfLines={1}>{branch.name}</Text>
                      <Text style={[styles.skillBranchTag, { color: theme.textMuted }]} numberOfLines={1}>{branch.badge}</Text>
                    </View>
                    <Text style={[styles.artifactMeta, { color: theme.textMuted }]} numberOfLines={1}>
                      {skill.unlocked ? runtime.blockedReason ?? `${runtime.effectiveCost} MP / CD ${runtime.effectiveCooldown}h` : getSkillUnlockClue(game, skill.key)}
                    </Text>
                  </View>
                  <SystemIcon name="chevron-right" size={18} color={theme.textMuted} />
                </Pressable>
              );
            })}
            {passiveSkills.length > 0 ? (
              <Text style={[styles.passiveSectionLabel, { color: theme.secondary }]}>PASSIVE ARTIFACTS</Text>
            ) : null}
            {passiveSkills.map((skill) => {
              const branch = getSkillBranchFlavor(skill);
              return (
                <Pressable
                  key={skill.key}
                  onPress={() => setSelectedArtifact({ kind: 'skill', key: skill.key })}
                  style={({ pressed }) => [
                    styles.artifactSkillRow,
                    { borderColor: theme.secondarySoft, backgroundColor: theme.secondarySoft, borderRadius: theme.panelRadius },
                    pressed && styles.artifactPressed,
                  ]}
                >
                  <PulseIconFrame active={false} style={[styles.activeSkillIcon, { borderColor: theme.secondary, backgroundColor: theme.secondarySoft, shadowColor: theme.secondary }]}>
                    <SystemIcon name={getSkillIconName(skill)} size={21} color={theme.secondary} />
                  </PulseIconFrame>
                  <View style={styles.artifactTileBody}>
                    <View style={styles.artifactLineTop}>
                      <Text style={[styles.skillName, { color: theme.text }]} numberOfLines={1}>{skill.name} / PASSIVE</Text>
                      <Text style={[styles.artifactState, { color: theme.secondary }]}>ON</Text>
                    </View>
                    <View style={styles.skillBranchRow}>
                      <Text style={[styles.skillBranchName, { color: theme.secondary }]} numberOfLines={1}>{branch.name}</Text>
                      <Text style={[styles.skillBranchTag, { color: theme.textMuted }]} numberOfLines={1}>{branch.badge}</Text>
                    </View>
                    <Text style={[styles.artifactMeta, { color: theme.textMuted }]} numberOfLines={1}>
                      {getSkillMechanicLine(skill.key) ?? skill.desc.replace(/^Passive\.\s*/i, '')}
                    </Text>
                  </View>
                  <SystemIcon name="chevron-right" size={18} color={theme.textMuted} />
                </Pressable>
              );
            })}
          </View>
        </Panel>
      ) : null}

      {visibleSection === 'proofdex' ? (
        <Panel>
          <View style={styles.skillPanelHeaderRow}>
            <BracketLabel>{theme.surfaceNoun} / PROOF DEX</BracketLabel>
            <Text style={[styles.artifactCount, { color: theme.textMuted }]}>{unlockedProofDexEntries}/{proofDexEntries.length} FOUND</Text>
          </View>
          <View style={styles.artifactListCompact}>
            {proofDexEntries.map((entry) => {
              const progressPct = Math.min(100, Math.round((entry.progress / entry.target) * 100));
              return (
                <View
                  key={entry.key}
                  style={[
                    styles.artifactSkillRow,
                    {
                      borderColor: entry.unlocked ? theme.secondarySoft : theme.accentSoft,
                      backgroundColor: entry.unlocked ? theme.secondarySoft : theme.surface,
                      borderRadius: theme.panelRadius,
                    },
                    !entry.unlocked && styles.artifactTileLocked,
                  ]}
                >
                  <PulseIconFrame active={entry.unlocked} style={[styles.activeSkillIcon, { borderColor: theme.secondary, backgroundColor: theme.secondarySoft, shadowColor: theme.secondary }]}>
                    <SystemIcon name="diamond-stone" size={21} color={theme.secondary} />
                  </PulseIconFrame>
                  <View style={styles.artifactTileBody}>
                    <View style={styles.artifactLineTop}>
                      <Text style={[styles.skillName, { color: theme.text }]} numberOfLines={1}>{entry.name}</Text>
                      <Text style={[styles.artifactState, { color: entry.unlocked ? theme.secondary : theme.textMuted }]}>{entry.unlocked ? 'FOUND' : 'LOCKED'}</Text>
                    </View>
                    <View style={styles.titleProgressTrackCompact}>
                      <View style={[styles.titleProgressFill, { width: `${progressPct}%`, backgroundColor: theme.secondary }]} />
                    </View>
                    <Text style={[styles.artifactMeta, { color: theme.textMuted }]} numberOfLines={1}>
                      {entry.sourceLabel} / {entry.progress}/{entry.target}
                    </Text>
                    <Text style={[styles.artifactMeta, { color: theme.textMuted }]} numberOfLines={1}>
                      {entry.unlocked ? entry.cue : entry.description}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </Panel>
      ) : null}

      {visibleSection === 'equipped' && equippedTitle ? (
        <Panel>
          <View style={styles.equippedCompactRow}>
            <PulseIconFrame active style={[styles.activeSkillIcon, { borderColor: theme.accent, backgroundColor: theme.accentDim, shadowColor: theme.shadow }]}>
              <SystemIcon name={getTitleIconName(equippedTitle)} size={20} color={theme.text} />
            </PulseIconFrame>
            <View style={{ flex: 1 }}>
              <BracketLabel>{theme.surfaceNoun} / EQUIPPED TITLE</BracketLabel>
              <Text style={[styles.equippedTitleCompact, { color: theme.text, textShadowColor: theme.accentGlow }]}>{equippedTitle.name}</Text>
            </View>
            <Pressable onPress={() => setSelectedArtifact({ kind: 'title', key: equippedTitle.key })} style={[styles.artifactMiniButton, { borderColor: theme.accentGlow, backgroundColor: theme.accentDim, borderRadius: theme.panelRadius }]}>
              <Text style={[styles.artifactMiniButtonText, { color: theme.text }]}>VIEW</Text>
            </Pressable>
          </View>
        </Panel>
      ) : null}

      {selectedTitle ? (
        <ArtifactDetailModal
          game={game}
          artifact={{ kind: 'title', item: selectedTitle }}
          onClose={() => setSelectedArtifact(null)}
          onEquipTitle={(titleKey) => {
            onEquipTitle(titleKey);
            setSelectedArtifact(null);
          }}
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

      {targetingSkill && targetingSkillItem ? (
        <SkillTargetModal
          skillKey={targetingSkill}
          pendingQuests={pendingQuests}
          runtime={getSkillRuntime(targetingSkillItem)}
          onClose={() => setTargetingSkill(null)}
          onSelect={(questId) => {
            setTargetingSkill(null);
            setPendingActivation({ skillKey: targetingSkill, questId });
          }}
        />
      ) : null}

      {confirmingSkill ? (
        <SkillConfirmModal
          skill={confirmingSkill}
          runtime={getSkillRuntime(confirmingSkill)}
          targetQuest={confirmingQuest}
          onClose={() => setPendingActivation(null)}
          onConfirm={confirmSkillActivation}
        />
      ) : null}
    </ScrollView>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  const theme = useSystemTheme();
  return (
    <View
      style={[
        styles.panel,
        {
          borderColor: theme.accentGlow,
          backgroundColor: theme.panel,
          borderRadius: theme.panelRadius,
          shadowColor: theme.shadow,
          paddingLeft: 16 + theme.panelInset,
        },
      ]}
    >
      <CornerBrackets />
      {children}
    </View>
  );
}

function CornerBrackets() {
  const theme = useSystemTheme();
  const cornerStyle = {
    width: theme.cornerSize,
    height: theme.cornerSize,
    borderColor: theme.text,
  };
  const weight = theme.cornerWeight;
  return (
    <View pointerEvents="none" style={styles.cornerLayer}>
      <View style={[styles.cornerMark, cornerStyle, styles.cornerTopLeft, { borderTopWidth: weight, borderLeftWidth: weight }]} />
      <View style={[styles.cornerMark, cornerStyle, styles.cornerTopRight, { borderTopWidth: weight, borderRightWidth: weight }]} />
      <View style={[styles.cornerMark, cornerStyle, styles.cornerBottomLeft, { borderBottomWidth: weight, borderLeftWidth: weight }]} />
      <View style={[styles.cornerMark, cornerStyle, styles.cornerBottomRight, { borderRightWidth: weight, borderBottomWidth: weight }]} />
    </View>
  );
}

function BracketLabel({ children }: { children: React.ReactNode }) {
  const theme = useSystemTheme();
  return <Text style={[styles.bracketLabel, { color: theme.text }]}>[ {children} ]</Text>;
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
  sectionReadout: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.2)',
    backgroundColor: 'rgba(2, 10, 24, 0.4)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  sectionReadoutCopy: {
    flex: 1,
    minWidth: 0,
  },
  sectionReadoutLabel: {
    color: 'rgba(219, 243, 255, 0.48)',
    fontFamily: fonts.monoBold,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0,
  },
  sectionReadoutValue: {
    marginTop: 3,
    color: '#DBF3FF',
    fontFamily: fonts.displayBold,
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0,
  },
  evolutionPathCard: {
    borderWidth: 1,
    borderColor: 'rgba(125, 235, 255, 0.24)',
    backgroundColor: 'rgba(2, 10, 24, 0.46)',
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  evolutionPathHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  evolutionPathMain: {
    flex: 1,
    minWidth: 0,
  },
  evolutionPathLabel: {
    color: 'rgba(219, 243, 255, 0.48)',
    fontFamily: fonts.monoBold,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1.1,
  },
  evolutionPathName: {
    marginTop: 5,
    color: '#DBF3FF',
    fontFamily: fonts.displayBold,
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1,
    textShadowColor: 'rgba(107, 219, 255, 0.55)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  evolutionPathCopy: {
    marginTop: 7,
    color: 'rgba(219, 243, 255, 0.62)',
    fontFamily: fonts.monoRegular,
    fontSize: 10,
    fontWeight: '700',
    lineHeight: 14,
  },
  branchPreviewGrid: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 9,
  },
  branchPreviewChip: {
    flex: 1,
    minHeight: 38,
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.18)',
    backgroundColor: 'rgba(107, 219, 255, 0.07)',
    paddingHorizontal: 7,
    paddingVertical: 6,
    justifyContent: 'space-between',
  },
  branchPreviewName: {
    color: '#C8F2FF',
    fontFamily: fonts.displayBold,
    fontSize: 9,
    fontWeight: '900',
  },
  branchPreviewBadge: {
    color: 'rgba(253, 230, 138, 0.78)',
    fontFamily: fonts.monoBold,
    fontSize: 7,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  equippedInlineNotice: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.24)',
    backgroundColor: 'rgba(253, 230, 138, 0.06)',
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  equippedInlineLabel: {
    color: 'rgba(253, 230, 138, 0.78)',
    fontFamily: fonts.monoBold,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0,
  },
  equippedInlineCopy: {
    marginTop: 4,
    color: 'rgba(219, 243, 255, 0.62)',
    fontFamily: fonts.monoRegular,
    fontSize: 10,
    fontWeight: '700',
    lineHeight: 14,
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
  passiveSkillRow: {
    borderColor: 'rgba(253, 230, 138, 0.24)',
    backgroundColor: 'rgba(253, 230, 138, 0.06)',
  },
  passiveSectionLabel: {
    marginTop: 4,
    color: 'rgba(253, 230, 138, 0.74)',
    fontFamily: fonts.monoBold,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0,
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
  skillBranchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  skillBranchName: {
    color: 'rgba(200, 242, 255, 0.72)',
    fontFamily: fonts.monoBold,
    fontSize: 9,
    fontWeight: '900',
    flexShrink: 1,
  },
  skillBranchTag: {
    color: 'rgba(253, 230, 138, 0.72)',
    fontFamily: fonts.monoBold,
    fontSize: 7,
    fontWeight: '900',
    letterSpacing: 0.7,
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
    flexShrink: 1,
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
