import { Animated, Easing, Pressable, Text, View } from 'react-native';
import { useEffect, useRef } from 'react';

import { styles } from '../../appStyles';
import { type ShareCardData } from '../../shareCard';
import { getStatImpact } from '../../statImpact';
import { getStatBand, type GameState, type StatKey, type SystemDirective } from '../../system';
import { DangerButton, Overlay, Panel, SystemButton } from '../app-shell/ShellPrimitives';
import { FlickerText, PanelIn, SystemIcon, TypedLine } from '../system';
import { DirectiveMomentBanner } from '../moments';

export function SystemDirectiveModal({
  directive,
  shareCard,
  onOpenShareCard,
  onClose,
}: {
  directive: SystemDirective;
  shareCard: ShareCardData | null;
  onOpenShareCard: (card: ShareCardData) => void;
  onClose: () => void;
}) {
  return (
    <Overlay onClose={onClose} dimColor="rgba(0, 10, 25, 0.86)">
      <PanelIn style={styles.directiveModal}>
        <FlickerText style={styles.notificationRule}>SYSTEM MESSAGE</FlickerText>
        <Text
          style={styles.directiveModalTitle}
          numberOfLines={2}
          adjustsFontSizeToFit
          minimumFontScale={0.58}
        >
          {directive.notificationTitle}
        </Text>
        {shareCard ? <DirectiveMomentBanner card={shareCard} /> : null}
        <Panel>
          <TypedLine text={directive.systemMessage} style={styles.directiveModalMessage} speed={14} />
          <DirectiveModalRow label="NEXT STEP" detail={directive.nextAction} />
          <DirectiveModalRow label="UNLOCK CLUE" detail={directive.unlockHint} />
        </Panel>
        {shareCard ? (
          <Pressable
            onPress={() => onOpenShareCard(shareCard)}
            style={({ pressed }) => [styles.directiveShareButton, pressed && styles.shareStatusButtonPressed]}
          >
            <SystemIcon name="share-variant" size={16} color="#082F49" />
            <Text style={styles.directiveShareButtonText}>Preview share card</Text>
          </Pressable>
        ) : null}
        <SystemButton label="Got it" onPress={onClose} />
      </PanelIn>
    </Overlay>
  );
}

export function PenaltyModal({ details, onClose }: { details: GameState['lastPenalty']; onClose: () => void }) {
  const statDetail = details && details.statLosses.length > 0
    ? details.statLosses.map(({ key, amount }) => `${key} -${amount}`).join(' / ')
    : 'NO STAT DECAY';
  const xpDetail = details ? `-${details.xpLost} XP` : 'NO XP LOSS';
  const subtitle = details
    ? details.reason === 'quest_failed'
      ? 'QUEST FAILURE RECORDED'
      : `${details.questCount} UNFINISHED QUEST(S)`
    : 'QUEST COMPLETION REQUIREMENT NOT MET';

  return (
    <Overlay onClose={() => undefined} dimColor="rgba(40, 0, 8, 0.88)">
      <ShakeView style={styles.levelModal}>
        <FlickerText style={styles.penaltyRule}>---- WARNING ----</FlickerText>
        <FlickerText style={styles.penaltyTitle}>PENALTY</FlickerText>
        <Text style={styles.penaltySubtitle}>{subtitle}</Text>

        <Panel tone="failed">
          <TypedLine text="CONSEQUENCES APPLIED. RECOVERY PATH OPEN:" style={styles.penaltyIntro} />
          <PenaltyRow label="XP LOSS" detail={xpDetail} />
          <PenaltyRow label="STAT DECAY" detail={statDetail} />
          <PenaltyRow label="STREAK INTERRUPT" detail="DAILY / PROOF STREAK RESET" />
          <PenaltyRow label="IN-APP ONLY" detail="NO MONEY OR DEVICE LOCK IN V1" />
        </Panel>

        <Text style={styles.penaltyFinal}>Recover with one smaller proof.</Text>
        <DangerButton label="Accept penalty" onPress={onClose} />
      </ShakeView>
    </Overlay>
  );
}

export function StatInfoModal({ game, stat, onClose }: { game: GameState; stat: GameState['stats'][number]; onClose: () => void }) {
  const band = getStatBand(stat.value);
  const impact = getStatImpact(stat.key);
  const currentEffects = getCurrentStatEffectLines(game, stat.key, stat.value);
  const details: Record<StatKey, { role: string; effects: string[] }> = {
    STR: {
      role: 'Strength powers physical effort and hard execution quests.',
      effects: ['Helps body/workout quests feel more natural.', 'Improves Overdrive-style pressure rewards.', 'Represents force, output, and raw push.'],
    },
    AGI: {
      role: 'Agility controls speed, restart ability, and cooldowns.',
      effects: ['Lowers skill cooldown time.', 'Helps short action quests and recovery quests.', 'Represents momentum and switching quickly.'],
    },
    VIT: {
      role: 'Vitality protects HP and failure resistance.',
      effects: ['Supports Shield and penalty resistance.', 'Helps health, sleep, food, and energy quests.', 'Represents how much pressure you can carry.'],
    },
    INT: {
      role: 'Intellect improves planning and skill efficiency.',
      effects: ['Lowers MP cost for skills.', 'Helps study, work, and planning quests.', 'Represents clarity, strategy, and learning.'],
    },
    SNS: {
      role: 'Sense improves proof quality and detail.',
      effects: ['Helps the app understand notes, photos, and timers.', 'Supports breakdown and deadline-control skills.', 'Represents awareness, tracking, and pattern reading.'],
    },
    CHA: {
      role: 'Charisma powers social pressure and accountability.',
      effects: ['Helps quests that involve updates, asking, or reporting.', 'Supports social proof and commitment quests.', 'Represents communication and presence.'],
    },
  };
  const info = details[stat.key];

  return (
    <Overlay onClose={onClose} dimColor="rgba(0, 10, 25, 0.86)">
      <PanelIn style={styles.statInfoModal}>
        <FlickerText style={styles.notificationRule}>ATTRIBUTE</FlickerText>
        <View style={styles.statInfoHeader}>
          <View>
            <Text style={styles.statInfoKey}>{stat.key}</Text>
            <Text style={styles.statInfoName}>{stat.label}</Text>
          </View>
          <Text style={styles.statInfoValue}>{stat.value}</Text>
        </View>
        <Panel>
          <DirectiveModalRow label="CURRENT SCALE" detail={`${band.label} / ${band.range}. ${band.description}`} />
          <DirectiveModalRow label="WHAT IT DOES" detail={info.role} />
          <DirectiveModalRow label="QUEST IMPACT" detail={impact.quest} />
          <DirectiveModalRow label="SKILL IMPACT" detail={impact.skill} />
          <DirectiveModalRow label="TITLE IMPACT" detail={impact.title} />
          <DirectiveModalRow label="MEMORY IMPACT" detail={impact.memory} />
          <DirectiveModalRow label="PENALTY IMPACT" detail={impact.penalty} />
          {currentEffects.map((effect, index) => (
            <DirectiveModalRow key={effect} label={`CURRENT ${index + 1}`} detail={effect} />
          ))}
          {info.effects.map((effect, index) => (
            <DirectiveModalRow key={effect} label={`EFFECT ${index + 1}`} detail={effect} />
          ))}
        </Panel>
        <SystemButton label="Got it" onPress={onClose} />
      </PanelIn>
    </Overlay>
  );
}

function getCurrentStatEffectLines(game: GameState, key: StatKey, value: number) {
  if (key === 'STR') {
    return [
      `Max Stamina contribution +${Math.max(0, value - 1) * 2}; current max ${game.maxStamina}.`,
      'Overdrive charge count scales with OVERDRIVE skill level, not raw STR yet.',
    ];
  }
  if (key === 'AGI') {
    return [
      `Skill cooldown reduction -${Math.min(8, Math.floor(value / 12))}h.`,
      `Max Stamina contribution +${Math.max(0, value - 1) * 3}; current max ${game.maxStamina}.`,
    ];
  }
  if (key === 'VIT') {
    return [
      `Max HP contribution +${Math.max(0, value - 1) * 5}; current max ${game.maxHp}.`,
      `Unshielded HP damage reduction -${Math.min(99, Math.floor(value / 10))}.`,
    ];
  }
  if (key === 'INT') {
    return [
      `Max MP contribution +${Math.max(0, value - 1) * 3}; current max ${game.maxMp}.`,
      `Skill MP cost reduction -${Math.min(8, Math.floor(value / 10))}.`,
    ];
  }
  if (key === 'SNS') {
    return [
      `Proof streak signal ${game.proofStreak}/10 toward PROOF BEARER.`,
      `Memory proof types tracked: ${game.aiMemory.preferredProofTypes.length}.`,
    ];
  }
  return [
    `Daily clear signal ${game.completedCycles}/3 toward presence reward paths.`,
    `Goals visible to quest planning: ${game.profile?.goals.length ?? 0}.`,
  ];
}

function DirectiveModalRow({ label, detail }: { label: string; detail: string }) {
  return (
    <View style={styles.directiveModalRow}>
      <Text style={styles.directiveModalLabel}>{label}</Text>
      <Text style={styles.directiveModalDetail}>{detail}</Text>
    </View>
  );
}

function PenaltyRow({ label, detail }: { label: string; detail: string }) {
  return (
    <View style={styles.penaltyRow}>
      <Text style={styles.penaltyIcon}>v</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.penaltyRowLabel}>{label}</Text>
        <Text style={styles.penaltyRowDetail}>{detail}</Text>
      </View>
    </View>
  );
}

function ShakeView({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: object;
}) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: 400,
      easing: Easing.linear,
      useNativeDriver: true,
    }).start();
  }, [progress]);

  const translateX = progress.interpolate({
    inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1],
    outputRange: [0, -4, 4, -2, 2, 0],
  });

  return <Animated.View style={[style, { transform: [{ translateX }] }]}>{children}</Animated.View>;
}
