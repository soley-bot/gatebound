import { Animated, Easing, Pressable, ScrollView, Text, View } from 'react-native';
import { useEffect, useRef, useState } from 'react';

import { styles } from '../appStyles';
import { DisclosurePanel } from '../components/app-shell/DisclosurePanel';
import { BracketLabel } from '../components/app-shell/HudPrimitives';
import { Panel } from '../components/app-shell/ShellPrimitives';
import { useSystemTheme } from '../components/app-shell/SystemThemeProvider';
import { StatInfoModal } from '../components/modals/SystemModals';
import { SystemIcon } from '../components/system';
import { ReturnGateWidget } from '../components/retention';
import {
  buildSystemContext,
  getSystemMemoryPanelItems,
  getSystemPersona,
  getLivingArcSignal,
  type GameState,
} from '../system';
import { buildAllyRivalInviteSignal, deriveAllyRivalWeeklyReadout } from '../allyRival';
import { getAwakeningPhase, getFeatureUnlockLabels } from '../awakeningProgression';
import { getGateTrialSignal } from '../gateTrials';
import { getReadinessLine } from '../readinessLine';
import { getStreakProtectionReadout } from '../streakProtection';
import { getStatImpact } from '../statImpact';
import { getPrimarySystemEnemy } from '../systemEnemies';
import { getClassEvolutionSignal } from './skills/evolutionCopy';

export function StatusOverviewScreen({
  game,
  onOpenQuest,
  onOpenQuestBoard,
  onOpenShareCard,
}: {
  game: GameState;
  onOpenQuest: (quest: GameState['quests'][number]) => void;
  onOpenQuestBoard: () => void;
  onOpenShareCard: () => void;
}) {
  const [selectedStat, setSelectedStat] = useState<GameState['stats'][number] | null>(null);
  const theme = useSystemTheme();
  const xpProgress = (game.xp % 200) / 200;
  const profile = game.profile;
  const statPointTotal = game.stats.reduce((sum, stat) => sum + stat.value, 0);
  const context = buildSystemContext(game);
  const persona = profile ? getSystemPersona(profile.systemPersona) : getSystemPersona('TACTICIAN');
  const completedQuestCount = game.quests.filter((quest) => quest.status === 'complete').length;
  const activeQuest = game.quests.find((quest) => quest.status === 'pending');
  const activeArc = context.protocol.currentArc || `${profile?.focus ?? 'Observation'} Path`;
  const hiddenTrial = context.protocol.hiddenTrial || 'Complete one visible proof before the next daily reset.';
  const nextObjective = activeQuest?.title ?? (game.quests.length ? 'Wait for the next quest reset' : 'Start your first quests');
  const cycleLabel = activeQuest ? formatDueLabel(activeQuest.dueAt) : '24H';
  const classSignal = getClassEvolutionSignal(game);
  const livingArc = getLivingArcSignal(game);
  const gateTrial = getGateTrialSignal(game);
  const primaryEnemy = getPrimarySystemEnemy(game);
  const readiness = getReadinessLine(game);
  const mercySeal = getStreakProtectionReadout(game);
  const allySignal = buildAllyRivalInviteSignal(game, { mode: 'ally', now: Date.now() });
  const allyReadout = deriveAllyRivalWeeklyReadout(allySignal, null);
  const awakeningPhase = getAwakeningPhase(game);
  const featureLabels = getFeatureUnlockLabels(game);
  const memoryItems = getSystemMemoryPanelItems(game);
  const unlockedFeatureCount = featureLabels.filter((feature) => feature.unlocked).length;
  const awakeningSummary = `${getAwakeningPhaseTitle(awakeningPhase)} / ${unlockedFeatureCount}/${featureLabels.length} systems unlocked`;
  const memorySummary = memoryItems.length
    ? memoryItems.slice(0, 2).map((item) => `${item.label}: ${item.value}`).join(' / ')
    : 'Patterns The System is watching before assigning the next gate.';
  const attributesSummary = `POINTS ${statPointTotal} / FREE STAT ${game.unallocatedStatPoints}`;

  return (
    <>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.screenContent, styles.statusCompactContent]}>
        <Panel compact animate={false}>
          <View style={styles.identityHeader}>
            <BracketLabel>{theme.statusLabel}</BracketLabel>
            <Text style={styles.idText}>ID / 0028-{String(game.questCycle).padStart(3, '0')}</Text>
          </View>
          <View style={styles.statusHunterRow}>
            <RankDiamond rank={game.rank} />
            <View style={styles.statusHunterMain}>
              <Text style={styles.identityLabel}>RANK / TITLE</Text>
              <Text style={[styles.identityName, styles.statusRankName]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.74}>
                {game.rank}-Rank / Lv. {game.level}
              </Text>
              <Text style={[styles.identityTitle, { color: theme.accent }]}>{context.title}</Text>
              <Text style={styles.statusOperatorInline} numberOfLines={1}>USER / {profile?.name ?? 'Unknown User'}</Text>
              <Text style={styles.statusOperatorInline} numberOfLines={1}>CLASS / {context.protocol.playerClass}</Text>
            </View>
            <View style={styles.statusPersonaStack}>
              <Text style={styles.identityLabel}>SYS</Text>
              <Text style={[styles.personaBadge, { color: theme.secondary }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.62}>
                {persona.name}
              </Text>
            </View>
          </View>
          <View style={styles.statusEvolutionStrip}>
            <View style={styles.statusEvolutionHeader}>
              <Text style={styles.statusEvolutionLabel}>CLASS PATH</Text>
              <View style={styles.statusEvolutionBadge}>
                <Text style={styles.statusEvolutionBadgeText}>{classSignal.badge}</Text>
              </View>
            </View>
            <Text style={styles.statusEvolutionName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
              {classSignal.name}
            </Text>
            <Text style={styles.statusEvolutionCopy} numberOfLines={2}>{classSignal.summary}</Text>
            <View style={styles.statusEvolutionMetaRow}>
              <Text style={styles.statusEvolutionMeta} numberOfLines={1}>ARC / {classSignal.arc}</Text>
              <Text style={styles.statusEvolutionMeta} numberOfLines={1}>NEXT / {classSignal.next}</Text>
            </View>
            <View style={styles.memoryGrid}>
              {classSignal.clues.slice(0, 3).map((clue) => (
                <MemoryChip key={clue.label} label={clue.label} value={clue.value} />
              ))}
            </View>
          </View>
          <View style={styles.statusResourceStack}>
            <ResourceBar label="HP" value={game.hp} max={game.maxHp} color="#FF5C72" />
            <ResourceBar label="MP" value={game.mp} max={game.maxMp} color={theme.accent} />
            <ResourceBar label="STA" value={game.stamina} max={game.maxStamina} color="#5BFFA0" suffix="DAILY EFFORT" />
            <ResourceBar label="EXP" value={Math.round(xpProgress * 100)} max={100} color="#FFD24D" suffix={`NEXT LV / ${200 - (game.xp % 200)}`} />
          </View>
          <Pressable
            onPress={onOpenShareCard}
            style={({ pressed }) => [
              styles.shareStatusButton,
              {
                backgroundColor: theme.accent,
                borderColor: theme.accentGlow,
                borderRadius: theme.panelRadius,
              },
              pressed && styles.shareStatusButtonPressed,
            ]}
          >
            <SystemIcon name="share-variant" size={16} color={theme.accentText} />
            <Text style={[styles.shareStatusButtonText, { color: theme.accentText }]}>Share status</Text>
          </Pressable>
        </Panel>

        <ReturnGateWidget
          game={game}
          onOpenQuest={onOpenQuest}
          onOpenQuestBoard={onOpenQuestBoard}
        />

        <Panel compact animate={false}>
          <View style={styles.identityHeader}>
            <BracketLabel>CURRENT / MISSION</BracketLabel>
            <Text style={styles.idText}>DUE / {cycleLabel}</Text>
          </View>
          <Text style={styles.statusArcLabel} numberOfLines={1}>{activeArc}</Text>
          <Text style={styles.statusDirectiveTitle} numberOfLines={2} adjustsFontSizeToFit>{nextObjective}</Text>
          <Text style={styles.bodyText} numberOfLines={2}>{hiddenTrial}</Text>
          <View style={styles.statusQuickGrid}>
            <StatusMiniTile label="DONE" value={`${completedQuestCount}/${game.quests.length}`} />
            <StatusMiniTile label="STAT" value={String(game.unallocatedStatPoints)} />
            <StatusMiniTile label="SKILL" value={String(game.unallocatedSkillPoints)} />
            <StatusMiniTile label="STREAK" value={String(game.dailyStreak)} />
          </View>
          {profile?.goals?.length ? (
            <Text style={styles.statusGoalLine} numberOfLines={1}>
              GOAL / {profile.goals[0]}
            </Text>
          ) : null}
        </Panel>

        <DisclosurePanel
          title={`${theme.surfaceNoun.toUpperCase()} / LIVING ARC`}
          summary={`${livingArc.dayLabel} / ${livingArc.diagnosis}`}
          meta={livingArc.badge}
          animate={false}
        >
          <Text style={styles.statusArcLabel} numberOfLines={1}>{livingArc.name}</Text>
          <Text style={styles.statusDirectiveTitle} numberOfLines={2} adjustsFontSizeToFit>{livingArc.trial}</Text>
          <Text style={styles.bodyText} numberOfLines={2}>{livingArc.next}</Text>
          <View style={styles.memoryGrid}>
            {livingArc.watchSignals.map((signal) => (
              <MemoryChip key={signal.label} label={signal.label} value={signal.value} />
            ))}
          </View>
        </DisclosurePanel>

        <DisclosurePanel
          title={`${theme.surfaceNoun.toUpperCase()} / GATE TRIAL`}
          summary={`${gateTrial.currentDayLabel} / ${gateTrial.epicGate}`}
          meta={gateTrial.status.toUpperCase()}
          animate={false}
        >
          <Text style={styles.statusArcLabel} numberOfLines={1}>{gateTrial.name}</Text>
          <Text style={styles.statusDirectiveTitle} numberOfLines={2} adjustsFontSizeToFit>{gateTrial.finalBoss.title}</Text>
          <Text style={styles.bodyText} numberOfLines={2}>{gateTrial.recommendedNextAction}</Text>
          <View style={styles.memoryGrid}>
            <MemoryChip label="CLEAR" value={`${gateTrial.progress.completed}/${gateTrial.progress.total}`} />
            <MemoryChip label="PROOF" value={`${gateTrial.progress.acceptedProof} accepted`} />
            <MemoryChip label="BOSS" value={gateTrial.finalBoss.active ? 'Active' : gateTrial.finalBoss.framing} />
          </View>
        </DisclosurePanel>

        <DisclosurePanel
          title={`${theme.surfaceNoun.toUpperCase()} / ENEMY`}
          summary={`${primaryEnemy.name} / STR ${primaryEnemy.strength}`}
          meta={primaryEnemy.source.replace(/_/g, ' ').toUpperCase()}
          animate={false}
        >
          <Text style={styles.statusArcLabel} numberOfLines={1}>{primaryEnemy.name}</Text>
          <Text style={styles.statusDirectiveTitle} numberOfLines={2} adjustsFontSizeToFit>{primaryEnemy.recommendedCounter}</Text>
          <View style={styles.memoryGrid}>
            <MemoryChip label="STAT" value={primaryEnemy.statKey ?? 'SYSTEM'} />
            <MemoryChip label="SOURCE" value={primaryEnemy.source.replace(/_/g, ' ')} />
            <MemoryChip label="EVIDENCE" value={primaryEnemy.evidence[0] ?? 'watching'} />
          </View>
        </DisclosurePanel>

        <DisclosurePanel
          title={`${theme.surfaceNoun.toUpperCase()} / MERCY SEAL`}
          summary={`${mercySeal.status.toUpperCase()} / ${readiness.status.toUpperCase()}`}
          meta={mercySeal.protectsNextFailure ? 'ARMED' : 'WATCH'}
          animate={false}
        >
          <Text style={styles.statusArcLabel} numberOfLines={1}>Readiness Line</Text>
          <Text style={styles.statusDirectiveTitle} numberOfLines={2} adjustsFontSizeToFit>{readiness.readout}</Text>
          <Text style={styles.bodyText} numberOfLines={2}>{mercySeal.readout}</Text>
          <View style={styles.memoryGrid}>
            <MemoryChip label="SEAL" value={`${mercySeal.charges} charge(s)`} />
            <MemoryChip label="PENDING" value={String(readiness.pendingCount)} />
            <MemoryChip label="REASON" value={readiness.reasonCodes[0] ?? 'stable'} />
          </View>
        </DisclosurePanel>

        <DisclosurePanel
          title={`${theme.surfaceNoun.toUpperCase()} / ALLY GATE`}
          summary={`${allySignal.code} / ${allyReadout.status.replace(/_/g, ' ').toUpperCase()}`}
          meta={allySignal.mode.toUpperCase()}
          animate={false}
        >
          <Text style={styles.statusArcLabel} numberOfLines={1}>Weekly Public Signal</Text>
          <Text style={styles.statusDirectiveTitle} numberOfLines={2} adjustsFontSizeToFit>{allyReadout.accountabilityLine}</Text>
          <Text style={styles.bodyText} numberOfLines={2}>{allyReadout.privacyLine}</Text>
          <View style={styles.memoryGrid}>
            <MemoryChip label="CODE" value={allySignal.code} />
            <MemoryChip label="SCORE" value={String(allySignal.weeklyGate.score)} />
            <MemoryChip label="PUBLIC" value={`${allySignal.weeklyGate.completedQuests}/${allySignal.weeklyGate.totalQuests}`} />
          </View>
        </DisclosurePanel>

        <DisclosurePanel
          title={`${theme.surfaceNoun.toUpperCase()} / AWAKENING`}
          summary={awakeningSummary}
          meta={awakeningPhase.toUpperCase()}
          animate={false}
        >
          <Text style={styles.statusArcLabel} numberOfLines={1}>{getAwakeningPhaseTitle(awakeningPhase)}</Text>
          <Text style={styles.bodyText} numberOfLines={2}>{getAwakeningPhaseCopy(awakeningPhase)}</Text>
          <View style={styles.memoryGrid}>
            {featureLabels.slice(0, 4).map((feature) => (
              <MemoryChip
                key={feature.key}
                label={feature.label.toUpperCase()}
                value={feature.unlocked ? 'Unlocked' : 'Locked'}
              />
            ))}
          </View>
        </DisclosurePanel>

        <DisclosurePanel
          title={`${theme.surfaceNoun.toUpperCase()} / MEMORY`}
          summary={memorySummary}
          meta="LOCAL"
          animate={false}
        >
          <View style={styles.memoryGrid}>
            {memoryItems.length ? (
              memoryItems.map((item) => (
                <MemoryChip key={item.label} label={item.label} value={item.value} />
              ))
            ) : (
              <MemoryChip label="WATCHING" value="Patterns will appear after proof, wins, misses, and chat." />
            )}
          </View>
        </DisclosurePanel>

        <DisclosurePanel
          title={`${theme.surfaceNoun.toUpperCase()} / ATTRIBUTES`}
          summary={attributesSummary}
          meta={`SKILL ${game.unallocatedSkillPoints}`}
          animate={false}
        >
          <View style={styles.compactStatGrid}>
            {game.stats.map((stat) => (
              <CompactStatTile key={stat.key} stat={stat} onPress={() => setSelectedStat(stat)} />
            ))}
          </View>
        </DisclosurePanel>
      </ScrollView>
      {selectedStat ? <StatInfoModal game={game} stat={selectedStat} onClose={() => setSelectedStat(null)} /> : null}
    </>
  );
}

function getAwakeningPhaseTitle(phase: ReturnType<typeof getAwakeningPhase>) {
  if (phase === 'awakening') return 'First Gate';
  if (phase === 'candidate') return 'Candidate Path';
  if (phase === 'hunter') return 'Hunter Systems';
  return 'Signal Lost';
}

function getAwakeningPhaseCopy(phase: ReturnType<typeof getAwakeningPhase>) {
  if (phase === 'awakening') return 'Submit one proof. The rest of the interface unlocks after The System sees a real signal.';
  if (phase === 'candidate') return 'The first gate is declared. Daily quests, chat, and logs are starting to open.';
  if (phase === 'hunter') return 'Skills and deeper progression are active. Clear cycles to reveal boss gates and class paths.';
  return 'Begin the awakening contract to create the first gate.';
}

function MemoryChip({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.memoryChip}>
      <Text style={styles.memoryChipLabel}>{label}</Text>
      <Text style={styles.memoryChipValue} numberOfLines={2}>{value}</Text>
    </View>
  );
}

function formatDueLabel(timestamp: number) {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function RankDiamond({ rank }: { rank: string }) {
  return (
    <View style={styles.rankDiamondWrap}>
      <View style={styles.rankDiamondOuter} />
      <View style={styles.rankDiamondInner} />
      <Text style={styles.rankDiamondText}>{rank}</Text>
    </View>
  );
}

function CompactStatTile({ stat, onPress }: { stat: GameState['stats'][number]; onPress: () => void }) {
  const impact = getStatImpact(stat.key);

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.compactStatTile, pressed && styles.compactStatTilePressed]}>
      <View style={styles.compactStatHeader}>
        <View style={styles.compactStatCopy}>
          <Text style={styles.compactStatKey}>{stat.key}</Text>
          <Text style={styles.compactStatName} numberOfLines={1}>{stat.label}</Text>
        </View>
        <Text style={styles.compactStatValue}>{stat.value}</Text>
      </View>
      <Text style={styles.compactStatImpact} numberOfLines={2}>{impact.short}</Text>
    </Pressable>
  );
}

function StatusMiniTile({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statusMiniTile}>
      <Text style={styles.statusMiniLabel}>{label}</Text>
      <Text style={styles.statusMiniValue}>{value}</Text>
    </View>
  );
}

function ResourceBar({
  label,
  value,
  max,
  color,
  suffix,
}: {
  label: string;
  value: number;
  max: number;
  color: string;
  suffix?: string;
}) {
  const pct = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
  const fill = useRef(new Animated.Value(pct)).current;

  useEffect(() => {
    Animated.timing(fill, {
      toValue: pct,
      duration: 600,
      easing: Easing.bezier(0.2, 0.8, 0.2, 1),
      useNativeDriver: false,
    }).start();
  }, [fill, pct]);

  const width = fill.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.resourceBlock}>
      <View style={styles.resourceLabelRow}>
        <Text style={styles.resourceLabel}>{label}</Text>
        <Text style={styles.resourceValue}>
          <Text style={{ color }}>{value}</Text>
          <Text style={styles.resourceMax}> / {max}</Text>
        </Text>
      </View>
      <View style={styles.resourceTrack}>
        <Animated.View style={[styles.resourceFill, { width, backgroundColor: color }]} />
        <View style={styles.resourceSegments}>
          {Array.from({ length: 10 }).map((_, index) => (
            <View key={index} style={styles.resourceSegment} />
          ))}
        </View>
      </View>
      {suffix ? <Text style={styles.resourceSuffix}>{suffix}</Text> : null}
    </View>
  );
}
