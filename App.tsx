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
  AppState,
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
import {
  clearRemoteStateCache,
  clearSavedState,
  defaultReminderPreference,
  loadReminderPreference,
  loadRemoteStateCache,
  loadSavedState,
  saveRemoteStateCache,
  saveState,
  type ReminderPreference,
} from './src/storage';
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
import { SystemThemeProvider } from './src/components/app-shell/SystemThemeProvider';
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
import type { ProofCompletionOutcome } from './src/proofReview';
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
import { buildDailyQuestPlanningPayload, takeGeneratedMainGate } from './src/questPlanning';
import {
  requestStartupAccess,
  startupAccessCopy,
  type StartupAccessKey,
  type StartupAccessStatus,
} from './src/startupPermissions';
import {
  canImplicitlyBackupCloudState,
  type CloudBackupSafety,
  getCloudStateFingerprint,
  getCloudStateSyncAction,
} from './src/cloudState';
import { getUnlockedTabs } from './src/awakeningProgression';
import {
  getLatestGateOpenAt,
  getNextGateOpenAt,
  shouldAutoGenerateQuestCycle,
} from './src/gateRollover';
import { buildSystemEvolutionPayload } from './src/systemEvolution';
import {
  AllocationInput,
  BossGateFlavorCandidate,
  GameState,
  Profile,
  Quest,
  QuestCompletionProof,
  SkillKey,
  ProofDecision,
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
  equipTitle,
  getNewlyUnlockedTitles,
  getRecoveredMp,
  getSystemEvolutionCandidates,
  normalizeProfile,
  normalizeSystemProtocol,
  normalizeSavedState,
  recordProofReview,
  regenerateQuests,
  runDailyReset,
  updateActiveTab,
  applySystemRewardFlavor,
  applyBossGateFlavor,
  getBossGateFlavorCandidates,
  useSkill,
} from './src/system';
import { SkillConfirmModal, type SkillRuntime } from './src/screens/skills/SkillModals';
import { getSystemTheme } from './src/systemTheme';

type PendingCloudRestore = {
  mode: 'restore' | 'conflict';
  state: GameState;
  uploadedAt: string | null;
  localSummary: string[];
  cloudSummary: string[];
};

type HydratedStateSource = 'anonymous' | 'remote_cache' | 'empty';

const routeTitles: Record<TabKey, string> = {
  Status: 'STATUS',
  Quests: 'QUESTS',
  Skills: 'SKILLS',
  Chat: 'CHAT',
  Log: 'LOG',
  Settings: 'SETTINGS',
};

const ALL_APP_TABS: TabKey[] = ['Status', 'Quests', 'Skills', 'Chat', 'Log', 'Settings'];

export default function App() {
  const [game, setGame] = useState<GameState>(() => createEmptyState());
  const [isHydrated, setIsHydrated] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [authChecked, setAuthChecked] = useState(!isSupabaseConfigured);
  const [systemNotice, setSystemNotice] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [gateSchedule, setGateSchedule] = useState<ReminderPreference>(defaultReminderPreference);
  const [gateCheckTick, setGateCheckTick] = useState(0);
  const [pendingCloudRestore, setPendingCloudRestore] = useState<PendingCloudRestore | null>(null);
  const reconciledSessionIds = useRef<Set<string>>(new Set());
  const cloudReconcileInFlight = useRef(false);
  const cloudBackupTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCloudBackupFingerprint = useRef<string | null>(null);
  const cloudBackupSafety = useRef<CloudBackupSafety>('allow');
  const gateAutoGenerationInFlight = useRef(false);
  const latestGameRef = useRef(game);
  const hydratedStateSource = useRef<HydratedStateSource>('empty');
  const initialHydrationStarted = useRef(false);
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

    function refreshGateSchedule() {
      void loadReminderPreference().then((preference) => {
        if (isMounted) {
          setGateSchedule(preference);
        }
      });
    }

    refreshGateSchedule();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refreshGateSchedule();
        setGateCheckTick((tick) => tick + 1);
      }
    });

    return () => {
      isMounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!authChecked || initialHydrationStarted.current) {
      return undefined;
    }

    initialHydrationStarted.current = true;
    let isMounted = true;

    const loadInitialState = session?.user.id
      ? loadRemoteStateCache(session.user.id)
      : loadSavedState();

    loadInitialState.then((savedState) => {
      if (!isMounted) {
        return;
      }

      if (savedState) {
        setGame(normalizeSavedState(savedState));
        hydratedStateSource.current = session?.user.id ? 'remote_cache' : 'anonymous';
      } else {
        hydratedStateSource.current = 'empty';
      }

      setIsHydrated(true);
    });

    return () => {
      isMounted = false;
    };
  }, [authChecked, session?.user.id]);

  useEffect(() => {
    latestGameRef.current = game;
  }, [game]);

  useEffect(() => {
    if (isHydrated) {
      if (session?.user.id) {
        void saveRemoteStateCache(session.user.id, game);
      } else {
        void saveState(game);
      }
    }
  }, [game, isHydrated, session?.user.id]);

  useEffect(() => {
    if (!isHydrated) {
      return undefined;
    }

    const now = Date.now();
    const nextGateOpenAt = getNextGateOpenAt(now, gateSchedule);
    const timeout = setTimeout(() => {
      setGateCheckTick((tick) => tick + 1);
    }, Math.max(0, nextGateOpenAt - now + 500));

    return () => clearTimeout(timeout);
  }, [gateCheckTick, gateSchedule.hour, gateSchedule.minute, isHydrated]);

  useEffect(() => {
    if (
      !isHydrated ||
      isGenerating ||
      pendingCloudRestore ||
      gateAutoGenerationInFlight.current ||
      !shouldAutoGenerateQuestCycle(game, gateSchedule)
    ) {
      return;
    }

    gateAutoGenerationInFlight.current = true;
    void handleRegenerateQuests('auto').finally(() => {
      gateAutoGenerationInFlight.current = false;
    });
  }, [
    game,
    gateCheckTick,
    gateSchedule.hour,
    gateSchedule.minute,
    isGenerating,
    isHydrated,
    pendingCloudRestore,
  ]);

  useEffect(() => {
    if (!isHydrated || !session) {
      return;
    }

    void reconcileCloudStateForSession(session);
  }, [isHydrated, session?.user.id]);

  useEffect(() => {
    if (
      !isHydrated ||
      !session ||
      !canImplicitlyBackupCloudState(game, cloudBackupSafety.current) ||
      cloudReconcileInFlight.current ||
      pendingCloudRestore
    ) {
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
          setSystemNotice(`CLOUD SAVE WARNING / ${result.error}`);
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
    if (session?.user.id) {
      await clearRemoteStateCache(session.user.id);
    } else {
      await clearSavedState();
    }
    hydratedStateSource.current = 'empty';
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

      const nextState = createAwakeningState(profile);
      latestGameRef.current = nextState;
      setGame(nextState);
      void persistSignedInState(nextState);
    } catch (error) {
      const nextState = createAwakeningState(profile);
      latestGameRef.current = nextState;
      setGame(nextState);
      void persistSignedInState(nextState);
      setSystemNotice(error instanceof Error ? `LOCAL AWAKENING READY / ${error.message}` : null);
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleSignOut() {
    if (
      isSupabaseConfigured &&
      session &&
      !pendingCloudRestore &&
      canImplicitlyBackupCloudState(game, cloudBackupSafety.current)
    ) {
      const backupResult = await syncLocalStateBackup(game);
      if (backupResult.error) {
        setSystemNotice(`SIGN OUT BLOCKED / backup failed: ${backupResult.error}`);
        return;
      }
    }

    if (isSupabaseConfigured) {
      await signOut();
    }

    if (session?.user.id) {
      await clearRemoteStateCache(session.user.id);
    }
    clearCloudSyncSessionState();
    hydratedStateSource.current = 'empty';
    setSession(null);
    setGame(createEmptyState());
  }

  async function handleUpdateProfile(profile: Profile) {
    const normalizedProfile = normalizeProfile(profile);
    commitGameState((state) => state.profile ? {
      ...state,
      profile: normalizedProfile,
      systemProtocol: normalizeSystemProtocol(state.systemProtocol, normalizedProfile, state.stats),
      logs: [createLog('USER', session ? 'Profile saved to the active cloud state.' : 'Profile saved on this device.'), ...state.logs],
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
      cloudBackupSafety.current = 'allow';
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
      const localState = latestGameRef.current;
      const localIsAnonymousProgress = hydratedStateSource.current === 'anonymous' && canImplicitlyBackupCloudState(localState);
      const action = getCloudStateSyncAction(localState, restoredState);

      if (restoredState && !localIsAnonymousProgress) {
        latestGameRef.current = restoredState;
        setGame(restoredState);
        await saveRemoteStateCache(activeSession.user.id, restoredState);
        hydratedStateSource.current = 'remote_cache';
        lastCloudBackupFingerprint.current = getCloudStateFingerprint(restoredState);
        const message = action === 'none' ? null : 'CLOUD PROGRESS LOADED';
        if (message) setSystemNotice(message);
        keepReconciled = true;
        return message;
      }

      if (action === 'restore' && restoredState) {
        latestGameRef.current = restoredState;
        setGame(restoredState);
        await saveRemoteStateCache(activeSession.user.id, restoredState);
        hydratedStateSource.current = 'remote_cache';
        lastCloudBackupFingerprint.current = getCloudStateFingerprint(restoredState);
        await clearSavedState();
        const message = 'CLOUD PROGRESS LOADED';
        setSystemNotice(message);
        keepReconciled = true;
        return message;
      }

      if (action === 'prompt' && restoredState) {
        const message = 'CLOUD CONFLICT FOUND / choose which progress to keep.';
        setPendingCloudRestore({
          mode: 'conflict',
          state: restoredState,
          uploadedAt: result.uploadedAt,
          localSummary: summarizeGameStateForPrompt(localState),
          cloudSummary: summarizeGameStateForPrompt(restoredState),
        });
        setSystemNotice(message);
        keepReconciled = true;
        return message;
      }

      if (action === 'adopt_local') {
        const backupResult = await syncLocalStateBackup(localState);

        if (backupResult.error) {
          const message = `CLOUD SYNC WARNING / ${backupResult.error}`;
          setSystemNotice(message);
          return message;
        }

        lastCloudBackupFingerprint.current = getCloudStateFingerprint(localState);
        await saveRemoteStateCache(activeSession.user.id, localState);
        await clearSavedState();
        hydratedStateSource.current = 'remote_cache';
        const message = 'THIS DEVICE PROGRESS ADOPTED BY CLOUD';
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
    cloudBackupSafety.current = 'allow';
    setPendingCloudRestore(null);
    if (cloudBackupTimer.current) {
      clearTimeout(cloudBackupTimer.current);
      cloudBackupTimer.current = null;
    }
  }

  function commitGameState(createNext: (state: GameState) => GameState) {
    const next = createNext(latestGameRef.current);
    latestGameRef.current = next;
    setGame(next);
    void persistSignedInState(next);
    return next;
  }

  async function persistSignedInState(state: GameState) {
    if (!session || pendingCloudRestore || cloudReconcileInFlight.current || !canImplicitlyBackupCloudState(state, cloudBackupSafety.current)) {
      return;
    }

    const fingerprint = getCloudStateFingerprint(state);
    const result = await syncLocalStateBackup(state);
    if (result.error) {
      console.warn('[sync] cloud state persist failed:', result.error);
      setSystemNotice(`CLOUD SAVE WARNING / ${result.error}`);
      return;
    }

    lastCloudBackupFingerprint.current = fingerprint;
  }

  async function handleRestoreCloudBackup() {
    if (!pendingCloudRestore) return;

    const restoredState = pendingCloudRestore.state;
    latestGameRef.current = restoredState;
    setGame(restoredState);
    if (session?.user.id) {
      await saveRemoteStateCache(session.user.id, restoredState);
    }
    await clearSavedState();
    lastCloudBackupFingerprint.current = getCloudStateFingerprint(restoredState);
    cloudBackupSafety.current = 'allow';
    hydratedStateSource.current = 'remote_cache';

    const uploadedAt = pendingCloudRestore.uploadedAt ? new Date(pendingCloudRestore.uploadedAt).toLocaleString() : 'latest backup';
    setPendingCloudRestore(null);
    setSystemNotice(`CLOUD PROGRESS CONTINUED / ${uploadedAt}`);
  }

  async function handleBackupLocalOverCloud() {
    const localState = latestGameRef.current;
    const backupResult = await syncLocalStateBackup(localState);

    if (backupResult.error) {
      setSystemNotice(`CLOUD SYNC WARNING / ${backupResult.error}`);
      return;
    }

    lastCloudBackupFingerprint.current = getCloudStateFingerprint(localState);
    if (session?.user.id) {
      await saveRemoteStateCache(session.user.id, localState);
    }
    await clearSavedState();
    cloudBackupSafety.current = 'allow';
    hydratedStateSource.current = 'remote_cache';
    setPendingCloudRestore(null);
    setSystemNotice('THIS DEVICE PROGRESS ADOPTED BY CLOUD');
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
        commitGameState((state) => applyBossGateFlavor(state, flavor));
      }
    });
  }

  function setRegeneratedQuests(
    createNext: (state: GameState) => GameState,
  ) {
    const previousState = latestGameRef.current;
    const projectedState = createNext(previousState);
    const bossRequests = getBossGateFlavorCandidates(previousState, projectedState);

    latestGameRef.current = projectedState;
    setGame(projectedState);
    void persistSignedInState(projectedState);

    setTimeout(() => {
      const nextState = projectedState;
      if (!nextState) return;
      bossRequests.forEach((request) => triggerBossGateFlavor(nextState, request));
    }, 0);
  }

  async function handleRegenerateQuests(source: 'manual' | 'auto' = 'manual') {
    const planningState = latestGameRef.current;
    if (!planningState.profile) return;
    const cycleStartedAt = source === 'auto' ? getLatestGateOpenAt(Date.now(), gateSchedule) : Date.now();
    setIsGenerating(true);
    setSystemNotice(null);
    try {
      if (isSupabaseConfigured && session) {
        const result = await syncRegenerateQuests(buildDailyQuestPlanningPayload(planningState));
        if (result && result.quests && result.quests.length > 0) {
          setRegeneratedQuests((state) => {
            const next = regenerateQuests(state, cycleStartedAt);
            const dueAt = calculateCycleDeadline(cycleStartedAt, next.profile?.dailyMinutes);
            const generatedQuests = takeGeneratedMainGate(result.quests).map((quest, index): Quest =>
              createQuestFromGeneratedInput(quest, next.questCycle, index, dueAt),
            );
            const bossQuest = next.quests.find((quest) => quest.difficulty === 'boss');
            const quests = bossQuest && !generatedQuests.some((quest) => quest.difficulty === 'boss')
              ? [...generatedQuests, bossQuest]
              : generatedQuests;
            return {
              ...next,
              quests,
              lastQuestGenAt: cycleStartedAt,
            };
          });
          setSystemNotice(source === 'auto'
            ? `Gate opened. New Main Gate ready / ${result.ai_model ?? 'model'}.`
            : `New Main Gate ready / ${result.ai_model ?? 'model'}.`);
          return;
        }
      }
      setRegeneratedQuests((state) => regenerateQuests(state, cycleStartedAt));
      setSystemNotice(source === 'auto' ? 'Gate opened. New local Main Gate ready.' : 'New local Main Gate ready.');
    } catch (error) {
      setRegeneratedQuests((state) => regenerateQuests(state, cycleStartedAt));
      setSystemNotice(error instanceof Error ? `REMOTE REFRESH FAILED / ${error.message}` : 'REMOTE REFRESH FAILED / local fallback.');
    } finally {
      setIsGenerating(false);
    }
  }

  const systemTheme = getSystemTheme(game.profile?.systemPersona);

  return (
    <SystemThemeProvider theme={systemTheme}>
      <LinearGradient colors={systemTheme.appGradient} style={styles.appShell}>
        <SystemBackground intensity="ambient" />
        <StatusBar style="light" />
        <SafeAreaView style={styles.safeArea}>
          <View style={[styles.phone, { backgroundColor: systemTheme.surfaceStrong }]}>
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
                  commitGameState((state) => completeQuest(state, questId, proof));
                }}
                onRecordProofReview={(questId, proof) => {
                  commitGameState((state) => recordProofReview(state, questId, proof));
                }}
                onAllocateLevelUp={(allocation) => {
                  commitGameState((state) => allocateLevelUp(state, allocation));
                }}
                onUseSkill={(skillKey, questId) => {
                  commitGameState((state) => useSkill(state, skillKey, questId));
                }}
                onEquipTitle={(titleKey) => {
                  commitGameState((state) => equipTitle(state, titleKey));
                }}
                onDailyReset={() => {
                  commitGameState((state) => runDailyReset(state));
                }}
                onApplyDirective={(directive) => {
                  commitGameState((state) => applySystemDirective(state, directive));
                }}
                onApplyEvolutionFlavor={(flavor) => {
                  commitGameState((state) => applySystemEvolutionFlavor(state, flavor));
                }}
                onApplyRewardFlavor={(flavor) => {
                  commitGameState((state) => applySystemRewardFlavor(state, flavor));
                }}
                onRegenerateQuests={handleRegenerateQuests}
                onReset={resetPrototype}
                onSignOut={handleSignOut}
                onUpdateProfile={handleUpdateProfile}
                onCloudBackup={handleCloudBackup}
                onCloudSignIn={handleCloudSignIn}
                onCloudSignUp={handleCloudSignUp}
                onRequestPasswordReset={handleRequestPasswordReset}
                onMarkBootShown={() => commitGameState((state) => ({ ...state, bootShown: true }))}
                onGateScheduleChange={setGateSchedule}
              />
            )}
            {pendingCloudRestore ? (
              <CloudRestorePrompt
                mode={pendingCloudRestore.mode}
                uploadedAt={pendingCloudRestore.uploadedAt ?? 'latest backup'}
                localSummary={pendingCloudRestore.localSummary}
                cloudSummary={pendingCloudRestore.cloudSummary}
                onRestore={handleRestoreCloudBackup}
                onBackupLocal={handleBackupLocalOverCloud}
                onClose={() => undefined}
                required
              />
            ) : null}
          </View>
        </SafeAreaView>
      </LinearGradient>
    </SystemThemeProvider>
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
  const [scanMaterial, setScanMaterial] = useState('');
  const [accessStatus, setAccessStatus] = useState<Record<StartupAccessKey, StartupAccessStatus>>({
    camera: 'idle',
    photos: 'idle',
    notifications: 'idle',
  });
  const [accessMessage, setAccessMessage] = useState<string | null>(null);

  function beginStarterScan() {
    onComplete(createStarterProfile(scanMaterial));
  }

  async function handleRequestAccess(key: StartupAccessKey) {
    setAccessStatus((current) => ({ ...current, [key]: 'requesting' }));
    setAccessMessage(null);
    const result = await requestStartupAccess(key);
    setAccessStatus((current) => ({ ...current, [key]: result.status }));
    setAccessMessage(result.message);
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

          <View style={styles.startupAccessPanel}>
            <Text style={styles.startupAccessTitle}>OPTIONAL PHONE ACCESS</Text>
            <Text style={styles.startupAccessCopy}>
              Skip this for now if you want. Camera, photos, and reminders can be enabled later in Settings.
            </Text>
            <View style={styles.startupAccessGrid}>
              {(['camera', 'photos', 'notifications'] as StartupAccessKey[]).map((key) => {
                const copy = startupAccessCopy[key];
                const status = accessStatus[key];
                const granted = status === 'granted';
                const busy = status === 'requesting';

                return (
                  <Pressable
                    key={key}
                    disabled={busy || granted}
                    accessibilityRole="button"
                    accessibilityLabel={`${copy.label} access ${granted ? 'ready' : status === 'denied' ? 'denied' : 'optional'}`}
                    accessibilityState={{ disabled: busy || granted }}
                    onPress={() => void handleRequestAccess(key)}
                    style={({ pressed }) => [
                      styles.startupAccessTile,
                      granted && styles.startupAccessTileGranted,
                      (busy || granted) && styles.disabledButton,
                      pressed && styles.buttonPressed,
                    ]}
                  >
                    <View style={styles.startupAccessTileHeader}>
                      <SystemIcon name={copy.icon} size={16} color={granted ? '#5BFFA0' : '#7DEBFF'} />
                      <Text style={styles.startupAccessLabel}>{copy.label}</Text>
                    </View>
                    <Text style={styles.startupAccessDetail} numberOfLines={2}>{copy.detail}</Text>
                    <Text style={styles.startupAccessState}>
                      {busy ? 'ASKING...' : granted ? 'READY' : status === 'denied' ? 'DENIED' : 'ALLOW'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {accessMessage ? <Text style={styles.authMessage}>{accessMessage}</Text> : null}
          </View>
        </Panel>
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
    proofSubmissionId: review.proof_submission_id,
    attemptNumber: review.attempt_number,
    photoPath: review.photo?.storage_path,
    hasLocalPhoto: review.has_local_photo,
    evidenceItems: review.evidence_items,
    evidenceCount: review.evidence_count,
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
  onEquipTitle,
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
  onGateScheduleChange,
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
  onEquipTitle: (titleKey: string) => void;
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
  onGateScheduleChange: (preference: ReminderPreference) => void;
}) {
  const systemTheme = getSystemTheme(game.profile?.systemPersona);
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
  const lockedTabs = ALL_APP_TABS.filter((tab) => !visibleTabs.includes(tab));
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
      : skill.type !== 'active'
      ? 'PASSIVE / ALWAYS ON'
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

  function completeFromModal(quest: Quest, review?: ProofFormResult): ProofCompletionOutcome {
    try {
      const proof = toQuestCompletionProof(review);
      const projectedState = completeQuest(game, quest.id, proof);
      const xpDelta = Math.max(0, projectedState.xp - game.xp);
      const allComplete = projectedState.quests.length > 0 && projectedState.quests.every((item) => item.status === 'complete');
      const bossClear = quest.difficulty === 'boss';
      const shareKind: ShareCardKind | null = bossClear
        ? 'boss_clear'
        : allComplete
        ? 'daily_clear'
        : projectedState.proofStreak > 0 && projectedState.proofStreak % 3 === 0
        ? 'proof_streak'
        : null;
      const directiveEvent = !bossClear && allComplete ? 'daily_clear' : 'quest_completed';
      const rewardFlavorRequests = getNewSystemRewardFlavorRequests(game, projectedState);
      const evolutionFlavorRequests = getSystemEvolutionCandidates(game, projectedState);
      successHaptic();
      onCompleteQuest(quest.id, proof);
      rewardFlavorRequests.forEach((request) => triggerSystemRewardFlavor(projectedState, request));
      evolutionFlavorRequests.forEach((request) => triggerSystemEvolutionFlavor(projectedState, request));
      triggerSystemDirective(directiveEvent, {
        questId: quest.id,
        summary: bossClear
          ? `${quest.title} boss gate cleared and accepted.`
          : allComplete
          ? `${quest.title} completed and the daily quest cycle is clear.`
          : `${quest.title} completed and accepted.`,
        xpDelta,
      }, shareKind ? buildShareCardData(projectedState, shareKind) : null);
      setFloatingText(`+${xpDelta} EXP`);

      if (calculateLevel(projectedState.xp) > game.level) {
        setTimeout(() => {
          impactHaptic();
          setLevelUp(true);
          if (!bossClear) {
            triggerSystemDirective('level_up', {
              questId: quest.id,
              summary: `${quest.title} pushed the user past the next level threshold.`,
            }, buildShareCardData(projectedState, 'level_up'));
          }
        }, 520);
      }

      setTimeout(() => setFloatingText(null), 1400);
      return { applied: true, rewardLabel: `+${xpDelta} EXP` };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'QUEST COMPLETION DENIED';
      setFloatingText(message);
      setTimeout(() => setFloatingText(null), 1800);
      return { applied: false, error: message };
    }
  }

  return (
    <View style={styles.mainApp}>
      <View style={[styles.topBar, { borderBottomColor: systemTheme.accentSoft }]}>
        <View style={styles.topTitleRow}>
          <View style={[styles.topDiamond, { borderColor: systemTheme.text, backgroundColor: systemTheme.accentSoft, shadowColor: systemTheme.shadow }]}>
            <SystemIcon name={systemTheme.headerIcon} size={15} color={systemTheme.text} />
          </View>
          <Text
            style={[styles.systemMark, { color: systemTheme.text, textShadowColor: systemTheme.accentGlow }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.78}
          >
            THE SYSTEM
          </Text>
          <Text style={[styles.systemSubcopy, { color: systemTheme.textMuted }]} numberOfLines={1}>
            / {routeTitles[game.activeTab]} / {systemTheme.surfaceNoun.toUpperCase()}
          </Text>
        </View>
        <View style={styles.rankPill}>
          <SystemIcon name="rhombus-outline" size={12} color={systemTheme.accent} />
          <Text style={[styles.rankPillText, { color: systemTheme.accent }]}>{game.rank}-RANK</Text>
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
            onOpenQuest={setOpenQuest}
            onOpenQuestBoard={() => onSetTab('Quests')}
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
            onEquipTitle={onEquipTitle}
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
            onGateScheduleChange={onGateScheduleChange}
          />
        ) : null}
      </View>

      {!chatKeyboardOpen ? (
        <View style={styles.bottomNavArea}>
          {lockedTabs.length > 0 ? (
            <View style={[styles.lockedSystemsStrip, { borderColor: systemTheme.accentSoft, backgroundColor: systemTheme.surface }]}>
              <SystemIcon name="lock-outline" size={12} color={systemTheme.textMuted} />
              <Text style={[styles.lockedSystemsText, { color: systemTheme.textMuted }]} numberOfLines={1}>
                LOCKED NEXT / {lockedTabs.slice(0, 3).join(' / ')}
              </Text>
            </View>
          ) : null}
          <View style={[styles.bottomTabs, { borderColor: systemTheme.accentGlow, backgroundColor: systemTheme.panelStrong }]}>
            {visibleTabs.map((tab) => {
              const selected = game.activeTab === tab;

              return (
                <Pressable
                  key={tab}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${tab}`}
                  accessibilityState={{ selected }}
                  onPress={() => {
                    tapHaptic();
                    onSetTab(tab);
                  }}
                  style={[styles.tabButton, selected && { backgroundColor: systemTheme.accentDim }]}
                >
                  <View
                    style={[
                      styles.tabIcon,
                      selected && {
                        borderWidth: 1,
                        borderColor: systemTheme.accentGlow,
                        backgroundColor: systemTheme.accentSoft,
                      },
                    ]}
                  >
                    <SystemIcon
                      name={navIcons[tab]}
                      size={18}
                      color={selected ? systemTheme.text : systemTheme.textMuted}
                    />
                  </View>
                  <Text style={[styles.tabLabel, { color: selected ? systemTheme.text : systemTheme.textMuted }]}>{tab}</Text>
                </Pressable>
              );
            })}
          </View>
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
      {!openQuest && (levelUp || game.pendingAllocation) ? (
        <LevelUpModal
          game={game}
          onAllocate={(allocation) => {
            try {
              onAllocateLevelUp(allocation);
              setLevelUp(false);
              if (directiveShareCard?.kind !== 'boss_clear') {
                triggerSystemDirective('level_up', {
                  summary: `Level ${game.level} allocation confirmed by the user.`,
                }, buildShareCardData(game, 'level_up'));
              }
            } catch (error) {
              setFloatingText(error instanceof Error ? error.message : 'ALLOCATION DENIED');
              setTimeout(() => setFloatingText(null), 1800);
            }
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
      {directive && !openQuest && !levelUp && !penalty && !booting ? (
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
