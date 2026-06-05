import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  getSkillEffectSummary,
  getSkillUnlockClue,
  getTitleUnlockClue,
  getTitleProgress,
  type GameState,
  type Quest,
  type SkillKey,
} from '../../system';
import {
  PanelIn,
  PulseIconFrame,
  SystemIcon,
  getSkillIconName,
  getTitleIconName,
} from '../../components/system';
import { useSystemTheme } from '../../components/app-shell/SystemThemeProvider';
import { getSkillMechanicLine, getTitleMechanicLine } from '../../mechanicCopy';
import { getSkillBranchFlavor, getTitleEvolutionDetail } from './evolutionCopy';

export type SkillRuntime = {
  effectiveCost: number;
  effectiveCooldown: number;
  onCooldown: boolean;
  cooldownRemaining: number;
  blockedReason: string | null;
  ready: boolean;
};

const fonts = {
  displayBold: 'ChakraPetch_700Bold',
  monoRegular: 'JetBrainsMono_400Regular',
  monoMedium: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
};

export function ArtifactDetailModal({
  game,
  artifact,
  onClose,
  onActivate,
  onEquipTitle,
}: {
  game: GameState;
  artifact:
    | { kind: 'title'; item: GameState['titles'][number] }
    | { kind: 'skill'; item: GameState['skills'][number]; runtime: SkillRuntime };
  onClose: () => void;
  onActivate?: () => void;
  onEquipTitle?: (titleKey: string) => void;
}) {
  const theme = useSystemTheme();

  if (artifact.kind === 'title') {
    const title = artifact.item;
    const progress = getTitleProgress(game, title.key);
    const progressPct = Math.min(100, Math.round((progress.current / progress.target) * 100));
    const mysteryName = title.unlocked ? title.name : '??? TITLE';
    const isEquipped = game.equippedTitleKey === title.key;
    const canEquip = title.unlocked && !isEquipped && Boolean(onEquipTitle);
    const mechanicLine = getTitleMechanicLine(game, title.key);

    return (
      <Overlay onClose={onClose} dimColor="rgba(0, 10, 25, 0.9)">
        <PanelIn style={[styles.artifactModal, { borderRadius: theme.panelRadius }]}>
          <View style={styles.artifactModalHero}>
            <PulseIconFrame
              active={title.unlocked}
              style={[
                styles.artifactModalIcon,
                {
                  borderColor: theme.accent,
                  backgroundColor: title.unlocked ? theme.accentSoft : theme.surface,
                },
                !title.unlocked && styles.skillIconDiamondLocked,
              ]}
            >
              <SystemIcon name={getTitleIconName(title)} size={30} color={title.unlocked ? theme.accentText : theme.accent} />
            </PulseIconFrame>
            <View style={{ flex: 1 }}>
              <Text style={[styles.questGateStamp, { color: theme.accent }]}>{title.unlocked ? 'TITLE UNLOCKED' : 'HIDDEN TITLE'}</Text>
              <Text style={[styles.directiveModalTitle, { color: theme.text, textShadowColor: theme.accentGlow }]}>{mysteryName}</Text>
              <Text style={[styles.artifactOrigin, { color: theme.textMuted }]}>{title.origin ? `${title.origin.toUpperCase()} REWARD` : 'CORE TITLE'}</Text>
            </View>
          </View>
          <Panel>
            <Text style={[styles.directiveModalMessage, { color: theme.text }]}>{title.unlocked ? mechanicLine : 'The System has detected a locked title signal.'}</Text>
            <View style={styles.titleProgressTrackDetail}>
              <View style={[styles.titleProgressFill, { width: `${progressPct}%`, backgroundColor: theme.secondary, shadowColor: theme.secondary }]} />
            </View>
            <DirectiveModalRow
              label="PROGRESS"
              detail={title.unlocked ? 'Unlocked.' : getTitleUnlockClue(game, title.key)}
            />
            <DirectiveModalRow label="EFFECT TYPE" detail={(title.effectType ?? 'flavor').toUpperCase()} />
            {title.unlocked ? <DirectiveModalRow label="MECHANIC" detail={mechanicLine} /> : null}
            <DirectiveModalRow label="EQUIPPED" detail={isEquipped ? 'Active identity signal.' : 'Not equipped.'} />
            <DirectiveModalRow label="PATH" detail={getTitleEvolutionDetail(title)} />
            <DirectiveModalRow label="CLUE" detail={title.unlocked ? title.desc : `${progress.current}/${progress.target} ${progress.label}`} />
          </Panel>
          <SystemButton
            label={canEquip ? 'Equip title' : 'Close'}
            onPress={() => {
              if (canEquip) {
                onEquipTitle?.(title.key);
                return;
              }
              onClose();
            }}
          />
        </PanelIn>
      </Overlay>
    );
  }

  const skill = artifact.item;
  const runtime = artifact.runtime;
  const canActivate = skill.unlocked && runtime.ready;
  const mysteryName = skill.unlocked ? `${skill.name} / LV.${skill.level}` : '??? SKILL';
  const branch = getSkillBranchFlavor(skill);
  const mechanicLine = getSkillMechanicLine(skill.key);
  const actionLabel = canActivate ? 'Use skill' : 'Close';
  const actionPress = canActivate ? onActivate ?? onClose : onClose;

  return (
    <Overlay onClose={onClose} dimColor="rgba(0, 10, 25, 0.9)">
      <PanelIn style={[styles.artifactModal, { borderRadius: theme.panelRadius }]}>
        <View style={styles.artifactModalHero}>
          <PulseIconFrame active={canActivate} style={[styles.artifactModalIconAlt, { borderColor: theme.accent, backgroundColor: theme.accentDim }]}>
            <SystemIcon name={getSkillIconName(skill)} size={30} color={theme.text} />
          </PulseIconFrame>
          <View style={{ flex: 1 }}>
            <Text style={[styles.questGateStamp, { color: theme.accent }]}>{canActivate ? 'SKILL READY' : skill.unlocked ? 'SKILL LIMITED' : 'HIDDEN SKILL'}</Text>
            <Text style={[styles.directiveModalTitle, { color: theme.text, textShadowColor: theme.accentGlow }]}>{mysteryName}</Text>
            <Text style={[styles.artifactOrigin, { color: theme.textMuted }]}>{skill.origin ? `${skill.origin.toUpperCase()} SKILL` : 'CORE SKILL'}</Text>
          </View>
        </View>
        <Panel>
          <Text style={[styles.directiveModalMessage, { color: theme.text }]}>
            {skill.unlocked ? `${skill.desc} ${getSkillEffectSummary(game, skill.key)}` : 'A locked skill signal is nearby. Keep building proof to reveal it.'}
          </Text>
          <StripeDivider />
          <DirectiveModalRow label="BRANCH" detail={`${branch.name}: ${branch.note}`} />
          {skill.unlocked && mechanicLine ? <DirectiveModalRow label="MECHANIC" detail={mechanicLine} /> : null}
          <DirectiveModalRow label="STATUS" detail={runtime.blockedReason ?? 'Ready to use.'} />
          <DirectiveModalRow label="COST" detail={`${runtime.effectiveCost} MP / cooldown ${runtime.effectiveCooldown}h`} />
          <DirectiveModalRow label="UNLOCK" detail={skill.unlocked ? 'Unlocked.' : getSkillUnlockClue(game, skill.key)} />
        </Panel>
        <SystemButton
          label={actionLabel}
          onPress={actionPress}
        />
      </PanelIn>
    </Overlay>
  );
}

export function SkillTargetModal({
  skillKey,
  pendingQuests,
  runtime,
  onClose,
  onSelect,
}: {
  skillKey: SkillKey;
  pendingQuests: Quest[];
  runtime: SkillRuntime;
  onClose: () => void;
  onSelect: (questId: string) => void;
}) {
  const theme = useSystemTheme();

  return (
    <Overlay onClose={onClose}>
      <View style={styles.modalCard}>
        <Panel>
          <BracketLabel>{theme.surfaceNoun} / SELECT QUEST</BracketLabel>
          <Text style={[styles.bodyText, { color: theme.textMuted }]}>
            Select the active quest for {skillKey}. You will confirm before spending {runtime.effectiveCost} MP.
          </Text>
          <ScrollView
            style={styles.targetQuestList}
            contentContainerStyle={styles.targetQuestListContent}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
          >
            {pendingQuests.map((quest) => (
              <Pressable
                key={quest.id}
                style={[
                  styles.skillSelectRow,
                  {
                    borderColor: theme.accentSoft,
                    backgroundColor: theme.surface,
                    borderRadius: theme.panelRadius,
                  },
                ]}
                onPress={() => onSelect(quest.id)}
              >
                <Text style={[styles.skillName, { color: theme.text }]}>{quest.title}</Text>
                <Text style={[styles.skillDesc, { color: theme.textMuted }]}>{quest.statKey} / {quest.difficulty.toUpperCase()}</Text>
                <Text style={[styles.skillApplyText, { color: theme.accent }]}>Review and apply {skillKey}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </Panel>
      </View>
    </Overlay>
  );
}

export function SkillConfirmModal({
  skill,
  runtime,
  targetQuest,
  onClose,
  onConfirm,
}: {
  skill: GameState['skills'][number];
  runtime: SkillRuntime;
  targetQuest?: Quest;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const theme = useSystemTheme();
  const actionLabel = targetQuest ? `Activate ${skill.name} on quest` : `Activate ${skill.name}`;

  return (
    <Overlay onClose={onClose} dimColor="rgba(0, 10, 25, 0.92)">
      <View style={styles.modalCard}>
        <Panel>
          <BracketLabel>{theme.surfaceNoun} / CONFIRM SKILL</BracketLabel>
          <Text style={[styles.directiveModalTitle, { color: theme.text, textShadowColor: theme.accentGlow }]}>{skill.name}</Text>
          <Text style={[styles.bodyText, { color: theme.textMuted }]}>
            This will spend {runtime.effectiveCost} MP and start a {runtime.effectiveCooldown}h cooldown.
          </Text>
          {targetQuest ? (
            <DirectiveModalRow label="TARGET" detail={targetQuest.title} />
          ) : null}
          <DirectiveModalRow label="ACTION" detail={targetQuest ? `Apply to selected quest.` : 'Activate this skill now.'} />
          <View style={styles.confirmActions}>
            <SecondaryButton label="Cancel" onPress={onClose} />
            <SystemButton label={actionLabel} onPress={onConfirm} />
          </View>
        </Panel>
      </View>
    </Overlay>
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

function Overlay({
  children,
  onClose,
  dimColor = 'rgba(0, 10, 25, 0.88)',
}: {
  children: React.ReactNode;
  onClose: () => void;
  dimColor?: string;
}) {
  return (
    <View style={styles.overlay} pointerEvents="box-none">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close modal"
        onPress={onClose}
        style={[styles.overlayBackdrop, { backgroundColor: dimColor }]}
      />
      <View style={styles.overlayContent} pointerEvents="box-none">
        {children}
      </View>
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
      <View style={[styles.cornerMark, cornerStyle, styles.cornerTopLeft, { borderLeftWidth: weight, borderTopWidth: weight }]} />
      <View style={[styles.cornerMark, cornerStyle, styles.cornerTopRight, { borderRightWidth: weight, borderTopWidth: weight }]} />
      <View style={[styles.cornerMark, cornerStyle, styles.cornerBottomLeft, { borderLeftWidth: weight, borderBottomWidth: weight }]} />
      <View style={[styles.cornerMark, cornerStyle, styles.cornerBottomRight, { borderRightWidth: weight, borderBottomWidth: weight }]} />
    </View>
  );
}

function BracketLabel({ children }: { children: React.ReactNode }) {
  const theme = useSystemTheme();
  return <Text style={[styles.bracketLabel, { color: theme.text }]}>[ {children} ]</Text>;
}

function DirectiveModalRow({ label, detail }: { label: string; detail: string }) {
  const theme = useSystemTheme();
  return (
    <View style={[styles.directiveModalRow, { borderColor: theme.accentSoft }]}>
      <Text style={[styles.directiveModalLabel, { color: theme.textMuted }]}>{label}</Text>
      <Text style={[styles.directiveModalDetail, { color: theme.text }]}>{detail}</Text>
    </View>
  );
}

function SystemButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const theme = useSystemTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.primaryButton,
        {
          backgroundColor: theme.accent,
          borderColor: theme.accentGlow,
          borderRadius: theme.panelRadius,
        },
        disabled && styles.disabledButton,
        pressed && !disabled && styles.buttonPressed,
      ]}
    >
      <Text style={[styles.primaryButtonText, { color: theme.accentText }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
        {label}
      </Text>
    </Pressable>
  );
}

function SecondaryButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  const theme = useSystemTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.secondaryButton,
        {
          borderColor: theme.accentSoft,
          backgroundColor: theme.surface,
          borderRadius: theme.panelRadius,
        },
        pressed && styles.buttonPressed,
      ]}
    >
      <Text style={[styles.secondaryButtonText, { color: theme.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
        {label}
      </Text>
    </Pressable>
  );
}

function StripeDivider() {
  const theme = useSystemTheme();
  return (
    <View style={styles.stripeDivider}>
      {Array.from({ length: 32 }).map((_, index) => (
        <View key={index} style={[styles.stripeMark, { backgroundColor: theme.accentSoft }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderWidth: 1,
    borderRadius: 0,
    borderColor: 'rgba(107, 219, 255, 0.34)',
    backgroundColor: 'rgba(7, 24, 48, 0.84)',
    padding: 16,
    shadowColor: '#6BDBFF',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    position: 'relative',
  },
  cornerLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  cornerMark: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderColor: '#C8F2FF',
  },
  cornerTopLeft: {
    top: -1,
    left: -1,
    borderLeftWidth: 2,
    borderTopWidth: 2,
  },
  cornerTopRight: {
    top: -1,
    right: -1,
    borderRightWidth: 2,
    borderTopWidth: 2,
  },
  cornerBottomLeft: {
    bottom: -1,
    left: -1,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
  },
  cornerBottomRight: {
    bottom: -1,
    right: -1,
    borderRightWidth: 2,
    borderBottomWidth: 2,
  },
  bracketLabel: {
    fontFamily: fonts.monoBold,
    fontSize: 14,
    color: '#C8F2FF',
    letterSpacing: 3,
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  bodyText: {
    fontFamily: fonts.monoRegular,
    color: 'rgba(226, 244, 255, 0.75)',
    fontSize: 15,
    lineHeight: 24,
    marginBottom: 12,
  },
  skillName: {
    fontFamily: fonts.displayBold,
    color: '#EAF8FF',
    fontSize: 15,
  },
  skillDesc: {
    fontFamily: fonts.monoRegular,
    color: 'rgba(226, 244, 255, 0.64)',
    marginTop: 6,
    lineHeight: 20,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 30,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  overlayBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  overlayContent: {
    width: '100%',
    alignItems: 'center',
    maxHeight: '100%',
    minHeight: 0,
  },
  modalCard: {
    width: '100%',
    maxHeight: '92%',
  },
  targetQuestList: {
    maxHeight: 320,
  },
  targetQuestListContent: {
    paddingBottom: 4,
  },
  artifactModal: {
    gap: 14,
    maxHeight: '92%',
  },
  artifactModalHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  artifactModalIcon: {
    width: 72,
    height: 72,
    transform: [{ rotate: '45deg' }],
    borderColor: '#7DEBFF',
    backgroundColor: 'rgba(125, 235, 255, 0.2)',
  },
  skillIconDiamondLocked: {
    opacity: 0.58,
    borderColor: 'rgba(107, 219, 255, 0.34)',
    backgroundColor: 'rgba(3, 13, 28, 0.92)',
  },
  artifactModalIconAlt: {
    width: 70,
    height: 70,
    borderRadius: 10,
    borderColor: '#6BDBFF',
    backgroundColor: 'rgba(21, 169, 255, 0.16)',
  },
  artifactOrigin: {
    marginTop: 5,
    color: 'rgba(226, 244, 255, 0.48)',
    fontFamily: fonts.monoBold,
    fontSize: 11,
    textTransform: 'uppercase',
  },
  questGateStamp: {
    color: '#38BDF8',
    fontFamily: fonts.monoBold,
    fontSize: 11,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  directiveModalTitle: {
    marginTop: 5,
    color: '#EAF8FF',
    fontFamily: fonts.displayBold,
    fontSize: 28,
    lineHeight: 34,
    textShadowColor: 'rgba(125, 235, 255, 0.55)',
    textShadowRadius: 14,
  },
  directiveModalMessage: {
    color: 'rgba(226, 244, 255, 0.86)',
    fontFamily: fonts.monoMedium,
    fontSize: 15,
    lineHeight: 24,
  },
  directiveModalRow: {
    borderTopWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.16)',
    paddingTop: 11,
    marginTop: 11,
  },
  directiveModalLabel: {
    color: 'rgba(186, 230, 253, 0.56)',
    fontFamily: fonts.monoBold,
    fontSize: 10,
    letterSpacing: 2,
  },
  directiveModalDetail: {
    marginTop: 4,
    color: '#BAE6FD',
    fontFamily: fonts.monoRegular,
    fontSize: 13,
    lineHeight: 20,
  },
  primaryButton: {
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#38BDF8',
    borderWidth: 1,
    borderColor: '#7DEBFF',
  },
  primaryButtonText: {
    color: '#02101F',
    fontFamily: fonts.monoBold,
    letterSpacing: 4,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  secondaryButton: {
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(186, 230, 253, 0.34)',
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 12,
  },
  secondaryButtonText: {
    color: '#BAE6FD',
    fontFamily: fonts.monoBold,
    letterSpacing: 3,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  disabledButton: {
    opacity: 0.46,
    backgroundColor: 'rgba(56, 189, 248, 0.22)',
  },
  buttonPressed: {
    transform: [{ scale: 0.985 }],
  },
  skillSelectRow: {
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.32)',
    padding: 12,
    marginTop: 8,
    backgroundColor: 'rgba(4, 18, 36, 0.82)',
  },
  skillApplyText: {
    marginTop: 10,
    color: '#7DEBFF',
    fontFamily: fonts.monoBold,
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  confirmActions: {
    gap: 8,
    marginTop: 14,
  },
  stripeDivider: {
    flexDirection: 'row',
    gap: 5,
    marginVertical: 12,
    overflow: 'hidden',
  },
  stripeMark: {
    width: 6,
    height: 9,
    backgroundColor: 'rgba(56, 189, 248, 0.22)',
    transform: [{ skewX: '-28deg' }],
  },
  titleProgressTrackDetail: {
    marginTop: 14,
    marginBottom: 2,
    height: 8,
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.24)',
    backgroundColor: 'rgba(2, 8, 23, 0.8)',
  },
  titleProgressFill: {
    height: '100%',
    backgroundColor: '#7DEBFF',
    shadowColor: '#7DEBFF',
    shadowOpacity: 0.7,
    shadowRadius: 10,
  },
});
