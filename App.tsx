import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { useFonts } from 'expo-font';
import type { Session } from '@supabase/supabase-js';
import {
  ChakraPetch_400Regular,
  ChakraPetch_500Medium,
  ChakraPetch_600SemiBold,
  ChakraPetch_700Bold,
} from '@expo-google-fonts/chakra-petch';
import {
  JetBrainsMono_400Regular,
  JetBrainsMono_500Medium,
  JetBrainsMono_600SemiBold,
  JetBrainsMono_700Bold,
} from '@expo-google-fonts/jetbrains-mono';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import { styles } from './src/appStyles';
import {
  generateSystemProtocol,
  generateDailyQuests,
  requestPasswordReset,
  resendConfirmation,
  saveProfile,
  signInWithEmail,
  signOut,
  signUpWithEmail,
} from './src/backend';
import { clearSavedState, loadSavedState, saveState } from './src/storage';
import { isSupabaseConfigured, supabase } from './src/supabase';
import {
  syncLocalStateBackup,
  syncRegenerateQuests,
  syncSystemDirective,
  syncSystemRewardFlavor,
} from './src/sync';
import { useCountdown } from './src/hooks/useCountdown';
import { useDailyResetCheck } from './src/hooks/useDailyResetCheck';
import { FloatNotice } from './src/components/app-shell/FloatNotice';
import { LoadingScreen } from './src/components/app-shell/LoadingScreen';
import {
  DangerButton,
  Overlay,
  Panel,
  SystemButton,
} from './src/components/app-shell/ShellPrimitives';
import { SystemBackground } from './src/components/app-shell/SystemBackground';
import ProofForm from './src/components/ProofForm';
import { ShareCardModal } from './src/components/share/ShareCardModal';
import SystemChat from './src/components/SystemChat';
import {
  FlickerText,
  PanelIn,
  SystemIcon,
  TypedLine,
  getSkillIconName,
  navIcons,
} from './src/components/system';
import { BootSequence } from './src/screens/app-shell/BootSequence';
import SettingsScreen from './src/screens/SettingsScreen';
import SkillsScreen from './src/screens/SkillsScreen';
import {
  applySystemDirective,
  buildCompactAiPayload,
  buildSystemEventPayload,
  createFallbackSystemDirective,
} from './src/systemDirector';
import { impactHaptic, successHaptic, tapHaptic, warningHaptic } from './src/deviceFeedback';
import { buildShareCardData, type ShareCardData, type ShareCardKind } from './src/shareCard';
import {
  AllocationInput,
  GameState,
  Profile,
  Quest,
  SkillKey,
  StatKey,
  BaselineKey,
  PressureLevel,
  ProofStyle,
  ProofDecision,
  SystemPersonaKey,
  SystemDirective,
  SystemEventType,
  SystemRewardFlavor,
  TabKey,
  allocateLevelUp,
  buildSystemContext,
  calculateCycleDeadline,
  completeQuest,
  createEmptyState,
  createLog,
  createQuestFromGeneratedInput,
  createStarterProfile,
  getNewlyUnlockedTitles,
  getSystemMemorySummary,
  getSystemPersona,
  initializeProfile,
  initializeProfileWithQuests,
  getStatBand,
  normalizeSystemProtocol,
  normalizeSavedState,
  regenerateQuests,
  runDailyReset,
  systemPersonas,
  updateActiveTab,
  applySystemRewardFlavor,
  useSkill,
} from './src/system';

type PenaltyDetails = {
  questCount: number;
  xpLost: number;
  statLosses: Array<{ key: StatKey; amount: number }>;
};

const tabs: TabKey[] = ['Status', 'Quests', 'Skills', 'Chat', 'Log', 'Settings'];

const routeTitles: Record<TabKey, string> = {
  Status: 'STATUS',
  Quests: 'QUESTS',
  Skills: 'SKILLS',
  Chat: 'CHAT',
  Log: 'LOG',
  Settings: 'SETTINGS',
};

type RewardFlavorRequest = {
  kind: 'title' | 'skill';
  key: string;
  trigger: string;
  fallback: {
    name: string;
    icon?: string;
    desc: string;
    effect?: string;
  };
};

export default function App() {
  const [game, setGame] = useState<GameState>(() => createEmptyState());
  const [isHydrated, setIsHydrated] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [authChecked, setAuthChecked] = useState(!isSupabaseConfigured);
  const [systemNotice, setSystemNotice] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [fontsLoaded] = useFonts({
    ChakraPetch_400Regular,
    ChakraPetch_500Medium,
    ChakraPetch_600SemiBold,
    ChakraPetch_700Bold,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
    JetBrainsMono_600SemiBold,
    JetBrainsMono_700Bold,
  });

  useEffect(() => {
    if (!supabase) {
      setAuthChecked(true);
      return;
    }

    let isMounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!isMounted) {
        return;
      }

      setSession(data.session);
      setAuthChecked(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthChecked(true);
    });

    return () => {
      isMounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    loadSavedState().then((savedState) => {
      if (!isMounted) {
        return;
      }

      if (savedState) {
        setGame(normalizeSavedState(savedState));
      }

      setIsHydrated(true);
    });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (isHydrated) {
      saveState(game);
    }
  }, [game, isHydrated]);

  async function resetPrototype() {
    await clearSavedState();
    setGame(createEmptyState());
  }

  async function handleProfileComplete(profile: Profile) {
    setIsGenerating(true);
    setSystemNotice(null);

    try {
      if (isSupabaseConfigured && session) {
        const profileResult = await saveProfile(profile);

        if (profileResult.error) {
          throw new Error(profileResult.error);
        }

        const protocolResult = await generateSystemProtocol();
        const generatedProtocol = protocolResult.data?.protocol
          ? normalizeSystemProtocol(protocolResult.data.protocol, profile)
          : undefined;
        const questResult = await generateDailyQuests();

        if (questResult.error || !questResult.data?.quests?.length) {
          throw new Error(questResult.error ?? 'The System returned no quests.');
        }

        setGame(initializeProfileWithQuests(profile, questResult.data.quests, generatedProtocol));
        setSystemNotice(`AI System ready / quests created by ${questResult.data.ai_model ?? 'model'}.`);
        return;
      }

      setGame(initializeProfile(profile));
      setSystemNotice(null);
    } catch (error) {
      setGame(initializeProfile(profile));
      setSystemNotice(null);
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleSignOut() {
    if (isSupabaseConfigured) {
      await signOut();
    }

    await clearSavedState();
    setSession(null);
    setGame(createEmptyState());
  }

  async function handleUpdateProfile(profile: Profile) {
    setGame((state) => state.profile ? {
      ...state,
      profile,
      systemProtocol: normalizeSystemProtocol(state.systemProtocol, profile, state.stats),
      logs: [createLog('USER', 'Profile saved on this device. Cloud backup is manual.'), ...state.logs],
    } : state);
    return { error: null };
  }

  async function handleCloudBackup() {
    if (!isSupabaseConfigured) {
      return { error: 'Cloud backup is not available in this build.' };
    }

    if (!session) {
      return { error: 'Sign in before uploading local state.' };
    }

    const result = await syncLocalStateBackup(game);
    if (!result.error) {
      setSystemNotice(`LOCAL STATE UPLOADED / ${new Date().toLocaleTimeString()}`);
      setGame((state) => ({
        ...state,
        logs: [createLog('SYS', 'LOCAL STATE BACKUP UPLOADED TO CLOUD.'), ...state.logs],
      }));
    }
    return result;
  }

  async function handleCloudSignIn(email: string, password: string) {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase is not configured for this build.' };
    }
    const result = await signInWithEmail(email, password);
    if (result.error) {
      return { error: result.error.message };
    }
    return { error: null, message: 'CLOUD LINK ACTIVE' };
  }

  async function handleCloudSignUp(email: string, password: string) {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase is not configured for this build.' };
    }
    const result = await signUpWithEmail(email, password);
    if (result.error) {
      return { error: result.error.message };
    }
    return {
      error: null,
      message: result.data.session ? 'CLOUD LINK ACTIVE' : 'ACCOUNT CREATED. CHECK EMAIL IF CONFIRMATION IS REQUIRED.',
    };
  }

  async function handleRequestPasswordReset() {
    if (!isSupabaseConfigured || !session?.user?.email) return;
    await requestPasswordReset(session.user.email);
  }

  async function handleRegenerateQuests() {
    if (!game.profile) return;
    setIsGenerating(true);
    setSystemNotice(null);
    try {
      if (isSupabaseConfigured && session) {
        const result = await syncRegenerateQuests();
        if (result && result.quests && result.quests.length > 0) {
          setGame((state) => {
            const next = regenerateQuests(state);
            const dueAt = calculateCycleDeadline();
            return {
              ...next,
              quests: result.quests.map((quest, index): Quest =>
                createQuestFromGeneratedInput(quest, next.questCycle, index, dueAt),
              ),
              lastQuestGenAt: Date.now(),
            };
          });
          setSystemNotice(`New AI quests ready / ${result.ai_model ?? 'model'}.`);
          return;
        }
      }
      setGame((state) => regenerateQuests(state));
      setSystemNotice('New local quests ready.');
    } catch (error) {
      setGame((state) => regenerateQuests(state));
      setSystemNotice(error instanceof Error ? `REMOTE REFRESH FAILED / ${error.message}` : 'REMOTE REFRESH FAILED / local fallback.');
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <LinearGradient colors={['#01030A', '#061A34', '#020714']} style={styles.appShell}>
      <SystemBackground intensity="ambient" />
      <StatusBar style="light" />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.phone}>
          <SystemBackground intensity="full" />
          {!isHydrated || !fontsLoaded || !authChecked ? (
            <LoadingScreen />
          ) : !game.scanComplete || !game.profile ? (
            <QuickScanScreen
              isGenerating={isGenerating}
              notice={systemNotice}
              onComplete={handleProfileComplete}
            />
          ) : (
            <MainApp
              game={game}
              notice={systemNotice}
              email={session?.user?.email ?? null}
              isGenerating={isGenerating}
              onSetTab={(tab) => setGame((state) => updateActiveTab(state, tab))}
              onCompleteQuest={(questId) => {
                setGame((state) => completeQuest(state, questId));
              }}
              onAllocateLevelUp={(allocation) => {
                setGame((state) => allocateLevelUp(state, allocation));
              }}
              onUseSkill={(skillKey, questId) => {
                setGame((state) => useSkill(state, skillKey, questId));
              }}
              onDailyReset={() => {
                setGame((state) => runDailyReset(state));
              }}
              onApplyDirective={(directive) => {
                setGame((state) => applySystemDirective(state, directive));
              }}
              onApplyRewardFlavor={(flavor) => {
                setGame((state) => applySystemRewardFlavor(state, flavor));
              }}
              onRegenerateQuests={handleRegenerateQuests}
              onReset={resetPrototype}
              onSignOut={handleSignOut}
              onUpdateProfile={handleUpdateProfile}
              onCloudBackup={handleCloudBackup}
              onCloudSignIn={handleCloudSignIn}
              onCloudSignUp={handleCloudSignUp}
              onRequestPasswordReset={handleRequestPasswordReset}
              onMarkBootShown={() => setGame((state) => ({ ...state, bootShown: true }))}
            />
          )}
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

function QuickScanScreen({
  isGenerating,
  notice,
  onComplete,
}: {
  isGenerating: boolean;
  notice: string | null;
  onComplete: (profile: Profile) => void;
}) {
  const [name, setName] = useState('');
  const [focus, setFocus] = useState('');
  const [scanMaterial, setScanMaterial] = useState('');
  const [showManualSetup, setShowManualSetup] = useState(false);
  const [goalOne, setGoalOne] = useState('');
  const [goalTwo, setGoalTwo] = useState('');
  const [goalThree, setGoalThree] = useState('');
  const [systemPersona, setSystemPersona] = useState<SystemPersonaKey>('TACTICIAN');
  const [baseline, setBaseline] = useState<BaselineKey>('intermediate');
  const [pressureLevel, setPressureLevel] = useState<PressureLevel>('standard');
  const [proofStyle, setProofStyle] = useState<ProofStyle>('mixed');

  const canSubmit = name.trim().length > 0 && focus.trim().length > 0;
  const selectedPersona = getSystemPersona(systemPersona);

  function beginStarterScan() {
    onComplete(createStarterProfile(scanMaterial));
  }

  function submitProfile() {
    if (!canSubmit) {
      return;
    }

    onComplete({
      name: name.trim(),
      focus: focus.trim(),
      goals: [goalOne.trim(), goalTwo.trim(), goalThree.trim()].filter(Boolean),
      systemPersona,
      baseline,
      pressureLevel,
      dailyMinutes: 1440,
      proofStyle,
    });
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1 }}
    >
      <ScrollView
        contentContainerStyle={styles.scanContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <SystemHeader eyebrow="GATE SIGNAL FOUND" title="Awakening Contract" subtitle="Gatebound starts simple. The System learns from your proof, chat, completed quests, and failed quests." />

        <Panel>
          <Text style={styles.panelTitle}>CANDIDATE / UNREGISTERED</Text>
          <Text style={styles.bodyText}>
            You can start without filling in a profile. The first quests are simple, then the app learns from what you do.
          </Text>

          <View style={styles.directiveBlock}>
            <Text style={styles.directiveLine}>&gt; THE SYSTEM IS OBSERVING</Text>
            <Text style={styles.directiveLine}>&gt; FIRST GATE / BASIC QUESTS</Text>
            <Text style={styles.directiveLine}>&gt; LEARNS / GOALS, QUESTS, PRESSURE, VOICE</Text>
          </View>

          <Field
            label="Optional notes"
            value={scanMaterial}
            onChangeText={setScanMaterial}
            placeholder="Paste notes, goals, or leave blank"
            multiline
          />

          {notice ? <Text style={styles.authMessage}>{notice}</Text> : null}
          <SystemButton
            label={isGenerating ? 'Creating starter quests...' : 'Begin awakening'}
            onPress={beginStarterScan}
            disabled={isGenerating}
          />
          <Pressable
            style={styles.authSwitchButton}
            onPress={() => setShowManualSetup((current) => !current)}
          >
            <Text style={styles.authSwitchText}>{showManualSetup ? 'Hide manual setup' : 'Set up manually'}</Text>
          </Pressable>
        </Panel>

        {showManualSetup ? (
          <>
            <Panel>
              <Text style={styles.panelTitle}>MANUAL SETUP</Text>
              <Text style={styles.bodyText}>
                Optional. Use this if you want to tell the app more before starting.
              </Text>

              <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Dara" />
              <Field label="Current mission" value={focus} onChangeText={setFocus} placeholder="e.g. build my mobile app" />
              <Field label="Goal 1" value={goalOne} onChangeText={setGoalOne} placeholder="Most important 6 month outcome" />
              <Field label="Goal 2" value={goalTwo} onChangeText={setGoalTwo} placeholder="Secondary outcome" />
              <Field label="Goal 3" value={goalThree} onChangeText={setGoalThree} placeholder="Optional third outcome" />
            </Panel>

            <Panel>
              <Text style={styles.panelTitle}>SYSTEM PERSONALITY</Text>
              <Text style={styles.bodyText}>{selectedPersona.name.toUpperCase()} / {selectedPersona.archetype}. {selectedPersona.tone}.</Text>
              <OptionGrid
                options={systemPersonas.map((persona) => ({ value: persona.key, label: persona.name, detail: persona.archetype }))}
                value={systemPersona}
                onChange={(value) => setSystemPersona(value as SystemPersonaKey)}
              />
            </Panel>

            <Panel>
              <Text style={styles.panelTitle}>STARTING LEVEL</Text>
              <Text style={styles.bodyText}>Choose your starting stats and how strict the quests should feel.</Text>
              <OptionGrid
                options={[
                  { value: 'beginner', label: 'Beginner', detail: 'lower stats' },
                  { value: 'intermediate', label: 'Intermediate', detail: 'balanced' },
                  { value: 'advanced', label: 'Advanced', detail: 'higher start' },
                ]}
                value={baseline}
                onChange={(value) => setBaseline(value as BaselineKey)}
              />
              <OptionGrid
                options={[
                  { value: 'low', label: 'Low pressure', detail: 'gentler' },
                  { value: 'standard', label: 'Standard', detail: 'balanced' },
                  { value: 'hard', label: 'Hard', detail: 'stricter' },
                ]}
                value={pressureLevel}
                onChange={(value) => setPressureLevel(value as PressureLevel)}
              />
              <OptionGrid
                options={[
                  { value: 'note', label: 'Note', detail: 'written proof' },
                  { value: 'photo', label: 'Photo', detail: 'visual proof' },
                  { value: 'timer', label: 'Timer', detail: 'time proof' },
                  { value: 'mixed', label: 'Mixed', detail: 'flexible' },
                ]}
                value={proofStyle}
                onChange={(value) => setProofStyle(value as ProofStyle)}
              />

              <SystemButton
                label={isGenerating ? 'Creating AI quests...' : 'Use manual setup'}
                onPress={submitProfile}
                disabled={!canSubmit || isGenerating}
              />
            </Panel>
          </>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function getNewSystemRewardFlavorRequests(previous: GameState, next: GameState): RewardFlavorRequest[] {
  const previousTitleKeys = new Set(previous.titles.map((title) => title.key));
  const previousSkillKeys = new Set(previous.skills.map((skill) => skill.key));
  const titleRequests: RewardFlavorRequest[] = next.titles
    .filter((title) => title.origin === 'system' && !previousTitleKeys.has(title.key))
    .map((title) => ({
      kind: 'title',
      key: title.key,
      trigger: 'quest_completed',
      fallback: {
        name: title.name,
        icon: title.icon,
        desc: title.desc,
        effect: title.effect,
      },
    }));
  const skillRequests: RewardFlavorRequest[] = next.skills
    .filter((skill) => skill.origin === 'system' && !previousSkillKeys.has(skill.key))
    .map((skill) => ({
      kind: 'skill',
      key: skill.key,
      trigger: 'quest_completed',
      fallback: {
        name: skill.name,
        icon: skill.icon,
        desc: skill.desc,
      },
    }));

  return [...titleRequests, ...skillRequests].slice(0, 2);
}

function MainApp({
  game,
  notice,
  email,
  isGenerating,
  onSetTab,
  onCompleteQuest,
  onAllocateLevelUp,
  onUseSkill,
  onDailyReset,
  onApplyDirective,
  onApplyRewardFlavor,
  onRegenerateQuests,
  onReset,
  onSignOut,
  onUpdateProfile,
  onCloudBackup,
  onCloudSignIn,
  onCloudSignUp,
  onRequestPasswordReset,
  onMarkBootShown,
}: {
  game: GameState;
  notice: string | null;
  email: string | null;
  isGenerating: boolean;
  onSetTab: (tab: TabKey) => void;
  onCompleteQuest: (questId: string) => void;
  onAllocateLevelUp: (allocation: AllocationInput) => void;
  onUseSkill: (skillKey: SkillKey, questId?: string) => void;
  onDailyReset: () => void;
  onApplyDirective: (directive: SystemDirective) => void;
  onApplyRewardFlavor: (flavor: SystemRewardFlavor) => void;
  onRegenerateQuests: () => void;
  onReset: () => void;
  onSignOut: () => void;
  onUpdateProfile: (profile: Profile) => Promise<{ error: string | null }>;
  onCloudBackup: () => Promise<{ error: string | null }>;
  onCloudSignIn: (email: string, password: string) => Promise<{ error: string | null; message?: string }>;
  onCloudSignUp: (email: string, password: string) => Promise<{ error: string | null; message?: string }>;
  onRequestPasswordReset: () => Promise<void>;
  onMarkBootShown: () => void;
}) {
  const [openQuest, setOpenQuest] = useState<Quest | null>(null);
  const [levelUp, setLevelUp] = useState(false);
  const [penalty, setPenalty] = useState(false);
  const [directive, setDirective] = useState<SystemDirective | null>(null);
  const [directiveShareCard, setDirectiveShareCard] = useState<ShareCardData | null>(null);
  const [openShareCard, setOpenShareCard] = useState<ShareCardData | null>(null);
  const [booting, setBooting] = useState(!game.bootShown);
  const [floatingText, setFloatingText] = useState<string | null>(null);
  const [chatKeyboardOpen, setChatKeyboardOpen] = useState(false);
  const unlockedTitleKeysRef = useRef(game.titles.filter((title) => title.unlocked).map((title) => title.key));
  const nextPendingDueAt = game.quests
    .filter((quest) => quest.status === 'pending')
    .reduce<number | null>((min, quest) => (min === null ? quest.dueAt : Math.min(min, quest.dueAt)), null);

  useDailyResetCheck(game.lastResetAt, nextPendingDueAt, () => {
    if (game.quests.some((quest) => quest.status === 'pending')) {
      warningHaptic();
      onDailyReset();
      setPenalty(true);
      triggerSystemDirective('daily_reset', { summary: 'Daily reset applied to unfinished quests.' });
    }
  });

  useEffect(() => {
    if (game.activeTab !== 'Chat') {
      setChatKeyboardOpen(false);
    }
  }, [game.activeTab]);

  useEffect(() => {
    const previousKeys = unlockedTitleKeysRef.current;
    const previousTitles = game.titles.map((title) => ({
      ...title,
      unlocked: previousKeys.includes(title.key),
    }));
    const newlyUnlocked = getNewlyUnlockedTitles({ ...game, titles: previousTitles }, game);
    const currentKeys = game.titles.filter((title) => title.unlocked).map((title) => title.key);

    unlockedTitleKeysRef.current = currentKeys;

    if (newlyUnlocked.length > 0) {
      successHaptic();
      triggerSystemDirective('title_unlocked', {
        summary: `${newlyUnlocked.map((title) => title.name).join(', ')} title signal unlocked.`,
      }, buildShareCardData(game, 'title_unlocked', { title: newlyUnlocked[0] }));
    }
  }, [game.titles]);

  function triggerSystemDirective(
    eventType: SystemEventType,
    event: Partial<{ summary: string; questId: string; proofDecision: ProofDecision; xpDelta: number }> = {},
    shareCard?: ShareCardData | null,
  ) {
    const payload = buildSystemEventPayload(game, eventType, event);
    const fallback = createFallbackSystemDirective(game, eventType);

    setDirective(fallback);
    setDirectiveShareCard(shareCard ?? createShareCardForEvent(eventType, game));
    void syncSystemDirective(eventType, payload).then((remoteDirective) => {
      const nextDirective = remoteDirective ?? fallback;
      onApplyDirective(nextDirective);
      if (remoteDirective) {
        setDirective(remoteDirective);
      }
    });
  }

  function triggerSystemRewardFlavor(projectedState: GameState, request: RewardFlavorRequest) {
    const payload = buildCompactAiPayload(projectedState, 'director_update', {
      type: 'reward_drop',
      summary: `${request.kind} reward ${request.fallback.name} appeared after ${request.trigger}. AI may rename flavor only.`,
    });

    void syncSystemRewardFlavor({ ...request, payload }).then((flavor) => {
      if (flavor) {
        onApplyRewardFlavor(flavor);
      }
    });
  }

  function completeFromModal(quest: Quest) {
    const projectedState = completeQuest(game, quest.id);
    const allComplete = projectedState.quests.every((item) => item.status !== 'pending');
    const shareKind: ShareCardKind | null = allComplete ? 'daily_clear' : projectedState.proofStreak > 0 && projectedState.proofStreak % 3 === 0 ? 'proof_streak' : null;
    const rewardFlavorRequests = getNewSystemRewardFlavorRequests(game, projectedState);
    successHaptic();
    onCompleteQuest(quest.id);
    rewardFlavorRequests.forEach((request) => triggerSystemRewardFlavor(projectedState, request));
    triggerSystemDirective('quest_completed', {
      questId: quest.id,
      summary: `${quest.title} completed and accepted.`,
      xpDelta: quest.xpReward,
    }, shareKind ? buildShareCardData(projectedState, shareKind) : null);
    setOpenQuest(null);
    setFloatingText(`+${quest.xpReward} EXP`);

    if (Math.floor((game.xp + quest.xpReward) / 200) + 1 > game.level) {
      setTimeout(() => {
        impactHaptic();
        setLevelUp(true);
        triggerSystemDirective('level_up', {
          questId: quest.id,
          summary: `${quest.title} pushed the user past the next level threshold.`,
        }, buildShareCardData(projectedState, 'level_up'));
      }, 520);
    }

    setTimeout(() => setFloatingText(null), 1400);
  }

  return (
    <View style={styles.mainApp}>
      <View style={styles.topBar}>
        <View style={styles.topTitleRow}>
          <View style={styles.topDiamond}>
            <SystemIcon name="radar" size={15} color="#E0FCFF" />
          </View>
          <Text style={styles.systemMark} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>THE SYSTEM</Text>
          <Text style={styles.systemSubcopy} numberOfLines={1}>/ {routeTitles[game.activeTab]}</Text>
        </View>
        <View style={styles.rankPill}>
          <SystemIcon name="rhombus-outline" size={12} color="#38D9FF" />
          <Text style={styles.rankPillText}>{game.rank}-RANK</Text>
        </View>
      </View>

      {notice ? (
        <View style={styles.systemNoticeBar}>
          <Text style={styles.systemNoticeText}>{notice}</Text>
        </View>
      ) : null}

      <View style={styles.contentFrame}>
        {game.activeTab === 'Status' ? (
          <StatusOverviewScreen
            game={game}
            onOpenShareCard={() => setOpenShareCard(buildShareCardData(game, 'awakening'))}
          />
        ) : null}
        {game.activeTab === 'Quests' ? (
          <QuestsScreen
            game={game}
            isGenerating={isGenerating}
            onOpenQuest={setOpenQuest}
            onRegenerateQuests={onRegenerateQuests}
          />
        ) : null}
        {game.activeTab === 'Skills' ? (
          <SkillsScreen
            game={game}
            onUseSkill={(skillKey, questId) => {
              try {
                onUseSkill(skillKey, questId);
                setFloatingText('SKILL ACTIVE');
              } catch (error) {
                setFloatingText(error instanceof Error ? error.message : 'SKILL DENIED');
              }
              setTimeout(() => setFloatingText(null), 1400);
            }}
          />
        ) : null}
        {game.activeTab === 'Chat' ? (
          <SystemChat game={game} onKeyboardChange={setChatKeyboardOpen} />
        ) : null}
        {game.activeTab === 'Log' ? (
          <LogScreen
            game={game}
            onTriggerPenalty={() => {
              onDailyReset();
              setPenalty(true);
              triggerSystemDirective('daily_reset', { summary: 'Manual daily reset test triggered from Log.' });
            }}
          />
        ) : null}
        {game.activeTab === 'Settings' ? (
          <SettingsScreen
            profile={game.profile}
            email={email}
            isSupabaseConfigured={isSupabaseConfigured}
            onUpdateProfile={onUpdateProfile}
            onSignOut={onSignOut}
            onResetLocal={onReset}
            onCloudBackup={onCloudBackup}
            onCloudSignIn={onCloudSignIn}
            onCloudSignUp={onCloudSignUp}
            onRequestPasswordReset={onRequestPasswordReset}
          />
        ) : null}
      </View>

      {!chatKeyboardOpen ? (
        <View style={styles.bottomTabs}>
          {tabs.map((tab) => {
            const selected = game.activeTab === tab;

            return (
              <Pressable
                key={tab}
                onPress={() => {
                  tapHaptic();
                  onSetTab(tab);
                }}
                style={[styles.tabButton, selected && styles.tabButtonActive]}
              >
                <View style={[styles.tabIcon, selected && styles.tabIconActive]}>
                  <SystemIcon
                    name={navIcons[tab]}
                    size={18}
                    color={selected ? '#F8FAFC' : 'rgba(186, 230, 253, 0.55)'}
                  />
                </View>
                <Text style={[styles.tabLabel, selected && styles.tabLabelActive]}>{tab}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {floatingText ? <FloatNotice text={floatingText} /> : null}
      {openQuest ? (
        <QuestDetailModal
          quest={openQuest}
          proofPayload={buildCompactAiPayload(game, 'review_proof', {
            type: 'proof_submitted',
            questId: openQuest.id,
            summary: `Proof submitted for ${openQuest.title}.`,
          })}
          onClose={() => setOpenQuest(null)}
          onProofReviewed={(decision) => {
            triggerSystemDirective('proof_reviewed', {
              questId: openQuest.id,
              proofDecision: decision,
              summary: `${openQuest.title} proof returned ${decision}.`,
            });
          }}
          onVerify={() => completeFromModal(openQuest)}
        />
      ) : null}
      {(levelUp || game.pendingAllocation) ? (
        <LevelUpModal
          game={game}
          onAllocate={(allocation) => {
            onAllocateLevelUp(allocation);
            setLevelUp(false);
            triggerSystemDirective('level_up', {
              summary: `Level ${game.level} allocation confirmed by the user.`,
            }, buildShareCardData(game, 'level_up'));
          }}
        />
      ) : null}
      {penalty ? <PenaltyModal details={game.lastPenalty} onClose={() => setPenalty(false)} /> : null}
      {directive && !levelUp && !penalty && !booting ? (
        <SystemDirectiveModal
          directive={directive}
          shareCard={directiveShareCard}
          onOpenShareCard={(card) => setOpenShareCard(card)}
          onClose={() => {
            setDirective(null);
            setDirectiveShareCard(null);
          }}
        />
      ) : null}
      {openShareCard ? <ShareCardModal card={openShareCard} onClose={() => setOpenShareCard(null)} /> : null}
      {booting ? <BootSequence onDone={() => { setBooting(false); onMarkBootShown(); }} /> : null}
    </View>
  );
}

function createShareCardForEvent(eventType: SystemEventType, game: GameState): ShareCardData | null {
  if (eventType === 'level_up') return buildShareCardData(game, 'level_up');
  if (eventType === 'title_unlocked') return buildShareCardData(game, 'title_unlocked');
  if (eventType === 'quest_completed' && game.proofStreak > 0 && game.proofStreak % 3 === 0) {
    return buildShareCardData(game, 'proof_streak');
  }
  return null;
}

function StatusScreen({ game }: { game: GameState }) {
  const xpProgress = (game.xp % 200) / 200;
  const profile = game.profile;
  const statPointTotal = game.stats.reduce((sum, stat) => sum + stat.value, 0);

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.screenContent}>
      <Panel>
        <View style={styles.identityHeader}>
          <BracketLabel>STATUS / WINDOW</BracketLabel>
          <Text style={styles.idText}>ID / 0028-{String(game.questCycle).padStart(3, '0')}</Text>
        </View>
        <View style={styles.identityBody}>
          <RankDiamond rank={game.rank} />
          <View style={styles.identityNameBlock}>
            <Text style={styles.identityLabel}>USER / NAME</Text>
            <Text style={styles.identityName}>{profile?.name}</Text>
            <Text style={styles.identityTitle}>{profile?.focus}</Text>
          </View>
          <View style={styles.levelBlock}>
            <Text style={styles.identityLabel}>LV</Text>
            <Text style={styles.levelNumber}>{String(game.level).padStart(2, '0')}</Text>
          </View>
        </View>
      </Panel>


      <Panel>
        <ResourceBar label="HP" value={game.hp} max={100} color="#FF5C72" />
        <ResourceBar label="MP" value={game.mp} max={100} color="#6BDBFF" />
        <ResourceBar label="EXP" value={Math.round(xpProgress * 100)} max={100} color="#FFD24D" suffix={`NEXT LV / ${200 - (game.xp % 200)}`} />
      </Panel>


      <Panel>
        <View style={styles.identityHeader}>
          <BracketLabel>PROGRESSION</BracketLabel>
          <Text style={styles.idText}>RESET / 04:00</Text>
        </View>
        <View style={styles.statusMetricGrid}>
          <View style={styles.statusMetricTile}>
            <Text style={styles.rewardMiniLabel}>STAT POINTS</Text>
            <Text style={styles.rewardMiniValue}>{game.unallocatedStatPoints}</Text>
          </View>
          <View style={styles.statusMetricTile}>
            <Text style={styles.rewardMiniLabel}>SKILL POINTS</Text>
            <Text style={styles.rewardMiniValue}>{game.unallocatedSkillPoints}</Text>
          </View>
          <View style={styles.statusMetricTile}>
            <Text style={styles.rewardMiniLabel}>DAILY STREAK</Text>
            <Text style={styles.rewardMiniValue}>{game.dailyStreak}</Text>
          </View>
          <View style={styles.statusMetricTile}>
            <Text style={styles.rewardMiniLabel}>PROOF STREAK</Text>
            <Text style={styles.rewardMiniValue}>{game.proofStreak}</Text>
          </View>
        </View>
        <TraitRow title="Rank growth" body="Rank uses more than XP: level, finished days, and boss quest streaks all matter." />
      </Panel>

      <Panel>
        <View style={styles.identityHeader}>
          <BracketLabel>ATTRIBUTES</BracketLabel>
          <Text style={styles.idText}>POINTS / {statPointTotal}</Text>
        </View>
        {game.stats.map((stat, index) => (
          <StatRow key={stat.key} label={`${stat.key} / ${stat.label}`} value={stat.value} last={index === game.stats.length - 1} />
        ))}
      </Panel>

      <Panel>
        <BracketLabel>DAILY / RULES</BracketLabel>
        <View style={styles.directiveBlock}>
          <Text style={styles.directiveLine}>&gt; DONE TODAY / {game.quests.filter((quest) => quest.status === 'complete').length} OF {game.quests.length} QUESTS</Text>
          <Text style={styles.directiveLine}>&gt; DAILY RESET / 04:00</Text>
          <Text style={styles.directiveLine}>&gt; MISSED QUESTS / XP AND STAT LOSS</Text>
        </View>
        <TraitRow title="Prototype Hunter" body="Rank uses more than XP: level, finished days, and boss quest streaks all matter." />
        <TraitRow title="Manual Proof" body="Private beta proof supports a note, optional photo, and optional timer." />
      </Panel>
    </ScrollView>
  );
}

function StatusOverviewScreen({
  game,
  onOpenShareCard,
}: {
  game: GameState;
  onOpenShareCard: () => void;
}) {
  const [selectedStat, setSelectedStat] = useState<GameState['stats'][number] | null>(null);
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
  const resetLabel = `${String(game.dailyResetHour).padStart(2, '0')}:00`;
  const memory = getSystemMemorySummary(game);

  return (
    <>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.screenContent, styles.statusCompactContent]}>
      <Panel compact>
        <View style={styles.identityHeader}>
          <BracketLabel>STATUS / WINDOW</BracketLabel>
          <Text style={styles.idText}>ID / 0028-{String(game.questCycle).padStart(3, '0')}</Text>
        </View>
        <View style={styles.statusHunterRow}>
          <RankDiamond rank={game.rank} />
          <View style={styles.statusHunterMain}>
            <Text style={styles.identityLabel}>RANK / TITLE</Text>
            <Text style={[styles.identityName, styles.statusRankName]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.74}>
              {game.rank}-Rank / Lv. {game.level}
            </Text>
            <Text style={styles.identityTitle}>{context.title}</Text>
            <Text style={styles.statusOperatorInline} numberOfLines={1}>USER / {profile?.name ?? 'Unknown User'}</Text>
          </View>
          <View style={styles.statusPersonaStack}>
            <Text style={styles.identityLabel}>SYS</Text>
            <Text style={styles.personaBadge} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.62}>
              {persona.name}
            </Text>
          </View>
        </View>
        <View style={styles.statusResourceStack}>
          <ResourceBar label="HP" value={game.hp} max={100} color="#FF5C72" />
          <ResourceBar label="MP" value={game.mp} max={100} color="#6BDBFF" />
          <ResourceBar label="EXP" value={Math.round(xpProgress * 100)} max={100} color="#FFD24D" suffix={`NEXT LV / ${200 - (game.xp % 200)}`} />
        </View>
        <Pressable
          onPress={onOpenShareCard}
          style={({ pressed }) => [styles.shareStatusButton, pressed && styles.shareStatusButtonPressed]}
        >
          <SystemIcon name="share-variant" size={16} color="#082F49" />
          <Text style={styles.shareStatusButtonText}>Share status</Text>
        </Pressable>
      </Panel>

      <Panel compact>
        <View style={styles.identityHeader}>
          <BracketLabel>CURRENT / MISSION</BracketLabel>
          <Text style={styles.idText}>RESET / {resetLabel}</Text>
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

      <Panel compact>
        <View style={styles.identityHeader}>
          <BracketLabel>ATTRIBUTES</BracketLabel>
          <Text style={styles.idText}>POINTS / {statPointTotal}</Text>
        </View>
        <View style={styles.compactStatGrid}>
          {game.stats.map((stat) => (
            <CompactStatTile key={stat.key} stat={stat} onPress={() => setSelectedStat(stat)} />
          ))}
        </View>
      </Panel>

      <Panel compact>
        <View style={styles.identityHeader}>
          <BracketLabel>SYSTEM / MEMORY</BracketLabel>
          <Text style={styles.idText}>LOCAL</Text>
        </View>
        <View style={styles.memoryGrid}>
          <MemoryChip label="BEST TIME" value={memory.bestCompletionTime} />
          <MemoryChip label="HABIT" value={memory.strongestHabit} />
          <MemoryChip label="BLOCK" value={memory.repeatedBlocker} />
          <MemoryChip label="PROOF" value={memory.preferredProof} />
        </View>
      </Panel>
    </ScrollView>
    {selectedStat ? <StatInfoModal stat={selectedStat} onClose={() => setSelectedStat(null)} /> : null}
    </>
  );
}

function MemoryChip({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.memoryChip}>
      <Text style={styles.memoryChipLabel}>{label}</Text>
      <Text style={styles.memoryChipValue} numberOfLines={2}>{value}</Text>
    </View>
  );
}

function QuestsScreen({
  game,
  isGenerating,
  onOpenQuest,
  onRegenerateQuests,
}: {
  game: GameState;
  isGenerating: boolean;
  onOpenQuest: (quest: Quest) => void;
  onRegenerateQuests: () => void;
}) {
  const pendingCount = game.quests.filter((quest) => quest.status === 'pending').length;
  const totalCount = Math.max(game.quests.length, 1);
  const allComplete = pendingCount === 0 && game.quests.length > 0;
  const earliestDue = game.quests
    .filter((quest) => quest.status === 'pending')
    .reduce<number | null>((min, quest) => (min === null ? quest.dueAt : Math.min(min, quest.dueAt)), null);
  const deadline = earliestDue ?? calculateCycleDeadline(Date.now(), game.dailyResetHour);
  const countdown = useCountdown(deadline, !allComplete);
  const timerTitle = allComplete ? 'DAILY CLEAR' : countdown.expired ? 'DAILY RESET PASSED' : 'DAILY RESET IN';
  const timerValue = allComplete ? 'DONE' : countdown.formatted;
  const timerHint = allComplete ? 'QUESTS CLEAR' : countdown.expired ? 'PENALTY PENDING' : 'TIME LEFT';

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.screenContent}>
      <Panel>
        <View style={styles.questHeader}>
          <View style={styles.questHeaderTitleBlock}>
            <BracketLabel>DAILY / QUEST / LOG</BracketLabel>
            <Text style={styles.questCycleTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>{timerTitle}</Text>
          </View>
          <View style={styles.timerBlock}>
            <Text style={styles.timerText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>{timerValue}</Text>
            <Text style={styles.timerWarn}>{timerHint}</Text>
          </View>
        </View>
        <StripeDivider />
        <View style={styles.questProgressRow}>
          <Text style={styles.questProgressLabel}>COMPLETED</Text>
          <View style={styles.questProgressTrack}>
            <View style={[styles.questProgressFill, { width: `${((game.quests.length - pendingCount) / totalCount) * 100}%` }]} />
          </View>
          <Text style={styles.questProgressCount}>{game.quests.length - pendingCount}/{game.quests.length}</Text>
        </View>
      </Panel>

      <Panel>
        <View style={styles.objectivesPanelInner}>
          <BracketLabel>ACTIVE / QUESTS</BracketLabel>
          {game.quests.length === 0 ? (
            <Text style={styles.bodyText}>No quests yet. Create a new daily set to continue.</Text>
          ) : (
            <View style={styles.questList}>
              {game.quests.map((quest) => (
                <QuestRow
                  key={quest.id}
                  quest={quest}
                  onOpen={() => onOpenQuest(quest)}
                />
              ))}
            </View>
          )}
        </View>
      </Panel>

      {allComplete || game.quests.length === 0 || countdown.expired ? (
        <Panel>
          <BracketLabel>DAILY / CONTROL</BracketLabel>
          <Text style={styles.bodyText}>
            {allComplete
              ? 'All quests are done. Create a new daily set to keep going.'
              : countdown.expired
              ? 'Daily time is over. Create a fresh set and continue.'
              : 'No active quests found.'}
          </Text>
          <SystemButton
            label={isGenerating ? 'Creating AI quests...' : 'Create new quests'}
            onPress={onRegenerateQuests}
            disabled={isGenerating}
          />
        </Panel>
      ) : null}
    </ScrollView>
  );
}

function QuestRow({
  quest,
  onOpen,
}: {
  quest: Quest;
  onOpen: () => void;
}) {
  const locked = quest.status !== 'pending';
  const progress = quest.status === 'complete' ? 1 : quest.status === 'failed' ? 0 : 0;
  const goal = 1;

  return (
    <Pressable
      onPress={onOpen}
      disabled={locked}
      style={[styles.questRow, quest.status === 'complete' && styles.questRowDone]}
    >
      <View style={styles.questTopRow}>
        <Pressable
          onPress={(event) => {
            event.stopPropagation();
            if (quest.status === 'pending') {
              onOpen();
            }
          }}
          disabled={locked}
          style={[styles.questCheckBox, quest.status === 'complete' && styles.questCheckBoxDone]}
        >
          <Text style={styles.questCheckText}>{quest.status === 'complete' ? 'OK' : ''}</Text>
        </Pressable>
        <View style={styles.questTitleBlock}>
          <Text style={styles.questTitle} numberOfLines={2}>{quest.title}</Text>
          <View style={styles.questMetaRow}>
            <Text style={styles.questTarget} numberOfLines={2}>{quest.statKey} / {quest.reasoning.split('.')[0].toUpperCase()}</Text>
            <Text style={styles.questProgressText}>[{progress}/{goal}]</Text>
          </View>
        </View>
        <View style={styles.rewardBlock}>
          <Text style={styles.rewardMiniLabel}>REWARD</Text>
          <Text style={styles.rewardMiniValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>+{quest.xpReward} EXP</Text>
        </View>
      </View>
    </Pressable>
  );
}

function LogScreen({
  game,
  onTriggerPenalty,
}: {
  game: GameState;
  onTriggerPenalty: () => void;
}) {
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.screenContent}>
      <Panel>
        <View style={styles.logPanelHeader}>
          <BracketLabel>SYSTEM / MESSAGE / LOG</BracketLabel>
        </View>
        <View style={styles.logList}>
          {game.logs.map((entry) => (
            <LogEntryRow key={entry.id} entry={entry} />
          ))}
        </View>
      </Panel>

      <Panel>
        <View style={styles.simPanelInner}>
          <BracketLabel danger>RESET / TOOLS</BracketLabel>
          <Text style={styles.simDescription}>
            FOR LOCAL BETA TESTING ONLY.{'\n'}
            RUN DAILY RESET TO APPLY PENALTIES FOR UNFINISHED QUESTS.
          </Text>
          <View style={styles.simSingleButtonRow}>
            <DangerButton label="Run daily reset" onPress={onTriggerPenalty} />
          </View>
        </View>
      </Panel>
    </ScrollView>
  );
}

function LogEntryRow({ entry }: { entry: GameState['logs'][number] }) {
  const color = {
    SYS: '#C8F2FF',
    ACK: '#5BFFA0',
    ERR: '#FF3A5C',
    AI: '#C4B5FD',
    RANK: '#FFD24D',
    USER: '#DBF3FF',
  }[entry.type];

  return (
    <View style={styles.logEntryRow}>
      <Text style={styles.logEntryTime}>{formatTime(entry.timestamp)}</Text>
      <Text style={[styles.logEntryText, { color }]}>
        <Text style={{ color }}>{'>'} </Text>
        {entry.text}
      </Text>
    </View>
  );
}

function QuestDetailModal({
  quest,
  proofPayload,
  onClose,
  onProofReviewed,
  onVerify,
}: {
  quest: Quest;
  proofPayload?: unknown;
  onClose: () => void;
  onProofReviewed: (decision: ProofDecision) => void;
  onVerify: () => void;
}) {
  const [showProof, setShowProof] = useState(false);

  return (
    <Overlay onClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 14 : 0}
        style={styles.modalKeyboardAvoid}
      >
        <View style={[styles.modalCard, showProof ? styles.proofModalCard : styles.questModalCard]}>
          <View style={styles.modalShell}>
            <View style={styles.modalTopRow}>
              <BracketLabel>{showProof ? 'SUBMIT / PROOF' : 'QUEST / DETAILS'}</BracketLabel>
              <Pressable onPress={onClose} style={styles.closeButton}>
                <Text style={styles.closeButtonText}>X</Text>
              </Pressable>
            </View>

            {showProof ? (
              <ScrollView
                style={styles.modalScroll}
                contentContainerStyle={styles.modalScrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                <ProofForm
                  questId={quest.id}
                  questTitle={quest.title}
                  verificationRequirements={quest.verify}
                  quest={{
                    id: quest.id,
                    title: quest.title,
                    description: quest.description,
                    stat_key: quest.statKey,
                    difficulty: quest.difficulty,
                    verification_requirements: [quest.verify],
                  }}
                  payload={proofPayload}
                  onSubmitted={(result) => {
                    setShowProof(false);
                    onProofReviewed(result.decision);
                    if (result.decision === 'accepted') {
                      onVerify();
                    }
                  }}
                  onCancel={() => setShowProof(false)}
                />
              </ScrollView>
            ) : (
              <View style={styles.modalStaticContent}>
                <StripeDivider />
                <Text style={styles.questGateStamp}>QUEST FOUND</Text>
                <Text style={styles.modalTitle}>{quest.title}</Text>
                <Text style={styles.modalDesc}>{quest.description}</Text>

                {quest.breakdown && quest.breakdown.length > 0 ? (
                  <View style={styles.verifyBlock}>
                  <Text style={styles.verifyHeading}>STEPS</Text>
                    {quest.breakdown.map((step, index) => (
                      <Text key={index} style={styles.verifyLine}>{'> '} {step}</Text>
                    ))}
                  </View>
                ) : null}

                <View style={styles.rewardGrid}>
                  <RewardCell label="EXP" value={`+${quest.xpReward}`} color="#FFD24D" />
                  <RewardCell label="STAT" value={quest.statKey} color="#C8F2FF" />
                  <RewardCell label="RISK" value={String(quest.stake)} color="#FF5C72" />
                  <RewardCell label="DIFFICULTY" value={quest.difficulty.toUpperCase()} color="#C4B5FD" />
                </View>
              </View>
            )}
            {!showProof ? (
              <View style={styles.modalFooter}>
                <SystemButton label="Submit proof" onPress={() => setShowProof(true)} />
              </View>
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Overlay>
  );
}

function RewardCell({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={styles.rewardCell}>
      <Text style={styles.rewardLabel}>{label}</Text>
      <Text style={[styles.rewardValue, { color }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>{value}</Text>
    </View>
  );
}

function LevelUpModal({
  game,
  onAllocate,
}: {
  game: GameState;
  onAllocate: (allocation: AllocationInput) => void;
}) {
  const pending = game.pendingAllocation;
  const requiredStatPoints = pending?.statPoints ?? game.unallocatedStatPoints;
  const requiredSkillPoints = pending?.skillPoints ?? 0;
  const [statPlan, setStatPlan] = useState<Partial<Record<StatKey, number>>>({});
  const [skillKey, setSkillKey] = useState<SkillKey | undefined>(undefined);
  const spentStats = Object.values(statPlan).reduce((sum, value) => sum + (value ?? 0), 0);
  const canConfirm = spentStats === requiredStatPoints && (requiredSkillPoints === 0 || Boolean(skillKey));

  function adjustPlan(statKey: StatKey, delta: number) {
    setStatPlan((current) => {
      const nextValue = Math.max(0, (current[statKey] ?? 0) + delta);
      const next = { ...current, [statKey]: nextValue };
      const nextTotal = Object.values(next).reduce((sum, value) => sum + (value ?? 0), 0);

      if (nextTotal > requiredStatPoints) {
        return current;
      }

      return next;
    });
  }

  return (
    <Overlay onClose={() => undefined} dimColor="rgba(0, 10, 25, 0.9)">
      <PanelIn style={styles.levelModal}>
        <View style={styles.levelModalHeader}>
          <FlickerText style={styles.notificationRule}>NOTIFICATION</FlickerText>
          <Text style={styles.levelUpTitle}>LEVEL UP</Text>
          <Text style={styles.levelUpSubtitle}>YOU HAVE REACHED LV. {String(game.level).padStart(2, '0')}</Text>
        </View>

        <ScrollView
          style={styles.levelModalScroll}
          contentContainerStyle={styles.levelModalScrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Panel>
            <Text style={styles.verifyHeading}>CHOOSE STAT POINTS</Text>
            {game.stats.map((stat) => (
              <View key={stat.key} style={styles.allocationControlRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.statRowLabel}>{stat.key} / {stat.label}</Text>
                  <Text style={styles.skillDesc}>CURRENT {stat.value} / ADD {statPlan[stat.key] ?? 0}</Text>
                </View>
                <Pressable style={styles.pointButton} onPress={() => adjustPlan(stat.key, -1)}>
                  <Text style={styles.pointButtonText}>-</Text>
                </Pressable>
                <Text style={styles.allocationValue}>{statPlan[stat.key] ?? 0}</Text>
                <Pressable style={styles.pointButton} onPress={() => adjustPlan(stat.key, 1)}>
                  <Text style={styles.pointButtonText}>+</Text>
                </Pressable>
              </View>
            ))}
            <View style={styles.unallocatedRow}>
              <Text style={styles.unallocatedLabel}>STAT POINTS NEEDED</Text>
              <Text style={styles.unallocatedValue}>{spentStats}/{requiredStatPoints}</Text>
            </View>
          </Panel>

          {requiredSkillPoints > 0 ? (
            <Panel>
              <Text style={styles.verifyHeading}>CHOOSE ONE SKILL</Text>
              {game.skills.map((skill) => (
                <Pressable
                  key={skill.key}
                  onPress={() => setSkillKey(skill.key)}
                  style={[styles.skillSelectRow, skillKey === skill.key && styles.skillSelectRowActive]}
                >
                  <View style={styles.activeSkillIcon}>
                    <SystemIcon name={getSkillIconName(skill)} size={20} color="#C8F2FF" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.skillName}>{skill.name} / LV.{skill.level}</Text>
                    <Text style={styles.skillDesc}>{skill.unlocked ? 'UPGRADE SKILL' : skill.unlockRequirement}</Text>
                  </View>
                </Pressable>
              ))}
            </Panel>
          ) : null}
        </ScrollView>

        <View style={styles.levelModalFooter}>
          <View style={styles.levelModalFooterStatus}>
            <Text style={styles.unallocatedLabel}>POINTS USED</Text>
            <Text style={styles.unallocatedValue}>
              {spentStats}/{requiredStatPoints} STAT{requiredSkillPoints > 0 ? ` / ${skillKey ? '1' : '0'}/${requiredSkillPoints} SKILL` : ''}
            </Text>
          </View>
          <SystemButton
            label={canConfirm ? 'Confirm level up' : 'Use required points'}
            onPress={() => onAllocate({ stats: statPlan, skillKey })}
            disabled={!canConfirm}
            flush
          />
        </View>
      </PanelIn>
    </Overlay>
  );
}

function SystemDirectiveModal({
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
        <Panel>
          <TypedLine text={directive.systemMessage} style={styles.directiveModalMessage} speed={14} />
          <StripeDivider />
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

function DirectiveModalRow({ label, detail }: { label: string; detail: string }) {
  return (
    <View style={styles.directiveModalRow}>
      <Text style={styles.directiveModalLabel}>{label}</Text>
      <Text style={styles.directiveModalDetail}>{detail}</Text>
    </View>
  );
}

function PenaltyModal({ details, onClose }: { details: GameState['lastPenalty']; onClose: () => void }) {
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
          <TypedLine text="ENFORCEMENT INITIATED. CONSEQUENCES APPLIED:" style={styles.penaltyIntro} />
          <PenaltyRow label="XP LOSS" detail={xpDetail} />
          <PenaltyRow label="STAT DECAY" detail={statDetail} />
          <PenaltyRow label="STREAK INTERRUPT" detail="DAILY / PROOF STREAK RESET" />
          <PenaltyRow label="IN-APP ONLY" detail="NO MONEY OR DEVICE LOCK IN V1" />
        </Panel>

        <Text style={styles.penaltyFinal}>DO NOT DISAPPOINT THE SYSTEM AGAIN.</Text>
        <DangerButton label="Accept penalty" onPress={onClose} />
      </ShakeView>
    </Overlay>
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

function SystemHeader({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  return (
    <View style={styles.scanHeader}>
      <Text style={styles.scanEyebrow}>{eyebrow}</Text>
      <Text style={styles.scanTitle}>{title}</Text>
      <Text style={styles.scanSubtitle}>{subtitle}</Text>
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  hint,
  secureTextEntry = false,
  multiline = false,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  hint?: string;
  secureTextEntry?: boolean;
  multiline?: boolean;
  keyboardType?: 'default' | 'numeric' | 'email-address';
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#64748B"
        secureTextEntry={secureTextEntry}
        autoCapitalize="none"
        keyboardType={keyboardType}
        multiline={multiline}
        numberOfLines={multiline ? 4 : 1}
        style={[styles.input, multiline && styles.scanInputMulti]}
      />
    </View>
  );
}

function OptionGrid({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: string; label: string; detail: string }>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <View style={styles.optionGrid}>
      {options.map((option) => {
        const selected = option.value === value;

        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[styles.optionTile, selected && styles.optionTileSelected]}
          >
            <Text style={[styles.optionLabel, selected && styles.optionLabelSelected]}>{option.label}</Text>
            <Text style={styles.optionDetail}>{option.detail}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function BracketLabel({ children, danger }: { children: React.ReactNode; danger?: boolean }) {
  return (
    <Text style={[styles.bracketLabel, danger && styles.bracketLabelDanger]}>
      [ {children} ]
    </Text>
  );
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

function StatRow({ label, value, last }: { label: string; value: number; last?: boolean }) {
  return (
    <View style={[styles.statRow, last && styles.statRowLast]}>
      <Text style={styles.statRowLabel}>{label}</Text>
      <Text style={styles.statRowValue}>{value}</Text>
    </View>
  );
}

function CompactStatTile({ stat, onPress }: { stat: GameState['stats'][number]; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.compactStatTile, pressed && styles.compactStatTilePressed]}>
      <View style={styles.compactStatCopy}>
        <Text style={styles.compactStatKey}>{stat.key}</Text>
        <Text style={styles.compactStatName} numberOfLines={1}>{stat.label}</Text>
      </View>
      <Text style={styles.compactStatValue}>{stat.value}</Text>
    </Pressable>
  );
}

function StatInfoModal({ stat, onClose }: { stat: GameState['stats'][number]; onClose: () => void }) {
  const band = getStatBand(stat.value);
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
          {info.effects.map((effect, index) => (
            <DirectiveModalRow key={effect} label={`EFFECT ${index + 1}`} detail={effect} />
          ))}
        </Panel>
        <SystemButton label="Got it" onPress={onClose} />
      </PanelIn>
    </Overlay>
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
  const fill = useRef(new Animated.Value(0)).current;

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

function SectionTitle({ title }: { title: string }) {
  return (
    <View style={styles.sectionTitleRow}>
      <View style={styles.titleRule} />
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.titleRule} />
    </View>
  );
}

function StripeDivider() {
  return (
    <View style={styles.stripeDivider}>
      {Array.from({ length: 32 }).map((_, index) => (
        <View key={index} style={styles.stripeMark} />
      ))}
    </View>
  );
}

function MetaChip({ label }: { label: string }) {
  return (
    <View style={styles.metaChip}>
      <Text style={styles.metaChipText}>{label}</Text>
    </View>
  );
}

function TraitRow({ title, body }: { title: string; body: string }) {
  return (
    <View style={styles.traitRow}>
      <Text style={styles.traitTitle}>{title}</Text>
      <Text style={styles.traitBody}>{body}</Text>
    </View>
  );
}

function DetailLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailLine}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

function formatTime(timestamp: number) {
  return new Intl.DateTimeFormat('en', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp));
}
