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
  syncCloudStateRestore,
  syncBossGateFlavor,
  syncRegenerateQuests,
  syncSystemDirective,
  syncSystemEvolutionFlavor,
  syncSystemRewardFlavor,
} from './src/sync';
import { useDailyResetCheck } from './src/hooks/useDailyResetCheck';
import { FloatNotice } from './src/components/app-shell/FloatNotice';
import { LoadingScreen } from './src/components/app-shell/LoadingScreen';
import {
  Panel,
  SystemButton,
} from './src/components/app-shell/ShellPrimitives';
import { SystemBackground } from './src/components/app-shell/SystemBackground';
import { LevelUpModal } from './src/components/modals/LevelUpModal';
import { CloudRestorePrompt } from './src/components/modals/CloudRestorePrompt';
import { QuestDetailModal } from './src/components/modals/QuestDetailModal';
import { PenaltyModal, SystemDirectiveModal } from './src/components/modals/SystemModals';
import { ShareCardModal } from './src/components/share/ShareCardModal';
import type { ProofFormResult } from './src/components/ProofForm';
import SystemChat from './src/components/SystemChat';
import {
  SystemIcon,
  navIcons,
} from './src/components/system';
import { BootSequence } from './src/screens/app-shell/BootSequence';
import { LogScreen } from './src/screens/LogScreen';
import { QuestsScreen } from './src/screens/QuestsScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import SkillsScreen from './src/screens/SkillsScreen';
import { StatusOverviewScreen } from './src/screens/StatusOverviewScreen';
import {
  applySystemDirective,
  buildCompactAiPayload,
  buildSystemEventPayload,
  createFallbackSystemDirective,
} from './src/systemDirector';
import { impactHaptic, successHaptic, tapHaptic, warningHaptic } from './src/deviceFeedback';
import { buildShareCardData, type ShareCardData, type ShareCardKind } from './src/shareCard';
import {
  buildRewardFlavorPayload,
  getNewSystemRewardFlavorRequests,
  type RewardFlavorRequest,
} from './src/rewardFlavor';
import { buildBossGatePayload } from './src/bossGate';
import { buildDailyQuestPlanningPayload } from './src/questPlanning';
import {
  getCloudStateFingerprint,
  getCloudStateSyncAction,
} from './src/cloudState';
import { getUnlockedTabs } from './src/awakeningProgression';
import { buildSystemEvolutionPayload } from './src/systemEvolution';
import {
  AllocationInput,
  BossGateFlavorCandidate,
  GameState,
  Profile,
  Quest,
  QuestCompletionProof,
  SkillKey,
  BaselineKey,
  PressureLevel,
  ProofStyle,
  ProofDecision,
  SystemPersonaKey,
  SystemDirective,
  SystemEventType,
  SystemEvolutionFlavor,
  SystemRewardFlavor,
  TabKey,
  applySystemEvolutionFlavor,
  allocateLevelUp,
  buildSystemContext,
  calculateCycleDeadline,
  calculateLevel,
  completeQuest,
  createEmptyState,
  createAwakeningState,
  createLog,
  createQuestFromGeneratedInput,
  createStarterProfile,
  getNewlyUnlockedTitles,
  getRecoveredMp,
  getSystemEvolutionCandidates,
  getSystemPersona,
  normalizeSystemProtocol,
  normalizeSavedState,
  recordProofReview,
  regenerateQuests,
  runDailyReset,
  systemPersonas,
  updateActiveTab,
  applySystemRewardFlavor,
  applyBossGateFlavor,
  getBossGateFlavorCandidates,
  useSkill,
} from './src/system';
import { SkillConfirmModal, type SkillRuntime } from './src/screens/skills/SkillModals';

type PendingCloudRestore = {
  state: GameState;
  uploadedAt: string | null;
  localSummary: string[];
  cloudSummary: string[];
};

const routeTitles: Record<TabKey, string> = {
  Status: 'STATUS',
  Quests: 'QUESTS',
  Skills: 'SKILLS',
  Chat: 'CHAT',
  Log: 'LOG',
  Settings: 'SETTINGS',
};

export default function App() {
  const [game, setGame] = useState<GameState>(() => createEmptyState());
  const [isHydrated, setIsHydrated] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [authChecked, setAuthChecked] = useState(!isSupabaseConfigured);
  const [systemNotice, setSystemNotice] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [pendingCloudRestore, setPendingCloudRestore] = useState<PendingCloudRestore | null>(null);
  const reconciledSessionIds = useRef<Set<string>>(new Set());
  const cloudReconcileInFlight = useRef(false);
  const cloudBackupTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCloudBackupFingerprint = useRef<string | null>(null);
  const latestGameRef = useRef(game);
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
    latestGameRef.current = game;
  }, [game]);

  useEffect(() => {
    if (isHydrated) {
      saveState(game);
    }
  }, [game, isHydrated]);

  useEffect(() => {
    if (!isHydrated || !session) {
      return;
    }

    void reconcileCloudStateForSession(session);
  }, [isHydrated, session?.user.id]);

  useEffect(() => {
    if (!isHydrated || !session || !game.scanComplete || !game.profile || cloudReconcileInFlight.current || pendingCloudRestore) {
      return undefined;
    }

    const fingerprint = getCloudStateFingerprint(game);

    if (fingerprint === lastCloudBackupFingerprint.current) {
      return undefined;
    }

    if (cloudBackupTimer.current) {
      clearTimeout(cloudBackupTimer.current);
    }

    cloudBackupTimer.current = setTimeout(() => {
      if (cloudReconcileInFlight.current) {
        return;
      }

      void syncLocalStateBackup(game).then((result) => {
        if (result.error) {
          console.warn('[sync] automatic cloud backup failed:', result.error);
          return;
        }

        lastCloudBackupFingerprint.current = fingerprint;
      });
    }, 1800);

    return () => {
      if (cloudBackupTimer.current) {
        clearTimeout(cloudBackupTimer.current);
        cloudBackupTimer.current = null;
      }
    };
  }, [game, isHydrated, pendingCloudRestore, session?.user.id]);

  async function resetPrototype() {
    clearCloudSyncSessionState();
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
          setSystemNotice(`LOCAL AWAKENING READY / cloud profile save failed: ${profileResult.error}`);
        } else {
          setSystemNotice('AWAKENING TRIAL READY / cloud link active.');
        }
      } else {
        setSystemNotice(null);
      }

      setGame(createAwakeningState(profile));
    } catch (error) {
      setGame(createAwakeningState(profile));
      setSystemNotice(error instanceof Error ? `LOCAL AWAKENING READY / ${error.message}` : null);
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleSignOut() {
    if (isSupabaseConfigured && session && game.scanComplete) {
      const backupResult = await syncLocalStateBackup(game);
      if (backupResult.error) {
        setSystemNotice(`SIGN OUT BLOCKED / backup failed: ${backupResult.error}`);
        return;
      }
    }

    if (isSupabaseConfigured) {
      await signOut();
    }

    await clearSavedState();
    clearCloudSyncSessionState();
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
      lastCloudBackupFingerprint.current = getCloudStateFingerprint(game);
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

    const restoreMessage = result.data.session
      ? await reconcileCloudStateForSession(result.data.session)
      : null;

    return { error: null, message: restoreMessage ?? 'CLOUD LINK ACTIVE' };
  }

  async function reconcileCloudStateForSession(activeSession: Session) {
    if (reconciledSessionIds.current.has(activeSession.user.id)) {
      return null;
    }

    reconciledSessionIds.current.add(activeSession.user.id);
    cloudReconcileInFlight.current = true;
    let keepReconciled = false;

    try {
      const result = await syncCloudStateRestore();
      const restoredState = result.state ? normalizeSavedState(result.state) : null;
      const action = getCloudStateSyncAction(latestGameRef.current, restoredState);

      if (action === 'restore' && restoredState) {
        const message = 'CLOUD BACKUP FOUND / choose restore or keep this device.';
        setPendingCloudRestore({
          state: restoredState,
          uploadedAt: result.uploadedAt,
          localSummary: summarizeGameStateForPrompt(latestGameRef.current),
          cloudSummary: summarizeGameStateForPrompt(restoredState),
        });
        setSystemNotice(message);
        keepReconciled = true;
        return message;
      }

      if (action === 'backup') {
        const localState = latestGameRef.current;
        const backupResult = await syncLocalStateBackup(localState);

        if (backupResult.error) {
          const message = `CLOUD SYNC WARNING / ${backupResult.error}`;
          setSystemNotice(message);
          return message;
        }

        lastCloudBackupFingerprint.current = getCloudStateFingerprint(localState);
        const message = 'LOCAL STATE SYNCED TO CLOUD';
        setSystemNotice(message);
        keepReconciled = true;
        return message;
      }

      if (result.error) {
        console.warn('[sync] cloud restore skipped:', result.error);
        return null;
      }

      keepReconciled = true;
      return null;
    } finally {
      if (!keepReconciled) {
        reconciledSessionIds.current.delete(activeSession.user.id);
      }
      cloudReconcileInFlight.current = false;
    }
  }

  function clearCloudSyncSessionState() {
    reconciledSessionIds.current.clear();
    lastCloudBackupFingerprint.current = null;
    setPendingCloudRestore(null);
    if (cloudBackupTimer.current) {
      clearTimeout(cloudBackupTimer.current);
      cloudBackupTimer.current = null;
    }
  }

  async function handleRestoreCloudBackup() {
    if (!pendingCloudRestore) return;

    const restoredState = pendingCloudRestore.state;
    latestGameRef.current = restoredState;
    setGame(restoredState);
    await saveState(restoredState);
    lastCloudBackupFingerprint.current = getCloudStateFingerprint(restoredState);

    const uploadedAt = pendingCloudRestore.uploadedAt ? new Date(pendingCloudRestore.uploadedAt).toLocaleString() : 'latest backup';
    setPendingCloudRestore(null);
    setSystemNotice(`CLOUD STATE RESTORED / ${uploadedAt}`);
  }

  function handleKeepLocalBackup() {
    lastCloudBackupFingerprint.current = getCloudStateFingerprint(latestGameRef.current);
    setPendingCloudRestore(null);
    setSystemNotice('THIS DEVICE KEPT / cloud backup unchanged until next progress.');
  }

  async function handleBackupLocalOverCloud() {
    const localState = latestGameRef.current;
    const backupResult = await syncLocalStateBackup(localState);

    if (backupResult.error) {
      setSystemNotice(`CLOUD SYNC WARNING / ${backupResult.error}`);
      return;
    }

    lastCloudBackupFingerprint.current = getCloudStateFingerprint(localState);
    setPendingCloudRestore(null);
    setSystemNotice('THIS DEVICE BACKED UP TO CLOUD');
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

  function triggerBossGateFlavor(projectedState: GameState, request: BossGateFlavorCandidate) {
    const payload = buildBossGatePayload(projectedState, request);

    void syncBossGateFlavor({ ...request, payload }).then((flavor) => {
      if (flavor) {
        setGame((state) => applyBossGateFlavor(state, flavor));
      }
    });
  }

  function setRegeneratedQuests(
    createNext: (state: GameState) => GameState,
  ) {
    let projectedState: GameState | null = null;
    let bossRequests: BossGateFlavorCandidate[] = [];

    setGame((state) => {
      const next = createNext(state);
      projectedState = next;
      bossRequests = getBossGateFlavorCandidates(state, next);
      return next;
    });

    setTimeout(() => {
      const nextState = projectedState;
      if (!nextState) return;
      bossRequests.forEach((request) => triggerBossGateFlavor(nextState, request));
    }, 0);
  }

  async function handleRegenerateQuests() {
    if (!game.profile) return;
    setIsGenerating(true);
    setSystemNotice(null);
    try {
      if (isSupabaseConfigured && session) {
        const result = await syncRegenerateQuests(buildDailyQuestPlanningPayload(game));
        if (result && result.quests && result.quests.length > 0) {
          setRegeneratedQuests((state) => {
            const next = regenerateQuests(state);
            const dueAt = calculateCycleDeadline();
            const generatedQuests = result.quests.map((quest, index): Quest =>
              createQuestFromGeneratedInput(quest, next.questCycle, index, dueAt),
            );
            const bossQuest = next.quests.find((quest) => quest.difficulty === 'boss');
            const quests = bossQuest && !generatedQuests.some((quest) => quest.difficulty === 'boss')
              ? [...generatedQuests, bossQuest]
              : generatedQuests;
            return {
              ...next,
              quests,
              lastQuestGenAt: Date.now(),
            };
          });
          setSystemNotice(`New AI quests ready / ${result.ai_model ?? 'model'}.`);
          return;
        }
      }
      setRegeneratedQuests((state) => regenerateQuests(state));
      setSystemNotice('New local quests ready.');
    } catch (error) {
      setRegeneratedQuests((state) => regenerateQuests(state));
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
              onCompleteQuest={(questId, proof) => {
                setGame((state) => completeQuest(state, questId, proof));
              }}
              onRecordProofReview={(questId, proof) => {
                setGame((state) => recordProofReview(state, questId, proof));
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
              onApplyEvolutionFlavor={(flavor) => {
                setGame((state) => applySystemEvolutionFlavor(state, flavor));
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
          {pendingCloudRestore ? (
            <CloudRestorePrompt
              uploadedAt={pendingCloudRestore.uploadedAt ?? 'latest backup'}
              localSummary={pendingCloudRestore.localSummary}
              cloudSummary={pendingCloudRestore.cloudSummary}
              onRestore={handleRestoreCloudBackup}
              onKeepLocal={handleKeepLocalBackup}
              onBackupLocal={handleBackupLocalOverCloud}
              onClose={handleKeepLocalBackup}
            />
          ) : null}
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

function summarizeGameStateForPrompt(state: GameState) {
  const completed = state.quests.filter((quest) => quest.status === 'complete').length;
  const pending = state.quests.filter((quest) => quest.status === 'pending').length;
  const focus = state.profile?.focus ?? 'No gate declared';

  return [
    `Gate: ${focus}`,
    `Lv. ${state.level} / ${state.rank}-Rank / ${state.xp} XP`,
    `Quests: ${completed} complete, ${pending} open`,
    `Skills: ${state.skills.filter((skill) => skill.unlocked).length} unlocked`,
  ];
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
        <SystemHeader eyebrow="GATE SIGNAL FOUND" title="Awakening Contract" subtitle="Start with one proof. The System will reveal the rest after it has a real signal." />

        <Panel>
          <Text style={styles.panelTitle}>CANDIDATE / UNREGISTERED</Text>
          <Text style={styles.bodyText}>
            No full setup. No daily load yet. Declare one gate, submit one proof, then the app starts learning what to unlock.
          </Text>

          <View style={styles.directiveBlock}>
            <Text style={styles.directiveLine}>&gt; THE SYSTEM IS OBSERVING</Text>
            <Text style={styles.directiveLine}>&gt; FIRST GATE / LOCKED</Text>
            <Text style={styles.directiveLine}>&gt; UI / AWAKENS WITH PROOF</Text>
          </View>

          <Field
            label="Optional notes"
            value={scanMaterial}
            onChangeText={setScanMaterial}
            placeholder="Optional: I want to build my app / fix my sleep / study daily"
            multiline
          />

          {notice ? <Text style={styles.authMessage}>{notice}</Text> : null}
          <SystemButton
            label={isGenerating ? 'Opening gate...' : 'Begin awakening'}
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
                Optional. This names the candidate early, but the first trial still stays tiny.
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

function toQuestCompletionProof(review?: ProofFormResult): QuestCompletionProof | undefined {
  if (!review) return undefined;

  return {
    decision: review.decision,
    note: review.note,
    timerSeconds: review.timer_seconds,
    quality: review.quality,
    suggestedNextProof: review.suggested_next_proof,
    reviewSource: review.review_source,
    hasLocalPhoto: review.has_local_photo,
  };
}

function MainApp({
  game,
  notice,
  email,
  isGenerating,
  onSetTab,
  onCompleteQuest,
  onRecordProofReview,
  onAllocateLevelUp,
  onUseSkill,
  onDailyReset,
  onApplyDirective,
  onApplyEvolutionFlavor,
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
  onCompleteQuest: (questId: string, proof?: QuestCompletionProof) => void;
  onRecordProofReview: (questId: string, proof: QuestCompletionProof) => void;
  onAllocateLevelUp: (allocation: AllocationInput) => void;
  onUseSkill: (skillKey: SkillKey, questId?: string) => void;
  onDailyReset: () => void;
  onApplyDirective: (directive: SystemDirective) => void;
  onApplyEvolutionFlavor: (flavor: SystemEvolutionFlavor) => void;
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
  const [pendingSkillActivation, setPendingSkillActivation] = useState<{ skillKey: SkillKey; questId?: string } | null>(null);
  const [booting, setBooting] = useState(!game.bootShown);
  const [floatingText, setFloatingText] = useState<string | null>(null);
  const [chatKeyboardOpen, setChatKeyboardOpen] = useState(false);
  const unlockedTitleKeysRef = useRef(game.titles.filter((title) => title.unlocked).map((title) => title.key));
  const visibleTabs = getUnlockedTabs(game);
  const nextPendingDueAt = game.quests
    .filter((quest) => quest.status === 'pending')
    .reduce<number | null>((min, quest) => (min === null ? quest.dueAt : Math.min(min, quest.dueAt)), null);
  const skillContext = buildSystemContext(game);
  const confirmingSkill = pendingSkillActivation
    ? game.skills.find((skill) => skill.key === pendingSkillActivation.skillKey) ?? null
    : null;
  const confirmingQuest = pendingSkillActivation?.questId
    ? game.quests.find((quest) => quest.id === pendingSkillActivation.questId)
    : undefined;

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
    if (!visibleTabs.includes(game.activeTab)) {
      onSetTab(visibleTabs[0] ?? 'Quests');
    }
  }, [game.activeTab, onSetTab, visibleTabs.join('|')]);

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
    const payload = buildRewardFlavorPayload(projectedState, request);

    void syncSystemRewardFlavor({ ...request, payload }).then((flavor) => {
      if (flavor) {
        onApplyRewardFlavor(flavor);
      }
    });
  }

  function triggerSystemEvolutionFlavor(projectedState: GameState, request: ReturnType<typeof getSystemEvolutionCandidates>[number]) {
    const payload = buildSystemEvolutionPayload(projectedState, request);

    void syncSystemEvolutionFlavor({ ...request, payload }).then((flavor) => {
      if (flavor) {
        onApplyEvolutionFlavor(flavor);
      }
    });
  }

  function getSkillRuntime(skill: GameState['skills'][number]): SkillRuntime {
    const effect = skillContext.skillEffects.find((item) => item.key === skill.key);
    const effectiveCost = effect?.cost ?? skill.mpCost;
    const effectiveCooldown = effect?.cooldownHours ?? skill.cooldownHours;
    const onCooldown = skill.cooldownUntil !== null && skill.cooldownUntil > Date.now();
    const cooldownRemaining = onCooldown && skill.cooldownUntil
      ? Math.max(0, Math.ceil((skill.cooldownUntil - Date.now()) / 60000))
      : 0;
    const recoveredMp = getRecoveredMp(game, Date.now());
    const blockedReason = !skill.unlocked
      ? `LOCKED / ${skill.unlockRequirement}`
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

  function confirmPendingSkillActivation() {
    if (!pendingSkillActivation) return;

    try {
      onUseSkill(pendingSkillActivation.skillKey, pendingSkillActivation.questId);
      setFloatingText('SKILL ACTIVE');
    } catch (error) {
      setFloatingText(error instanceof Error ? error.message : 'SKILL DENIED');
    } finally {
      setPendingSkillActivation(null);
      setTimeout(() => setFloatingText(null), 1400);
    }
  }

  function completeFromModal(quest: Quest, review?: ProofFormResult) {
    const proof = toQuestCompletionProof(review);
    const projectedState = completeQuest(game, quest.id, proof);
    const allComplete = projectedState.quests.length > 0 && projectedState.quests.every((item) => item.status === 'complete');
    const shareKind: ShareCardKind | null = allComplete ? 'daily_clear' : projectedState.proofStreak > 0 && projectedState.proofStreak % 3 === 0 ? 'proof_streak' : null;
    const rewardFlavorRequests = getNewSystemRewardFlavorRequests(game, projectedState);
    const evolutionFlavorRequests = getSystemEvolutionCandidates(game, projectedState);
    successHaptic();
    onCompleteQuest(quest.id, proof);
    rewardFlavorRequests.forEach((request) => triggerSystemRewardFlavor(projectedState, request));
    evolutionFlavorRequests.forEach((request) => triggerSystemEvolutionFlavor(projectedState, request));
    triggerSystemDirective(allComplete ? 'daily_clear' : 'quest_completed', {
      questId: quest.id,
      summary: allComplete
        ? `${quest.title} completed and the daily quest cycle is clear.`
        : `${quest.title} completed and accepted.`,
      xpDelta: quest.xpReward,
    }, shareKind ? buildShareCardData(projectedState, shareKind) : null);
    setOpenQuest(null);
    setFloatingText(`+${quest.xpReward} EXP`);

    if (calculateLevel(projectedState.xp) > game.level) {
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
          <SystemChat
            game={game}
            onKeyboardChange={setChatKeyboardOpen}
            onOpenQuest={setOpenQuest}
            onRequestSkillUse={(skillKey, questId) => setPendingSkillActivation({ skillKey, questId })}
          />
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
          {visibleTabs.map((tab) => {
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
          onProofReviewed={(decision, review) => {
            const proof = toQuestCompletionProof(review);
            if (proof) {
              onRecordProofReview(openQuest.id, proof);
            }
            triggerSystemDirective('proof_reviewed', {
              questId: openQuest.id,
              proofDecision: decision,
              summary: `${openQuest.title} proof returned ${decision}.`,
            });
          }}
          onVerify={(review) => completeFromModal(openQuest, review)}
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
      {confirmingSkill ? (
        <SkillConfirmModal
          skill={confirmingSkill}
          runtime={getSkillRuntime(confirmingSkill)}
          targetQuest={confirmingQuest}
          onClose={() => setPendingSkillActivation(null)}
          onConfirm={confirmPendingSkillActivation}
        />
      ) : null}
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
  if (eventType === 'daily_clear') return buildShareCardData(game, 'daily_clear');
  if (eventType === 'quest_completed' && game.proofStreak > 0 && game.proofStreak % 3 === 0) {
    return buildShareCardData(game, 'proof_streak');
  }
  return null;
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
