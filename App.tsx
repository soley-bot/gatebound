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
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  generateSystemProtocol,
  generateDailyQuests,
  requestPasswordReset,
  resendConfirmation,
  saveProfile,
  signInWithEmail,
  signOut,
  signUpWithEmail,
  updateProfile,
} from './src/backend';
import { clearSavedState, loadSavedState, saveState } from './src/storage';
import { isSupabaseConfigured, supabase } from './src/supabase';
import {
  syncAllocateLevelUp,
  syncCompleteQuest,
  syncDailyReset,
  syncRegenerateQuests,
  syncSystemDirective,
  syncUseSkill,
} from './src/sync';
import { useCountdown } from './src/hooks/useCountdown';
import { useDailyResetCheck } from './src/hooks/useDailyResetCheck';
import ProofForm from './src/components/ProofForm';
import SystemChat from './src/components/SystemChat';
import SettingsScreen from './src/screens/SettingsScreen';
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
  TabKey,
  applySystemDirective,
  allocateLevelUp,
  buildSystemEventPayload,
  buildSystemContext,
  calculateCycleDeadline,
  completeQuest,
  createEmptyState,
  createFallbackSystemDirective,
  createQuestFromGeneratedInput,
  createStarterProfile,
  getNewlyUnlockedTitles,
  getSkillEffectSummary,
  getSystemPersona,
  getTitleProgress,
  initializeProfile,
  initializeProfileWithQuests,
  normalizeSystemProtocol,
  normalizeSavedState,
  regenerateQuests,
  runDailyReset,
  systemPersonas,
  updateActiveTab,
  useSkill,
} from './src/system';

type PenaltyDetails = {
  questCount: number;
  xpLost: number;
  statLosses: Array<{ key: StatKey; amount: number }>;
};

const tabs: TabKey[] = ['Status', 'Quests', 'Skills', 'Chat', 'Log', 'Settings'];

const routeTitles: Record<TabKey, string> = {
  Status: 'STATUS / WINDOW',
  Quests: 'QUEST / LOG',
  Skills: 'ABILITIES / INDEX',
  Chat: 'SYSTEM / DIALOG',
  Log: 'MESSAGE / ARCHIVE',
  Settings: 'USER / CONFIG',
};

const navGlyphs: Record<TabKey, string> = {
  Status: '◆',
  Quests: '□',
  Skills: '✦',
  Chat: '◈',
  Log: '◷',
  Settings: '⚙',
};

const fonts = {
  displayRegular: 'ChakraPetch_400Regular',
  displayMedium: 'ChakraPetch_500Medium',
  displaySemi: 'ChakraPetch_600SemiBold',
  displayBold: 'ChakraPetch_700Bold',
  monoRegular: 'JetBrainsMono_400Regular',
  monoMedium: 'JetBrainsMono_500Medium',
  monoSemi: 'JetBrainsMono_600SemiBold',
  monoBold: 'JetBrainsMono_700Bold',
};

const particleSeeds = [
  { left: '7%', size: 2, delay: 0, duration: 6800, dx: 18, opacity: 0.6 },
  { left: '14%', size: 1, delay: 900, duration: 8200, dx: -12, opacity: 0.45 },
  { left: '21%', size: 2, delay: 1700, duration: 7400, dx: 24, opacity: 0.55 },
  { left: '28%', size: 1, delay: 400, duration: 9000, dx: -20, opacity: 0.42 },
  { left: '35%', size: 3, delay: 2200, duration: 7600, dx: 16, opacity: 0.5 },
  { left: '43%', size: 1, delay: 1200, duration: 8600, dx: -18, opacity: 0.48 },
  { left: '51%', size: 2, delay: 2800, duration: 7200, dx: 14, opacity: 0.6 },
  { left: '59%', size: 1, delay: 600, duration: 9400, dx: -24, opacity: 0.38 },
  { left: '66%', size: 2, delay: 2000, duration: 7900, dx: 20, opacity: 0.54 },
  { left: '74%', size: 1, delay: 1400, duration: 8800, dx: -16, opacity: 0.46 },
  { left: '83%', size: 2, delay: 3200, duration: 7000, dx: 22, opacity: 0.52 },
  { left: '91%', size: 1, delay: 500, duration: 9100, dx: -14, opacity: 0.4 },
];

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
        setSystemNotice(`AI SYSTEM ONLINE / ${protocolResult.data?.ai_model ?? 'protocol'} · QUESTS ${questResult.data.ai_model ?? 'model'}`);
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
    if (isSupabaseConfigured && session) {
      const result = await updateProfile(profile);
      if (!result.error) {
        setGame((state) => state.profile ? { ...state, profile } : state);
      }
      return { error: result.error };
    }
    setGame((state) => state.profile ? { ...state, profile } : state);
    return { error: null };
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
          setSystemNotice(`AI QUEST CYCLE REFRESHED / ${result.ai_provider ?? 'provider'}:${result.ai_model ?? 'model'}`);
          return;
        }
      }
      setGame((state) => regenerateQuests(state));
      setSystemNotice('LOCAL QUEST CYCLE REFRESHED.');
    } catch (error) {
      setGame((state) => regenerateQuests(state));
      setSystemNotice(error instanceof Error ? `REMOTE REFRESH FAILED / ${error.message}` : 'REMOTE REFRESH FAILED / local fallback.');
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <LinearGradient colors={['#020617', '#0F1E4D', '#07111F']} style={styles.appShell}>
      <SystemBackground />
      <StatusBar style="light" />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.phone}>
          {!isHydrated || !fontsLoaded || !authChecked ? (
            <LoadingScreen />
          ) : isSupabaseConfigured && !session ? (
            <AuthScreen />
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
                void syncCompleteQuest(questId);
              }}
              onAllocateLevelUp={(allocation) => {
                setGame((state) => allocateLevelUp(state, allocation));
                void syncAllocateLevelUp(allocation);
              }}
              onUseSkill={(skillKey, questId) => {
                setGame((state) => useSkill(state, skillKey, questId));
                void syncUseSkill(skillKey, questId);
              }}
              onDailyReset={() => {
                setGame((state) => runDailyReset(state));
                void syncDailyReset();
              }}
              onApplyDirective={(directive) => {
                setGame((state) => applySystemDirective(state, directive));
              }}
              onRegenerateQuests={handleRegenerateQuests}
              onReset={resetPrototype}
              onSignOut={handleSignOut}
              onUpdateProfile={handleUpdateProfile}
              onRequestPasswordReset={handleRequestPasswordReset}
              onMarkBootShown={() => setGame((state) => ({ ...state, bootShown: true }))}
            />
          )}
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

function LoadingScreen() {
  return (
    <View style={styles.centerScreen}>
      <ActivityIndicator color="#7DD3FC" />
      <Text style={styles.loadingText}>LOADING SYSTEM CACHE</Text>
    </View>
  );
}

function AuthScreen() {
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const canSubmit = email.trim().length > 3 && password.length >= 6;

  async function submit() {
    if (!canSubmit || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setMessage(null);

    const result = mode === 'sign-in'
      ? await signInWithEmail(email.trim(), password)
      : await signUpWithEmail(email.trim(), password);

    if (result.error) {
      setMessage(result.error.message);
    } else if (mode === 'sign-up' && !result.data.session) {
      setMessage('ACCOUNT CREATED. Check email confirmation if Supabase requires it.');
    } else {
      setMessage('ACCESS GRANTED.');
    }

    setIsSubmitting(false);
  }

  return (
    <ScrollView contentContainerStyle={styles.scanContent} showsVerticalScrollIndicator={false}>
      <SystemHeader eyebrow="PRIVATE BETA ACCESS" title="System Gate" subtitle="Authenticate before quest generation. The API key stays server-side." />

      <Panel>
        <Text style={styles.panelTitle}>{mode === 'sign-in' ? 'SIGN IN' : 'CREATE ACCOUNT'}</Text>
        <Text style={styles.bodyText}>
          USER. Cloud sync and AI quest generation require a verified Supabase session.
        </Text>

        <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" />
        <Field label="Password" value={password} onChangeText={setPassword} placeholder="minimum 6 characters" secureTextEntry />

        {message ? <Text style={styles.authMessage}>{message}</Text> : null}

        <SystemButton
          label={isSubmitting ? 'Processing...' : mode === 'sign-in' ? 'Sign in' : 'Create account'}
          onPress={submit}
          disabled={!canSubmit || isSubmitting}
        />

        <Pressable
          style={styles.authSwitchButton}
          onPress={() => {
            setMode((current) => current === 'sign-in' ? 'sign-up' : 'sign-in');
            setMessage(null);
          }}
        >
          <Text style={styles.authSwitchText}>
            {mode === 'sign-in' ? 'Need access? Create account' : 'Already registered? Sign in'}
          </Text>
        </Pressable>
      </Panel>
    </ScrollView>
  );
}

function usePanelIn(delay = 0, duration = 380) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration,
      delay,
      easing: Easing.bezier(0.2, 0.8, 0.2, 1),
      useNativeDriver: true,
    }).start();
  }, [delay, duration, progress]);

  return {
    opacity: progress,
    transform: [
      {
        translateY: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [8, 0],
        }),
      },
      {
        scale: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [0.98, 1],
        }),
      },
    ],
  };
}

function PanelIn({
  children,
  delay = 0,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  style?: object;
}) {
  const animatedStyle = usePanelIn(delay);

  return <Animated.View style={[animatedStyle, style]}>{children}</Animated.View>;
}

function FlickerText({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: object;
}) {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.delay(1900),
        Animated.timing(opacity, { toValue: 0.42, duration: 40, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 40, useNativeDriver: true }),
        Animated.delay(120),
        Animated.timing(opacity, { toValue: 0.62, duration: 35, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 35, useNativeDriver: true }),
        Animated.delay(1830),
      ]),
    );

    animation.start();
    return () => animation.stop();
  }, [opacity]);

  return <Animated.Text style={[style, { opacity }]}>{children}</Animated.Text>;
}

function TypedLine({
  text,
  style,
  speed = 28,
}: {
  text: string;
  style?: object;
  speed?: number;
}) {
  const [shown, setShown] = useState('');
  const [cursorOn, setCursorOn] = useState(true);

  useEffect(() => {
    setShown('');
    let index = 0;
    const timer = setInterval(() => {
      index += 1;
      setShown(text.slice(0, index));
      if (index >= text.length) {
        clearInterval(timer);
      }
    }, speed);

    return () => clearInterval(timer);
  }, [speed, text]);

  useEffect(() => {
    const blink = setInterval(() => setCursorOn((value) => !value), 450);
    return () => clearInterval(blink);
  }, []);

  return (
    <Text style={style}>
      {shown}
      <Text style={[style, !cursorOn && styles.cursorHidden]}>|</Text>
    </Text>
  );
}

function Particle({ seed }: { seed: (typeof particleSeeds)[number] }) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.delay(seed.delay),
        Animated.timing(progress, {
          toValue: 1,
          duration: seed.duration,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ]),
      { resetBeforeIteration: true },
    );

    animation.start();
    return () => animation.stop();
  }, [progress, seed.delay, seed.duration]);

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -920],
  });
  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, seed.dx],
  });
  const opacity = progress.interpolate({
    inputRange: [0, 0.1, 0.9, 1],
    outputRange: [0, seed.opacity, seed.opacity * 0.75, 0],
  });

  return (
    <Animated.View
      style={[
        styles.particle,
        {
          left: seed.left as `${number}%`,
          width: seed.size,
          height: seed.size * 5,
          opacity,
          transform: [{ translateY }, { translateX }],
        },
      ]}
    />
  );
}

function SystemBackground() {
  return (
    <View pointerEvents="none" style={styles.backgroundLayers}>
      <View style={styles.halo} />
      <View style={styles.particleLayer}>
        {particleSeeds.map((seed) => (
          <Particle key={`${seed.left}-${seed.duration}`} seed={seed} />
        ))}
      </View>
      <View style={styles.gridLayer}>
        {Array.from({ length: 18 }).map((_, index) => (
          <View key={`v-${index}`} style={[styles.gridLineVertical, { left: `${index * 6}%` }]} />
        ))}
        {Array.from({ length: 28 }).map((_, index) => (
          <View key={`h-${index}`} style={[styles.gridLineHorizontal, { top: `${index * 4}%` }]} />
        ))}
      </View>
      <View style={styles.scanlineLayer}>
        {Array.from({ length: 80 }).map((_, index) => (
          <View key={index} style={[styles.scanline, { top: index * 6 }]} />
        ))}
      </View>
    </View>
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
  const [dailyMinutes, setDailyMinutes] = useState('60');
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
      dailyMinutes: Number(dailyMinutes) || 60,
      proofStyle,
    });
  }

  return (
    <ScrollView contentContainerStyle={styles.scanContent} showsVerticalScrollIndicator={false}>
      <SystemHeader eyebrow="SYSTEM INITIALIZATION" title="Awakening Scan" subtitle="Start with a starter protocol. The System personalizes after observing quests, proof, and chat." />

      <Panel>
        <Text style={styles.panelTitle}>SIGNAL ACQUISITION</Text>
        <Text style={styles.bodyText}>
          No profile input is required. The first cycle uses basic tasks, then recalibrates as behavioral evidence accumulates.
        </Text>

        <View style={styles.directiveBlock}>
          <Text style={styles.directiveLine}>› STARTER PROTOCOL / BASIC QUESTS</Text>
          <Text style={styles.directiveLine}>› OBSERVES / COMPLETION, FAILURE, PROOF, CHAT</Text>
          <Text style={styles.directiveLine}>› RECALIBRATES / ARC, CLASS, PRESSURE, VOICE</Text>
        </View>

        <Field
          label="Optional scan material"
          value={scanMaterial}
          onChangeText={setScanMaterial}
          placeholder="Paste notes, goals, or leave blank"
          multiline
        />

        {notice ? <Text style={styles.authMessage}>{notice}</Text> : null}
        <SystemButton
          label={isGenerating ? 'Generating starter protocol...' : 'Begin scan'}
          onPress={beginStarterScan}
          disabled={isGenerating}
        />
        <Pressable
          style={styles.authSwitchButton}
          onPress={() => setShowManualSetup((current) => !current)}
        >
          <Text style={styles.authSwitchText}>{showManualSetup ? 'Hide manual calibration' : 'Manual calibration'}</Text>
        </Pressable>
      </Panel>

      {showManualSetup ? (
        <>
          <Panel>
            <Text style={styles.panelTitle}>OPERATOR OVERRIDE</Text>
            <Text style={styles.bodyText}>
              Optional. Use this only when the starter protocol is too broad.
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
            <Text style={styles.panelTitle}>CALIBRATION</Text>
            <Text style={styles.bodyText}>Baseline controls starting stats on a 0-100 scale. Pressure controls quest intensity.</Text>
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
            <Field label="Daily time budget minutes" value={dailyMinutes} onChangeText={(value) => setDailyMinutes(value.replace(/[^0-9]/g, ''))} placeholder="60" />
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
              label={isGenerating ? 'Generating AI quests...' : 'Use manual calibration'}
              onPress={submitProfile}
              disabled={!canSubmit || isGenerating}
            />
          </Panel>
        </>
      ) : null}
    </ScrollView>
  );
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
  onRegenerateQuests,
  onReset,
  onSignOut,
  onUpdateProfile,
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
  onRegenerateQuests: () => void;
  onReset: () => void;
  onSignOut: () => void;
  onUpdateProfile: (profile: Profile) => Promise<{ error: string | null }>;
  onRequestPasswordReset: () => Promise<void>;
  onMarkBootShown: () => void;
}) {
  const [openQuest, setOpenQuest] = useState<Quest | null>(null);
  const [levelUp, setLevelUp] = useState(false);
  const [penalty, setPenalty] = useState(false);
  const [directive, setDirective] = useState<SystemDirective | null>(null);
  const [booting, setBooting] = useState(!game.bootShown);
  const [floatingText, setFloatingText] = useState<string | null>(null);
  const unlockedTitleKeysRef = useRef(game.titles.filter((title) => title.unlocked).map((title) => title.key));
  const nextPendingDueAt = game.quests
    .filter((quest) => quest.status === 'pending')
    .reduce<number | null>((min, quest) => (min === null ? quest.dueAt : Math.min(min, quest.dueAt)), null);

  useDailyResetCheck(game.lastResetAt, nextPendingDueAt, () => {
    if (game.quests.some((quest) => quest.status === 'pending')) {
      onDailyReset();
      setPenalty(true);
      triggerSystemDirective('daily_reset', { summary: 'Daily reset applied to unfinished quests.' });
    }
  });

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
      triggerSystemDirective('title_unlocked', {
        summary: `${newlyUnlocked.map((title) => title.name).join(', ')} title signal unlocked.`,
      });
    }
  }, [game.titles]);

  function triggerSystemDirective(
    eventType: SystemEventType,
    event: Partial<{ summary: string; questId: string; proofDecision: ProofDecision; xpDelta: number }> = {},
  ) {
    const payload = buildSystemEventPayload(game, eventType, event);
    const fallback = createFallbackSystemDirective(game, eventType);

    setDirective(fallback);
    void syncSystemDirective(eventType, payload).then((remoteDirective) => {
      const nextDirective = remoteDirective ?? fallback;
      onApplyDirective(nextDirective);
      if (remoteDirective) {
        setDirective(remoteDirective);
      }
    });
  }

  function completeFromModal(quest: Quest) {
    onCompleteQuest(quest.id);
    triggerSystemDirective('quest_completed', {
      questId: quest.id,
      summary: `${quest.title} completed and accepted.`,
      xpDelta: quest.xpReward,
    });
    setOpenQuest(null);
    setFloatingText(`+${quest.xpReward} EXP`);

    if (Math.floor((game.xp + quest.xpReward) / 200) + 1 > game.level) {
      setTimeout(() => {
        setLevelUp(true);
        triggerSystemDirective('level_up', {
          questId: quest.id,
          summary: `${quest.title} pushed the user past the next level threshold.`,
        });
      }, 520);
    }

    setTimeout(() => setFloatingText(null), 1400);
  }

  return (
    <View style={styles.mainApp}>
      <View style={styles.topBar}>
        <View style={styles.topTitleRow}>
          <View style={styles.topDiamond} />
          <Text style={styles.systemMark}>THE SYSTEM</Text>
          <Text style={styles.systemSubcopy}>/ {routeTitles[game.activeTab]}</Text>
        </View>
        <View style={styles.rankPill}>
          <Text style={styles.rankPillText}>◇ {game.rank}-RANK</Text>
        </View>
      </View>

      {notice ? (
        <View style={styles.systemNoticeBar}>
          <Text style={styles.systemNoticeText}>{notice}</Text>
        </View>
      ) : null}

      <View style={styles.contentFrame}>
        {game.activeTab === 'Status' ? <StatusOverviewScreen game={game} /> : null}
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
        {game.activeTab === 'Chat' ? <SystemChat game={game} /> : null}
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
            onRequestPasswordReset={onRequestPasswordReset}
          />
        ) : null}
      </View>

      <View style={styles.bottomTabs}>
        {tabs.map((tab) => {
          const selected = game.activeTab === tab;

          return (
            <Pressable
              key={tab}
              onPress={() => onSetTab(tab)}
              style={[styles.tabButton, selected && styles.tabButtonActive]}
            >
              <Text style={[styles.tabGlyph, selected && styles.tabGlyphActive]}>{navGlyphs[tab]}</Text>
              <Text style={[styles.tabLabel, selected && styles.tabLabelActive]}>{tab}</Text>
            </Pressable>
          );
        })}
      </View>

      {floatingText ? <FloatNotice text={floatingText} /> : null}
      {openQuest ? (
        <QuestDetailModal
          quest={openQuest}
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
            });
          }}
        />
      ) : null}
      {penalty ? <PenaltyModal details={game.lastPenalty} onClose={() => setPenalty(false)} /> : null}
      {directive && !levelUp && !penalty && !booting ? (
        <SystemDirectiveModal directive={directive} onClose={() => setDirective(null)} />
      ) : null}
      {booting ? <BootSequence onDone={() => { setBooting(false); onMarkBootShown(); }} /> : null}
    </View>
  );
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
            <Text style={styles.identityTitle}>“ {profile?.focus} ”</Text>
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
        <TraitRow title="Rank promotion" body="Rank uses milestones, not XP alone: level, completed cycles, and boss streaks all matter." />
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
        <BracketLabel>SYSTEM / DIRECTIVE</BracketLabel>
        <View style={styles.directiveBlock}>
          <Text style={styles.directiveLine}>› COMPLETION REQUIRED / {game.quests.filter((quest) => quest.status === 'complete').length} OF {game.quests.length} QUESTS</Text>
          <Text style={styles.directiveLine}>› NO PAUSE MODE / DAILY RESET AT 04:00</Text>
          <Text style={styles.directiveLine}>› FAILURE TRIGGERS XP LOSS AND STAT DECAY</Text>
        </View>
        <TraitRow title="Prototype Hunter" body="Rank uses milestones, not XP alone: level, completed cycles, and boss streaks all matter." />
        <TraitRow title="Manual Evidence" body="Private beta proof supports note, optional photo, and optional timer evidence." />
      </Panel>
    </ScrollView>
  );
}

function StatusOverviewScreen({ game }: { game: GameState }) {
  const xpProgress = (game.xp % 200) / 200;
  const profile = game.profile;
  const statPointTotal = game.stats.reduce((sum, stat) => sum + stat.value, 0);
  const context = buildSystemContext(game);
  const persona = profile ? getSystemPersona(profile.systemPersona) : getSystemPersona('TACTICIAN');
  const completedQuestCount = game.quests.filter((quest) => quest.status === 'complete').length;
  const activeQuest = game.quests.find((quest) => quest.status === 'pending');
  const activeArc = context.protocol.currentArc || `${profile?.focus ?? 'Observation'} Arc`;
  const hiddenTrial = context.protocol.hiddenTrial || 'Complete one visible proof artifact before the next reset.';
  const nextObjective = activeQuest?.title ?? (game.quests.length ? 'Await next quest cycle' : 'Calibrate starter protocol');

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
            <Text style={styles.identityLabel}>RANK / TITLE</Text>
            <Text style={styles.identityName}>Rank {game.rank} · Level {game.level}</Text>
            <Text style={styles.identityTitle}>{context.title}</Text>
            <Text style={styles.identityLabel}>OPERATOR / {profile?.name}</Text>
          </View>
          <View style={styles.levelBlock}>
            <Text style={styles.identityLabel}>SYS</Text>
            <Text style={styles.personaBadge}>{persona.name}</Text>
          </View>
        </View>
      </Panel>

      <Panel>
        <View style={styles.identityHeader}>
          <BracketLabel>ACTIVE / ARC</BracketLabel>
          <Text style={styles.idText}>FIELD READ</Text>
        </View>
        <Text style={styles.heroTitle} numberOfLines={2} adjustsFontSizeToFit>{activeArc}</Text>
        <Text style={styles.bodyText} numberOfLines={3}>{hiddenTrial}</Text>
        {profile?.goals?.length ? (
          <View style={styles.goalList}>
            {profile.goals.map((goal, index) => (
              <Text key={`${goal}-${index}`} style={styles.directiveLine}>› GOAL {index + 1} / {goal}</Text>
            ))}
          </View>
        ) : null}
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
        <BracketLabel>ACTIVE / ORDERS</BracketLabel>
        <View style={styles.directiveBlock}>
          <Text style={styles.directiveLine} numberOfLines={2}>› NEXT GATE / {nextObjective}</Text>
          <Text style={styles.directiveLine}>› CYCLE CLEAR / {completedQuestCount} OF {game.quests.length} QUESTS</Text>
          <Text style={styles.directiveLine}>› SYSTEM VOICE / {persona.name}</Text>
        </View>
      </Panel>
    </ScrollView>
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
  const earliestDue = game.quests
    .filter((quest) => quest.status === 'pending')
    .reduce<number | null>((min, quest) => (min === null ? quest.dueAt : Math.min(min, quest.dueAt)), null);
  const deadline = earliestDue ?? calculateCycleDeadline(Date.now(), game.dailyResetHour);
  const countdown = useCountdown(deadline);
  const allComplete = pendingCount === 0 && game.quests.length > 0;

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.screenContent}>
      <Panel>
        <View style={styles.questHeader}>
          <View>
            <BracketLabel>DAILY · QUEST · LOG</BracketLabel>
            <Text style={styles.questCycleTitle}>{countdown.expired ? 'CYCLE EXPIRED' : 'CYCLE RESET IN'}</Text>
          </View>
          <View style={styles.timerBlock}>
            <Text style={styles.timerText}>{countdown.formatted}</Text>
            <Text style={styles.timerWarn}>{countdown.expired ? 'PENALTY PENDING' : 'FAILURE WINDOW'}</Text>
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
          <BracketLabel>ACTIVE · OBJECTIVES</BracketLabel>
          {game.quests.length === 0 ? (
            <Text style={styles.bodyText}>No quests issued. Regenerate the cycle to receive new objectives.</Text>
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
          <BracketLabel>CYCLE · CONTROL</BracketLabel>
          <Text style={styles.bodyText}>
            {allComplete
              ? 'All objectives cleared. Pull a new cycle to keep pressure compounding.'
              : countdown.expired
              ? 'Cycle window closed. Pull a fresh cycle and continue.'
              : 'No active objectives detected.'}
          </Text>
          <SystemButton
            label={isGenerating ? 'Generating AI quests...' : 'Pull new quest cycle'}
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
          <Text style={styles.questCheckText}>{quest.status === 'complete' ? '✓' : ''}</Text>
        </Pressable>
        <View style={styles.questTitleBlock}>
          <Text style={styles.questTitle}>{quest.title}</Text>
          <View style={styles.questMetaRow}>
            <Text style={styles.questTarget}>{quest.statKey} / {quest.reasoning.split('.')[0].toUpperCase()}</Text>
            <Text style={styles.questProgressText}>[{progress}/{goal}]</Text>
          </View>
        </View>
        <View style={styles.rewardBlock}>
          <Text style={styles.rewardMiniLabel}>REWARD</Text>
          <Text style={styles.rewardMiniValue}>+{quest.xpReward} EXP</Text>
        </View>
      </View>
    </Pressable>
  );
}

function SkillsScreen({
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
  const now = Date.now();
  const skillEffects = buildSystemContext(game).skillEffects;

  function handleSkillPress(skillKey: SkillKey) {
    if (skillKey === 'REROLL' || skillKey === 'BREAKDOWN') {
      if (pendingQuests.length === 0) return;
      if (pendingQuests.length === 1) {
        onUseSkill(skillKey, pendingQuests[0].id);
        return;
      }
      setTargetingSkill(skillKey);
      return;
    }
    onUseSkill(skillKey);
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.screenContent}>
      <Panel>
        <View style={styles.skillPanelHeader}>
          <BracketLabel>TITLES · UNLOCKED</BracketLabel>
        </View>
        <View style={styles.skillPanelBody}>
          <View style={styles.skillGrid}>
            {game.titles.map((title) => (
              <View key={title.key} style={[styles.skillCard, !title.unlocked && styles.skillCardLocked]}>
                <View style={styles.skillIconRow}>
                  <View style={[styles.skillIconDiamond, !title.unlocked && styles.skillIconDiamondLocked]}>
                    <Text style={[styles.skillIconText, !title.unlocked && styles.skillIconTextLocked]}>◆</Text>
                  </View>
                  <Text style={styles.skillLevel}>{title.unlocked ? 'OWNED' : 'EVOLVING'}</Text>
                </View>
                <Text style={styles.skillName}>{title.name}</Text>
                <Text style={styles.skillDesc}>{title.unlocked ? title.effect : title.desc}</Text>
                {(() => {
                  const progress = getTitleProgress(game, title.key);
                  const progressPct = Math.min(100, Math.round((progress.current / progress.target) * 100));
                  return (
                    <>
                      <View style={styles.titleProgressTrack}>
                        <View style={[styles.titleProgressFill, { width: `${progressPct}%` }]} />
                      </View>
                      <Text style={styles.skillDesc}>
                        {title.unlocked ? 'EVOLUTION SIGNAL COMPLETE' : `${progress.current}/${progress.target} ${progress.label}`}
                      </Text>
                    </>
                  );
                })()}
              </View>
            ))}
          </View>
        </View>
      </Panel>

      <Panel>
        <View style={styles.skillPanelHeader}>
          <BracketLabel>ACTIVE · TECHNIQUES</BracketLabel>
        </View>
        <View style={styles.skillPanelBody}>
          <View style={styles.activeSkillList}>
            {activeSkills.map((skill) => {
              const effect = skillEffects.find((item) => item.key === skill.key);
              const effectiveCost = effect?.cost ?? skill.mpCost;
              const effectiveCooldown = effect?.cooldownHours ?? skill.cooldownHours;
              const onCooldown = skill.cooldownUntil !== null && skill.cooldownUntil > now;
              const disabled = !skill.unlocked || onCooldown || game.mp < effectiveCost;
              const cooldownRemaining = onCooldown && skill.cooldownUntil
                ? Math.max(0, Math.ceil((skill.cooldownUntil - now) / 60000))
                : 0;
              return (
                <Pressable
                  key={skill.key}
                  onPress={() => handleSkillPress(skill.key)}
                  disabled={disabled}
                  style={[styles.activeSkillRow, disabled && styles.skillCardLocked]}
                >
                  <View style={styles.activeSkillIcon}>
                    <Text style={styles.activeSkillIconText}>{skill.icon}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.skillName}>{skill.name} / LV.{skill.level}</Text>
                    <Text style={styles.skillDesc}>
                      {!skill.unlocked
                        ? `LOCKED / ${skill.unlockRequirement}`
                        : onCooldown
                        ? `COOLING DOWN / ${cooldownRemaining}m`
                        : game.mp < effectiveCost
                        ? `INSUFFICIENT MP / NEED ${effectiveCost}`
                        : `${skill.desc} ${getSkillEffectSummary(game, skill.key)}`}
                    </Text>
                  </View>
                  <View style={styles.skillCostBlock}>
                    <Text style={styles.skillCost}>{effectiveCost} MP</Text>
                    <Text style={styles.skillCd}>CD · {effectiveCooldown}h</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Panel>

      {equippedTitle ? (
        <Panel>
          <View style={styles.titlePanelBody}>
            <BracketLabel>TITLES · EQUIPPED</BracketLabel>
            <Text style={styles.equippedTitle}>“ {equippedTitle.name} ”</Text>
            <Text style={styles.equippedCopy}>
              {equippedTitle.desc}{'\n'}
              EFFECT: {equippedTitle.effect}
            </Text>
          </View>
        </Panel>
      ) : null}

      {targetingSkill ? (
        <Overlay onClose={() => setTargetingSkill(null)}>
          <View style={styles.modalCard}>
            <Panel>
              <BracketLabel>SELECT · TARGET</BracketLabel>
              <Text style={styles.bodyText}>Apply {targetingSkill} to which active quest?</Text>
              {pendingQuests.map((quest) => (
                <Pressable
                  key={quest.id}
                  style={styles.skillSelectRow}
                  onPress={() => {
                    onUseSkill(targetingSkill, quest.id);
                    setTargetingSkill(null);
                  }}
                >
                  <Text style={styles.skillName}>{quest.title}</Text>
                  <Text style={styles.skillDesc}>{quest.statKey} / {quest.difficulty.toUpperCase()}</Text>
                </Pressable>
              ))}
            </Panel>
          </View>
        </Overlay>
      ) : null}
    </ScrollView>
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
          <BracketLabel>SYSTEM · MESSAGE · LOG</BracketLabel>
        </View>
        <View style={styles.logList}>
          {game.logs.map((entry) => (
            <LogEntryRow key={entry.id} entry={entry} />
          ))}
        </View>
      </Panel>

      <Panel>
        <View style={styles.simPanelInner}>
          <BracketLabel danger>RESET · TOOLS</BracketLabel>
          <Text style={styles.simDescription}>
            FOR LOCAL BETA TESTING ONLY.{'\n'}
            RUN DAILY RESET TO APPLY UNFINISHED-QUEST CONSEQUENCES.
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
  onClose,
  onProofReviewed,
  onVerify,
}: {
  quest: Quest;
  onClose: () => void;
  onProofReviewed: (decision: ProofDecision) => void;
  onVerify: () => void;
}) {
  const [showProof, setShowProof] = useState(false);

  return (
    <Overlay onClose={onClose}>
      <View style={styles.modalCard}>
        <View style={styles.modalShell}>
          <View style={styles.modalTopRow}>
            <BracketLabel>{showProof ? 'PROOF / GATE' : 'QUEST / GATE'}</BracketLabel>
            <Pressable onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeButtonText}>X</Text>
            </Pressable>
          </View>

          <ScrollView
            style={styles.modalScroll}
            contentContainerStyle={styles.modalScrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {showProof ? (
              <ProofForm
                questId={quest.id}
                questTitle={quest.title}
                verificationRequirements={quest.verify}
                onSubmitted={(result) => {
                  setShowProof(false);
                  onProofReviewed(result.decision);
                  if (result.decision === 'accepted') {
                    onVerify();
                  }
                }}
                onCancel={() => setShowProof(false)}
              />
            ) : (
              <>
                <StripeDivider />
                <Text style={styles.questGateStamp}>OBJECTIVE DETECTED</Text>
                <Text style={styles.modalTitle}>{quest.title}</Text>
                <Text style={styles.modalDesc}>{quest.description}</Text>

                {quest.breakdown && quest.breakdown.length > 0 ? (
                  <View style={styles.verifyBlock}>
                    <Text style={styles.verifyHeading}>BREAKDOWN</Text>
                    {quest.breakdown.map((step, index) => (
                      <Text key={index} style={styles.verifyLine}>{'> '} {step}</Text>
                    ))}
                  </View>
                ) : null}

                <View style={styles.rewardGrid}>
                  <RewardCell label="EXP" value={`+${quest.xpReward}`} color="#FFD24D" />
                  <RewardCell label="STAT" value={quest.statKey} color="#C8F2FF" />
                  <RewardCell label="STAKE" value={String(quest.stake)} color="#FF5C72" />
                  <RewardCell label="DIFFICULTY" value={quest.difficulty.toUpperCase()} color="#C4B5FD" />
                </View>
              </>
            )}
          </ScrollView>

          <View style={styles.modalFooter}>
            {showProof ? (
              <Pressable onPress={() => setShowProof(false)} style={styles.modalTextButton}>
                <Text style={styles.modalTextButtonText}>OBJECTIVE BRIEF</Text>
              </Pressable>
            ) : (
              <SystemButton label="Open proof gate" onPress={() => setShowProof(true)} />
            )}
          </View>
        </View>
      </View>
    </Overlay>
  );
}

function LegacyQuestDetailModal({
  quest,
  onClose,
  onProofReviewed,
  onVerify,
}: {
  quest: Quest;
  onClose: () => void;
  onProofReviewed: (decision: ProofDecision) => void;
  onVerify: () => void;
}) {
  const [showProof, setShowProof] = useState(false);

  return (
    <Overlay onClose={onClose}>
      <View style={styles.modalCard}>
        <Panel>
          <View style={styles.modalTopRow}>
            <BracketLabel>{showProof ? 'PROOF / GATE' : 'QUEST / GATE'}</BracketLabel>
            <Pressable onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeButtonText}>×</Text>
            </Pressable>
          </View>
          <StripeDivider />
          <Text style={styles.questGateStamp}>OBJECTIVE DETECTED</Text>
          <Text style={styles.modalTitle}>{quest.title}</Text>
          <Text style={styles.modalDesc}>{quest.description}</Text>

          {quest.breakdown && quest.breakdown.length > 0 ? (
            <View style={styles.verifyBlock}>
              <Text style={styles.verifyHeading}>BREAKDOWN</Text>
              {quest.breakdown.map((step, index) => (
                <Text key={index} style={styles.verifyLine}>◇ {step}</Text>
              ))}
            </View>
          ) : null}

          <View style={styles.rewardGrid}>
            <RewardCell label="EXP" value={`+${quest.xpReward}`} color="#FFD24D" />
            <RewardCell label="STAT" value={quest.statKey} color="#C8F2FF" />
            <RewardCell label="STAKE" value={String(quest.stake)} color="#FF5C72" />
            <RewardCell label="DIFFICULTY" value={quest.difficulty.toUpperCase()} color="#C4B5FD" />
          </View>

          <StripeDivider />

          {showProof ? (
            <ProofForm
              questId={quest.id}
              questTitle={quest.title}
              verificationRequirements={quest.verify}
              onSubmitted={(result) => {
                setShowProof(false);
                onProofReviewed(result.decision);
                if (result.decision === 'accepted') {
                  onVerify();
                }
              }}
              onCancel={() => setShowProof(false)}
            />
          ) : (
            <SystemButton label="Open proof gate" onPress={() => setShowProof(true)} />
          )}
        </Panel>
      </View>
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
        <FlickerText style={styles.notificationRule}>NOTIFICATION</FlickerText>
        <Text style={styles.levelUpTitle}>LEVEL UP</Text>
        <Text style={styles.levelUpSubtitle}>YOU HAVE REACHED LV. {String(game.level).padStart(2, '0')}</Text>

        <Panel>
          <Text style={styles.verifyHeading}>MANDATORY STAT ALLOCATION</Text>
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
            <Text style={styles.unallocatedLabel}>STAT POINTS REQUIRED</Text>
            <Text style={styles.unallocatedValue}>{spentStats}/{requiredStatPoints}</Text>
          </View>
        </Panel>

        {requiredSkillPoints > 0 ? (
          <Panel>
            <Text style={styles.verifyHeading}>SKILL POINT REQUIRED</Text>
            {game.skills.map((skill) => (
              <Pressable
                key={skill.key}
                onPress={() => setSkillKey(skill.key)}
                style={[styles.skillSelectRow, skillKey === skill.key && styles.skillSelectRowActive]}
              >
                <View style={styles.activeSkillIcon}>
                  <Text style={styles.activeSkillIconText}>{skill.icon}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.skillName}>{skill.name} / LV.{skill.level}</Text>
                  <Text style={styles.skillDesc}>{skill.unlocked ? 'UPGRADE SKILL' : skill.unlockRequirement}</Text>
                </View>
              </Pressable>
            ))}
          </Panel>
        ) : null}

        <SystemButton
          label="Confirm allocation"
          onPress={() => onAllocate({ stats: statPlan, skillKey })}
          disabled={!canConfirm}
        />
      </PanelIn>
    </Overlay>
  );
}

function SystemDirectiveModal({
  directive,
  onClose,
}: {
  directive: SystemDirective;
  onClose: () => void;
}) {
  return (
    <Overlay onClose={onClose} dimColor="rgba(0, 10, 25, 0.86)">
      <PanelIn style={styles.directiveModal}>
        <FlickerText style={styles.notificationRule}>SYSTEM DIRECTIVE</FlickerText>
        <Text style={styles.directiveModalTitle}>{directive.notificationTitle}</Text>
        <Panel>
          <TypedLine text={directive.systemMessage} style={styles.directiveModalMessage} speed={14} />
          <StripeDivider />
          <DirectiveModalRow label="NEXT ACTION" detail={directive.nextAction} />
          <DirectiveModalRow label="UNLOCK HINT" detail={directive.unlockHint} />
        </Panel>
        <SystemButton label="Acknowledge directive" onPress={onClose} />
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
      ? 'OBJECTIVE FAILURE RECORDED'
      : `${details.questCount} UNFINISHED OBJECTIVE(S)`
    : 'QUEST COMPLETION REQUIREMENT NOT MET';

  return (
    <Overlay onClose={() => undefined} dimColor="rgba(40, 0, 8, 0.88)">
      <ShakeView style={styles.levelModal}>
        <FlickerText style={styles.penaltyRule}>━━━━ WARNING ━━━━</FlickerText>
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
      <Text style={styles.penaltyIcon}>▼</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.penaltyRowLabel}>{label}</Text>
        <Text style={styles.penaltyRowDetail}>{detail}</Text>
      </View>
    </View>
  );
}

function BootSequence({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (step >= 3) {
      return;
    }

    const timer = setTimeout(() => {
      setStep((current) => current + 1);
    }, step === 0 ? 520 : 760);

    return () => clearTimeout(timer);
  }, [step]);

  return (
    <View style={styles.bootScreen}>
      <FlickerText style={styles.notificationRule}>[[ SYSTEM NOTIFICATION ]]</FlickerText>
      {step >= 1 ? (
        <PanelIn>
          <Text style={styles.bootTitle}>EXCLUSIVE QUEST{'\n'}HAS BEEN{'\n'}ISSUED.</Text>
        </PanelIn>
      ) : null}
      {step >= 2 ? (
        <PanelIn>
          <Text style={styles.bootQuest}>[ COURAGE OF THE WEAK ]</Text>
        </PanelIn>
      ) : null}
      {step >= 3 ? (
        <PanelIn style={styles.bootAcceptModal}>
          <Text style={styles.bootModalLabel}>SYSTEM CONTRACT</Text>
          <Text style={styles.bootPrompt}>OBSERVATION PROTOCOL WILL BEGIN</Text>
          <Text style={styles.bootModalCopy}>Starter quests will be issued. Future calibration will be based on proof, chat, completion, and failure signals.</Text>
          <SystemButton label="Initiate awakening" onPress={onDone} />
        </PanelIn>
      ) : null}
    </View>
  );
}

function FloatNotice({ text }: { text: string }) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: 1400,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [progress]);

  const opacity = progress.interpolate({
    inputRange: [0, 0.2, 0.8, 1],
    outputRange: [0, 1, 1, 0],
  });
  const translateY = progress.interpolate({
    inputRange: [0, 0.2, 0.8, 1],
    outputRange: [8, 0, 0, -20],
  });

  return (
    <Animated.View pointerEvents="none" style={[styles.floatNotice, { opacity, transform: [{ translateY }] }]}>
      <Text style={styles.floatNoticeText}>{text}</Text>
    </Animated.View>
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
    <Pressable onPress={onClose} style={[styles.overlay, { backgroundColor: dimColor }]}>
      <Pressable onPress={(event) => event.stopPropagation()}>
        <PanelIn>{children}</PanelIn>
      </Pressable>
    </Pressable>
  );
}

function Panel({
  children,
  tone = 'pending',
}: {
  children: React.ReactNode;
  tone?: 'pending' | 'complete' | 'failed';
}) {
  const toneStyle = {
    pending: styles.panelPending,
    complete: styles.panelComplete,
    failed: styles.panelFailed,
  }[tone];

  const animatedStyle = usePanelIn();

  return (
    <Animated.View style={[styles.panel, toneStyle, animatedStyle]}>
      <CornerBrackets />
      {children}
    </Animated.View>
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
  secureTextEntry = false,
  multiline = false,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  secureTextEntry?: boolean;
  multiline?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#64748B"
        secureTextEntry={secureTextEntry}
        autoCapitalize="none"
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

function SystemButton({
  label,
  onPress,
  disabled,
  compact,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.primaryButton,
        compact && styles.compactButton,
        disabled && styles.disabledButton,
        pressed && !disabled && styles.buttonPressed,
      ]}
    >
      <Text style={styles.primaryButtonText}>{label}</Text>
    </Pressable>
  );
}

function DangerButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.dangerButton,
        disabled && styles.disabledButton,
        pressed && !disabled && styles.buttonPressed,
      ]}
    >
      <Text style={styles.dangerButtonText}>{label}</Text>
    </Pressable>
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

const styles = StyleSheet.create({
  appShell: {
    flex: 1,
  },
  backgroundLayers: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  halo: {
    position: 'absolute',
    top: '14%',
    left: '12%',
    right: '12%',
    height: 340,
    borderRadius: 170,
    backgroundColor: 'rgba(107, 219, 255, 0.08)',
  },
  particleLayer: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.88,
  },
  particle: {
    position: 'absolute',
    bottom: -40,
    borderRadius: 999,
    backgroundColor: 'rgba(107, 219, 255, 0.82)',
    shadowColor: '#6BDBFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 6,
  },
  gridLayer: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.34,
  },
  gridLineVertical: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(107, 219, 255, 0.08)',
  },
  gridLineHorizontal: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(107, 219, 255, 0.08)',
  },
  scanlineLayer: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.28,
  },
  scanline: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(200, 242, 255, 0.08)',
  },
  cursorHidden: {
    opacity: 0,
  },
  safeArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
  },
  phone: {
    width: '100%',
    maxWidth: 430,
    height: '100%',
    maxHeight: 900,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.38)',
    borderRadius: 32,
    backgroundColor: '#010509',
    shadowColor: '#6BDBFF',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.22,
    shadowRadius: 30,
  },
  centerScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  loadingText: {
    color: '#BAE6FD',
    fontFamily: fonts.monoBold,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0,
  },
  scanContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    gap: 18,
  },
  scanHeader: {
    gap: 8,
  },
  scanEyebrow: {
    color: '#FBBF24',
    fontFamily: fonts.monoRegular,
    fontSize: 12,
    fontWeight: '800',
  },
  scanTitle: {
    color: '#E0F2FE',
    fontFamily: fonts.displayBold,
    fontSize: 42,
    fontWeight: '900',
  },
  scanSubtitle: {
    color: '#93C5FD',
    fontFamily: fonts.monoRegular,
    fontSize: 15,
    lineHeight: 22,
  },
  mainApp: {
    flex: 1,
    padding: 14,
    gap: 12,
  },
  topBar: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(107, 219, 255, 0.12)',
  },
  topTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  topDiamond: {
    width: 11,
    height: 11,
    backgroundColor: '#C8F2FF',
    transform: [{ rotate: '45deg' }],
    shadowColor: '#6BDBFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
  },
  systemMark: {
    color: '#C8F2FF',
    fontFamily: fonts.displayBold,
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 3,
    textShadowColor: 'rgba(107, 219, 255, 0.75)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  systemSubcopy: {
    color: 'rgba(219, 243, 255, 0.48)',
    fontFamily: fonts.monoBold,
    fontSize: 8,
    fontWeight: '800',
    lineHeight: 10,
    flexShrink: 1,
  },
  rankPill: {
    paddingHorizontal: 4,
    paddingVertical: 8,
  },
  rankPillText: {
    color: '#6BDBFF',
    fontFamily: fonts.monoRegular,
    fontSize: 11,
    fontWeight: '900',
  },
  contentFrame: {
    flex: 1,
    overflow: 'hidden',
  },
  screenContent: {
    paddingBottom: 116,
    gap: 12,
  },
  bottomTabs: {
    flexDirection: 'row',
    gap: 0,
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.32)',
    borderRadius: 0,
    backgroundColor: 'rgba(7, 24, 48, 0.88)',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    borderRadius: 0,
    paddingVertical: 6,
  },
  tabButtonActive: {
    backgroundColor: 'rgba(107, 219, 255, 0.08)',
  },
  tabGlyph: {
    color: 'rgba(219, 243, 255, 0.42)',
    fontSize: 14,
    fontWeight: '900',
  },
  tabGlyphActive: {
    color: '#C8F2FF',
    textShadowColor: 'rgba(107, 219, 255, 0.8)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  tabLabel: {
    color: 'rgba(219, 243, 255, 0.42)',
    fontFamily: fonts.monoSemi,
    fontSize: 10,
    fontWeight: '800',
  },
  tabLabelActive: {
    color: '#C8F2FF',
  },
  panel: {
    borderWidth: 1,
    borderRadius: 0,
    backgroundColor: 'rgba(7, 24, 48, 0.84)',
    padding: 16,
    shadowColor: '#6BDBFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
  },
  panelPending: {
    borderColor: 'rgba(107, 219, 255, 0.34)',
  },
  panelComplete: {
    borderColor: 'rgba(91, 255, 160, 0.55)',
  },
  panelFailed: {
    borderColor: 'rgba(255, 58, 92, 0.62)',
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
  panelTitle: {
    color: '#DBF3FF',
    fontFamily: fonts.displayBold,
    fontSize: 17,
    fontWeight: '900',
  },
  bodyText: {
    color: 'rgba(219, 243, 255, 0.62)',
    fontFamily: fonts.monoRegular,
    fontSize: 13,
    fontWeight: '400',
    lineHeight: 20,
  },
  field: {
    gap: 7,
    marginTop: 14,
  },
  fieldLabel: {
    color: '#BAE6FD',
    fontFamily: fonts.monoRegular,
    fontSize: 12,
    fontWeight: '900',
  },
  input: {
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.32)',
    borderRadius: 12,
    backgroundColor: 'rgba(2, 6, 23, 0.72)',
    color: '#E0F2FE',
    fontFamily: fonts.monoRegular,
    fontSize: 15,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  scanInputMulti: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  optionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
    marginBottom: 8,
  },
  optionTile: {
    width: '48%',
    minHeight: 62,
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.22)',
    backgroundColor: 'rgba(2, 6, 23, 0.48)',
    padding: 10,
    justifyContent: 'center',
  },
  optionTileSelected: {
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(56, 189, 248, 0.18)',
  },
  optionLabel: {
    color: '#DBF3FF',
    fontFamily: fonts.displayBold,
    fontSize: 13,
    fontWeight: '900',
  },
  optionLabelSelected: {
    color: '#F8FAFC',
  },
  optionDetail: {
    marginTop: 3,
    color: 'rgba(186, 230, 253, 0.58)',
    fontFamily: fonts.monoRegular,
    fontSize: 10,
    lineHeight: 14,
  },
  primaryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    marginTop: 16,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(219, 243, 255, 0.62)',
    backgroundColor: '#38BDF8',
    paddingHorizontal: 14,
  },
  compactButton: {
    flex: 1,
    marginTop: 0,
  },
  primaryButtonText: {
    color: '#082F49',
    fontFamily: fonts.displaySemi,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 2.8,
    textTransform: 'uppercase',
  },
  dangerButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderWidth: 1,
    borderColor: 'rgba(252, 165, 165, 0.62)',
    borderRadius: 13,
    backgroundColor: 'rgba(127, 29, 29, 0.38)',
    paddingHorizontal: 14,
  },
  dangerButtonText: {
    color: '#FECACA',
    fontFamily: fonts.displaySemi,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  disabledButton: {
    opacity: 0.45,
  },
  buttonPressed: {
    opacity: 0.72,
    transform: [{ scale: 0.99 }],
  },
  bracketLabel: {
    color: '#C8F2FF',
    fontFamily: fonts.monoBold,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.8,
    textTransform: 'uppercase',
  },
  bracketLabelDanger: {
    color: '#FF5C72',
  },
  identityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 16,
  },
  idText: {
    color: 'rgba(219, 243, 255, 0.48)',
    fontFamily: fonts.monoRegular,
    fontSize: 9,
    fontWeight: '800',
  },
  identityBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  rankDiamondWrap: {
    width: 70,
    height: 70,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankDiamondOuter: {
    position: 'absolute',
    width: 54,
    height: 54,
    borderWidth: 2,
    borderColor: '#6BDBFF',
    backgroundColor: 'rgba(107, 219, 255, 0.22)',
    transform: [{ rotate: '45deg' }],
    shadowColor: '#6BDBFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 12,
  },
  rankDiamondInner: {
    position: 'absolute',
    width: 38,
    height: 38,
    borderWidth: 1,
    borderColor: 'rgba(200, 242, 255, 0.6)',
    transform: [{ rotate: '45deg' }],
  },
  rankDiamondText: {
    color: '#C8F2FF',
    fontFamily: fonts.displayBold,
    fontSize: 34,
    fontWeight: '900',
    textShadowColor: '#6BDBFF',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  identityNameBlock: {
    flex: 1,
    minWidth: 0,
  },
  identityLabel: {
    color: 'rgba(219, 243, 255, 0.5)',
    fontFamily: fonts.monoBold,
    fontSize: 10,
    fontWeight: '900',
  },
  identityName: {
    marginTop: 4,
    color: '#DBF3FF',
    fontFamily: fonts.displayBold,
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 1.3,
    textShadowColor: 'rgba(107, 219, 255, 0.75)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  identityTitle: {
    marginTop: 6,
    color: '#6BDBFF',
    fontFamily: fonts.monoBold,
    fontSize: 11,
    fontWeight: '800',
  },
  personaBadge: {
    color: '#FDE68A',
    fontFamily: fonts.displayBold,
    fontSize: 16,
    fontWeight: '900',
    textAlign: 'right',
  },
  heroTitle: {
    marginTop: 10,
    color: '#E0F2FE',
    fontFamily: fonts.displayBold,
    fontSize: 24,
    fontWeight: '900',
    lineHeight: 28,
  },
  goalList: {
    marginTop: 12,
    gap: 6,
  },
  levelBlock: {
    alignItems: 'flex-end',
  },
  levelNumber: {
    color: '#C8F2FF',
    fontFamily: fonts.displayBold,
    fontSize: 36,
    fontWeight: '900',
    textShadowColor: 'rgba(107, 219, 255, 0.85)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  directiveBlock: {
    gap: 7,
    marginTop: 12,
    marginBottom: 10,
  },
  directiveLine: {
    color: '#DBF3FF',
    fontFamily: fonts.monoRegular,
    fontSize: 11,
    lineHeight: 17,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(107, 219, 255, 0.13)',
    paddingVertical: 10,
  },
  statRowLast: {
    borderBottomWidth: 0,
  },
  statRowLabel: {
    color: 'rgba(219, 243, 255, 0.62)',
    fontFamily: fonts.monoSemi,
    fontSize: 11,
    fontWeight: '800',
  },
  statRowValue: {
    color: '#C8F2FF',
    fontFamily: fonts.displaySemi,
    fontSize: 22,
    fontWeight: '900',
    textShadowColor: 'rgba(107, 219, 255, 0.75)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 9,
  },
  statusHero: {
    borderWidth: 1,
    borderColor: 'rgba(191, 219, 254, 0.28)',
    borderRadius: 22,
    padding: 20,
  },
  heroKicker: {
    color: '#FBBF24',
    fontFamily: fonts.monoRegular,
    fontSize: 12,
    fontWeight: '900',
  },
  heroName: {
    marginTop: 8,
    color: '#F8FAFC',
    fontFamily: fonts.displayBold,
    fontSize: 36,
    fontWeight: '900',
  },
  heroFocus: {
    marginTop: 8,
    color: '#BFDBFE',
    fontFamily: fonts.monoRegular,
    fontSize: 14,
    lineHeight: 21,
  },
  heroMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 18,
  },
  metaChip: {
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.38)',
    borderRadius: 9,
    backgroundColor: 'rgba(14, 165, 233, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  metaChipText: {
    color: '#BAE6FD',
    fontFamily: fonts.monoRegular,
    fontSize: 11,
    fontWeight: '900',
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  sectionTitle: {
    color: '#E0F2FE',
    fontFamily: fonts.monoRegular,
    fontSize: 13,
    fontWeight: '900',
  },
  titleRule: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(125, 211, 252, 0.28)',
  },
  resourceBlock: {
    marginTop: 10,
    gap: 8,
  },
  resourceLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  resourceLabel: {
    color: 'rgba(219, 243, 255, 0.58)',
    fontFamily: fonts.monoBold,
    fontSize: 10,
    fontWeight: '900',
  },
  resourceValue: {
    color: '#DBF3FF',
    fontFamily: fonts.monoSemi,
    fontSize: 10,
    fontWeight: '900',
  },
  resourceMax: {
    color: 'rgba(219, 243, 255, 0.36)',
  },
  resourceTrack: {
    height: 13,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.3)',
    backgroundColor: 'rgba(0, 0, 0, 0.42)',
  },
  resourceFill: {
    height: '100%',
  },
  resourceSegments: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
  },
  resourceSegment: {
    flex: 1,
    borderRightWidth: 1,
    borderRightColor: 'rgba(1, 5, 9, 0.52)',
  },
  resourceSuffix: {
    color: 'rgba(219, 243, 255, 0.33)',
    fontFamily: fonts.monoBold,
    fontSize: 9,
    fontWeight: '800',
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statTile: {
    width: '48%',
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.22)',
    borderRadius: 14,
    backgroundColor: 'rgba(2, 6, 23, 0.44)',
    padding: 13,
  },
  statKey: {
    color: '#7DD3FC',
    fontFamily: fonts.monoRegular,
    fontSize: 12,
    fontWeight: '900',
  },
  statValue: {
    marginTop: 7,
    color: '#F8FAFC',
    fontFamily: fonts.monoRegular,
    fontSize: 28,
    fontWeight: '900',
  },
  statLabel: {
    color: '#93C5FD',
    fontFamily: fonts.monoRegular,
    fontSize: 11,
    fontWeight: '800',
  },
  traitRow: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(125, 211, 252, 0.16)',
    paddingVertical: 11,
  },
  traitTitle: {
    color: '#E0F2FE',
    fontFamily: fonts.monoRegular,
    fontSize: 13,
    fontWeight: '900',
  },
  traitBody: {
    marginTop: 4,
    color: '#93C5FD',
    fontFamily: fonts.monoRegular,
    fontSize: 12,
    lineHeight: 18,
  },
  questHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  questCycleTitle: {
    marginTop: 6,
    color: '#C8F2FF',
    fontFamily: fonts.displayBold,
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 1.1,
    textShadowColor: 'rgba(107, 219, 255, 0.75)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  timerBlock: {
    alignItems: 'flex-end',
  },
  timerText: {
    color: '#C8F2FF',
    fontFamily: fonts.displayBold,
    fontSize: 28,
    fontWeight: '900',
    textShadowColor: 'rgba(107, 219, 255, 0.75)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  timerWarn: {
    marginTop: 4,
    color: '#FFA53A',
    fontFamily: fonts.monoBold,
    fontSize: 9,
    fontWeight: '900',
  },
  stripeDivider: {
    height: 8,
    flexDirection: 'row',
    overflow: 'hidden',
    marginVertical: 12,
    opacity: 0.58,
  },
  stripeMark: {
    width: 4,
    height: 16,
    marginRight: 5,
    backgroundColor: 'rgba(107, 219, 255, 0.34)',
    transform: [{ rotate: '35deg' }],
  },
  questProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  questProgressLabel: {
    color: 'rgba(219, 243, 255, 0.55)',
    fontFamily: fonts.monoBold,
    fontSize: 10,
    fontWeight: '900',
  },
  questProgressTrack: {
    flex: 1,
    height: 9,
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.3)',
    backgroundColor: 'rgba(0, 0, 0, 0.42)',
  },
  questProgressFill: {
    height: '100%',
    backgroundColor: '#6BDBFF',
  },
  questProgressCount: {
    color: '#C8F2FF',
    fontFamily: fonts.displayBold,
    fontSize: 14,
    fontWeight: '900',
  },
  regenRow: {
    alignItems: 'flex-end',
    marginTop: 12,
  },
  smallButton: {
    borderWidth: 1,
    borderColor: '#38BDF8',
    borderRadius: 0,
    paddingHorizontal: 11,
    paddingVertical: 10,
  },
  smallButtonText: {
    color: '#BAE6FD',
    fontFamily: fonts.monoRegular,
    fontSize: 11,
    fontWeight: '900',
  },
  objectivesPanelInner: {
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  questList: {
    marginTop: 8,
  },
  questRow: {
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(107, 219, 255, 0.12)',
  },
  questRowDone: {
    opacity: 0.72,
  },
  questTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  questCheckBox: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#6BDBFF',
    backgroundColor: 'rgba(107, 219, 255, 0.06)',
  },
  questCheckBoxDone: {
    backgroundColor: '#6BDBFF',
  },
  questCheckText: {
    color: '#02101F',
    fontFamily: fonts.monoRegular,
    fontSize: 13,
    fontWeight: '900',
  },
  questTitleBlock: {
    flex: 1,
    minWidth: 0,
  },
  questTitle: {
    color: '#DBF3FF',
    fontFamily: fonts.displayBold,
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  questMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 6,
  },
  questTarget: {
    flexShrink: 1,
    color: 'rgba(219, 243, 255, 0.48)',
    fontFamily: fonts.monoRegular,
    fontSize: 10,
    fontWeight: '400',
    lineHeight: 14,
  },
  questProgressText: {
    color: '#C8F2FF',
    fontFamily: fonts.monoBold,
    fontSize: 10,
    fontWeight: '900',
  },
  rewardBlock: {
    alignItems: 'flex-end',
    gap: 3,
    maxWidth: 78,
  },
  rewardMiniLabel: {
    color: 'rgba(219, 243, 255, 0.48)',
    fontFamily: fonts.monoBold,
    fontSize: 9,
    fontWeight: '900',
  },
  rewardMiniValue: {
    color: '#FFD24D',
    fontFamily: fonts.displayBold,
    fontSize: 12,
    fontWeight: '900',
  },
  rowFailButton: {
    marginTop: 7,
    borderWidth: 1,
    borderColor: 'rgba(255, 92, 114, 0.42)',
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  rowFailButtonDisabled: {
    opacity: 0.36,
  },
  rowFailText: {
    color: '#FF9AAC',
    fontFamily: fonts.monoRegular,
    fontSize: 8,
    fontWeight: '900',
  },
  hiddenObjectiveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  hiddenBox: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.32)',
    backgroundColor: 'rgba(107, 219, 255, 0.08)',
  },
  hiddenQuestion: {
    color: '#6BDBFF',
    fontFamily: fonts.displayBold,
    fontSize: 22,
    fontWeight: '900',
  },
  hiddenTitle: {
    color: '#C8F2FF',
    fontFamily: fonts.displayBold,
    fontSize: 13,
    fontWeight: '900',
  },
  hiddenCopy: {
    marginTop: 3,
    color: 'rgba(219, 243, 255, 0.5)',
    fontFamily: fonts.monoRegular,
    fontSize: 10,
    fontWeight: '400',
  },
  statTag: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#FBBF24',
    borderRadius: 10,
    backgroundColor: 'rgba(251, 191, 36, 0.1)',
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  statTagText: {
    color: '#FDE68A',
    fontFamily: fonts.monoRegular,
    fontSize: 12,
    fontWeight: '900',
  },
  questDetails: {
    gap: 9,
    marginTop: 15,
  },
  detailLine: {
    gap: 4,
  },
  detailLabel: {
    color: '#7DD3FC',
    fontFamily: fonts.monoRegular,
    fontSize: 10,
    fontWeight: '900',
  },
  detailValue: {
    color: '#CBD5E1',
    fontFamily: fonts.monoRegular,
    fontSize: 12,
    lineHeight: 17,
  },
  questActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  skillGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  skillPanelHeader: {
    paddingBottom: 14,
  },
  skillPanelBody: {
    paddingBottom: 2,
  },
  skillCard: {
    width: '48.3%',
    minHeight: 132,
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.3)',
    backgroundColor: 'rgba(107, 219, 255, 0.06)',
    padding: 12,
  },
  skillCardLocked: {
    opacity: 0.45,
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  skillIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  skillIconDiamond: {
    width: 14,
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#6BDBFF',
    backgroundColor: '#6BDBFF',
    transform: [{ rotate: '45deg' }],
  },
  skillIconDiamondLocked: {
    backgroundColor: 'transparent',
    opacity: 0.9,
  },
  skillIconText: {
    color: '#02101F',
    fontFamily: fonts.displayBold,
    fontSize: 10,
    fontWeight: '900',
    lineHeight: 11,
    transform: [{ rotate: '-45deg' }],
  },
  skillIconTextLocked: {
    color: '#6BDBFF',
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
  titleProgressTrack: {
    height: 4,
    marginTop: 8,
    backgroundColor: 'rgba(107, 219, 255, 0.12)',
    overflow: 'hidden',
  },
  titleProgressFill: {
    height: 4,
    backgroundColor: '#C4B5FD',
  },
  activeSkillList: {
    gap: 10,
  },
  activeSkillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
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
  activeSkillIconText: {
    color: '#C8F2FF',
    fontFamily: fonts.monoRegular,
    fontSize: 18,
    fontWeight: '900',
  },
  skillCostBlock: {
    alignItems: 'flex-end',
  },
  skillCost: {
    color: '#6BDBFF',
    fontFamily: fonts.monoBold,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.1,
  },
  skillCd: {
    marginTop: 3,
    color: 'rgba(219, 243, 255, 0.36)',
    fontFamily: fonts.monoRegular,
    fontSize: 9,
    fontWeight: '800',
  },
  titlePanelBody: {
    paddingBottom: 2,
  },
  equippedTitle: {
    marginTop: 12,
    color: '#C8F2FF',
    fontFamily: fonts.displayBold,
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1.2,
    textShadowColor: 'rgba(107, 219, 255, 0.75)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  equippedCopy: {
    marginTop: 10,
    color: 'rgba(219, 243, 255, 0.55)',
    fontFamily: fonts.monoRegular,
    fontSize: 10,
    fontWeight: '400',
    lineHeight: 17,
  },
  logPanelHeader: {
    paddingBottom: 12,
  },
  logList: {
    gap: 1,
  },
  logEntryRow: {
    flexDirection: 'row',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(107, 219, 255, 0.12)',
    borderStyle: 'dashed',
    paddingHorizontal: 6,
    paddingVertical: 9,
  },
  logEntryTime: {
    width: 56,
    color: 'rgba(219, 243, 255, 0.32)',
    fontFamily: fonts.monoRegular,
    fontSize: 9,
    fontWeight: '400',
  },
  logEntryText: {
    flex: 1,
    fontFamily: fonts.monoRegular,
    fontSize: 11,
    fontWeight: '400',
    lineHeight: 17,
  },
  simPanelInner: {
    paddingVertical: 2,
  },
  simDescription: {
    marginTop: 8,
    color: 'rgba(219, 243, 255, 0.55)',
    fontFamily: fonts.monoRegular,
    fontSize: 10,
    fontWeight: '400',
    lineHeight: 16,
  },
  simSingleButtonRow: {
    alignItems: 'flex-start',
    marginTop: 12,
    maxWidth: 210,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    maxHeight: '88%',
    backgroundColor: 'rgba(2, 10, 24, 0.98)',
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.38)',
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    overflow: 'hidden',
  },
  modalShell: {
    padding: 16,
    gap: 12,
    maxHeight: '100%',
    minHeight: 0,
  },
  modalScroll: {
    flexGrow: 0,
    flexShrink: 1,
    maxHeight: '100%',
  },
  modalScrollContent: {
    paddingBottom: 2,
  },
  modalFooter: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(107, 219, 255, 0.16)',
    paddingTop: 12,
  },
  modalTextButton: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.32)',
    backgroundColor: 'rgba(7, 24, 48, 0.7)',
  },
  modalTextButtonText: {
    color: '#BAE6FD',
    fontFamily: fonts.monoBold,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.8,
  },
  modalTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  closeButton: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.32)',
  },
  closeButtonText: {
    color: '#6BDBFF',
    fontFamily: fonts.monoBold,
    fontSize: 18,
    fontWeight: '900',
    lineHeight: 20,
  },
  modalTitle: {
    marginTop: 6,
    color: '#C8F2FF',
    fontFamily: fonts.displayBold,
    fontSize: 24,
    fontWeight: '900',
    textShadowColor: 'rgba(107, 219, 255, 0.75)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  questGateStamp: {
    marginTop: 10,
    color: '#38BDF8',
    fontFamily: fonts.monoBold,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
  },
  modalDesc: {
    marginTop: 8,
    color: 'rgba(219, 243, 255, 0.62)',
    fontFamily: fonts.monoRegular,
    fontSize: 11,
    fontWeight: '400',
    lineHeight: 18,
  },
  verifyBlock: {
    marginTop: 16,
    gap: 7,
  },
  verifyHeading: {
    color: 'rgba(219, 243, 255, 0.52)',
    fontFamily: fonts.monoBold,
    fontSize: 9,
    fontWeight: '900',
  },
  verifyLine: {
    color: '#C8F2FF',
    fontFamily: fonts.monoRegular,
    fontSize: 11,
    fontWeight: '400',
    lineHeight: 17,
  },
  rewardGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 16,
  },
  rewardCell: {
    width: '48%',
    minHeight: 72,
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.32)',
    backgroundColor: 'rgba(107, 219, 255, 0.06)',
    padding: 10,
    justifyContent: 'space-between',
  },
  rewardLabel: {
    color: 'rgba(219, 243, 255, 0.52)',
    fontFamily: fonts.monoBold,
    fontSize: 9,
    fontWeight: '900',
  },
  rewardValue: {
    marginTop: 4,
    fontFamily: fonts.displayBold,
    fontSize: 22,
    fontWeight: '900',
    textShadowColor: 'rgba(107, 219, 255, 0.75)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  scanningBlock: {
    gap: 10,
    alignItems: 'stretch',
  },
  scanningText: {
    textAlign: 'center',
    color: '#C8F2FF',
    fontFamily: fonts.monoBold,
    fontSize: 11,
    fontWeight: '900',
  },
  successText: {
    textAlign: 'center',
    color: '#5BFFA0',
    fontFamily: fonts.displayBold,
    fontSize: 18,
    fontWeight: '900',
    textShadowColor: 'rgba(91, 255, 160, 0.7)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  levelModal: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'stretch',
    gap: 16,
  },
  notificationRule: {
    textAlign: 'center',
    color: '#C8F2FF',
    fontFamily: fonts.monoBold,
    fontSize: 11,
    fontWeight: '900',
  },
  levelUpTitle: {
    textAlign: 'center',
    color: '#C8F2FF',
    fontFamily: fonts.displayBold,
    fontSize: 56,
    fontWeight: '900',
    textShadowColor: '#6BDBFF',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 22,
  },
  levelUpSubtitle: {
    textAlign: 'center',
    color: 'rgba(219, 243, 255, 0.62)',
    fontFamily: fonts.monoRegular,
    fontSize: 12,
    fontWeight: '900',
  },
  gainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(107, 219, 255, 0.16)',
    paddingVertical: 8,
  },
  gainValue: {
    color: '#5BFFA0',
    fontFamily: fonts.displayBold,
    fontSize: 15,
    fontWeight: '900',
  },
  unallocatedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: 'rgba(107, 219, 255, 0.32)',
    marginTop: 8,
    paddingTop: 10,
  },
  unallocatedLabel: {
    color: '#C8F2FF',
    fontFamily: fonts.monoBold,
    fontSize: 11,
    fontWeight: '900',
  },
  unallocatedValue: {
    color: '#FFD24D',
    fontFamily: fonts.displayBold,
    fontSize: 17,
    fontWeight: '900',
  },
  directiveModal: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'stretch',
    gap: 14,
  },
  directiveModalTitle: {
    textAlign: 'center',
    color: '#C4B5FD',
    fontFamily: fonts.displayBold,
    fontSize: 34,
    fontWeight: '900',
    textShadowColor: 'rgba(196, 181, 253, 0.75)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 18,
  },
  directiveModalMessage: {
    color: '#DBF3FF',
    fontFamily: fonts.monoRegular,
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 19,
  },
  directiveModalRow: {
    gap: 5,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(107, 219, 255, 0.16)',
  },
  directiveModalLabel: {
    color: '#BAE6FD',
    fontFamily: fonts.monoBold,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.4,
  },
  directiveModalDetail: {
    color: 'rgba(219, 243, 255, 0.72)',
    fontFamily: fonts.monoRegular,
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 18,
  },
  penaltyRule: {
    textAlign: 'center',
    color: '#FF5C72',
    fontFamily: fonts.monoBold,
    fontSize: 11,
    fontWeight: '900',
  },
  penaltyTitle: {
    textAlign: 'center',
    color: '#FF3A5C',
    fontFamily: fonts.displayBold,
    fontSize: 48,
    fontWeight: '900',
    textShadowColor: 'rgba(255, 58, 92, 0.8)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 18,
  },
  penaltySubtitle: {
    textAlign: 'center',
    color: 'rgba(255, 214, 220, 0.72)',
    fontFamily: fonts.monoRegular,
    fontSize: 11,
    fontWeight: '900',
  },
  penaltyIntro: {
    color: 'rgba(255, 214, 220, 0.86)',
    fontFamily: fonts.monoRegular,
    fontSize: 11,
    fontWeight: '400',
    lineHeight: 18,
  },
  penaltyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderLeftWidth: 2,
    borderLeftColor: '#FF3A5C',
    backgroundColor: 'rgba(255, 58, 92, 0.08)',
    marginTop: 10,
    padding: 10,
  },
  penaltyIcon: {
    color: '#FF3A5C',
    fontSize: 14,
  },
  penaltyRowLabel: {
    color: '#FFD6DC',
    fontFamily: fonts.displayBold,
    fontSize: 12,
    fontWeight: '900',
  },
  penaltyRowDetail: {
    marginTop: 3,
    color: 'rgba(255, 214, 220, 0.66)',
    fontFamily: fonts.monoRegular,
    fontSize: 10,
    fontWeight: '400',
  },
  penaltyFinal: {
    textAlign: 'center',
    color: 'rgba(255, 214, 220, 0.74)',
    fontFamily: fonts.monoRegular,
    fontSize: 11,
    fontWeight: '900',
  },
  bootScreen: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 200,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    padding: 24,
    backgroundColor: '#020A14',
  },
  bootTitle: {
    textAlign: 'center',
    color: '#C8F2FF',
    fontFamily: fonts.displayBold,
    fontSize: 38,
    fontWeight: '900',
    lineHeight: 42,
    textShadowColor: '#6BDBFF',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 18,
  },
  bootQuest: {
    color: 'rgba(219, 243, 255, 0.6)',
    fontFamily: fonts.monoRegular,
    fontSize: 12,
    fontWeight: '900',
  },
  bootAcceptModal: {
    width: '86%',
    maxWidth: 340,
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.74)',
    backgroundColor: 'rgba(2, 10, 24, 0.96)',
    padding: 18,
    gap: 10,
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.48,
    shadowRadius: 26,
  },
  bootModalLabel: {
    textAlign: 'center',
    color: '#38BDF8',
    fontFamily: fonts.monoBold,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
  },
  bootPrompt: {
    color: '#C8F2FF',
    fontFamily: fonts.monoBold,
    fontSize: 16,
    fontWeight: '900',
    textAlign: 'center',
    textShadowColor: 'rgba(107, 219, 255, 0.55)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  bootModalCopy: {
    color: 'rgba(219, 243, 255, 0.66)',
    fontFamily: fonts.monoRegular,
    fontSize: 11,
    lineHeight: 17,
    textAlign: 'center',
  },
  statusMetricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 12,
  },
  statusMetricTile: {
    width: '48%',
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.22)',
    backgroundColor: 'rgba(2, 6, 23, 0.42)',
    padding: 10,
  },
  authMessage: {
    color: '#FDE68A',
    fontFamily: fonts.monoRegular,
    fontSize: 10,
    fontWeight: '800',
    lineHeight: 16,
    marginBottom: 12,
    marginTop: 2,
  },
  authSwitchButton: {
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(107, 219, 255, 0.14)',
    marginTop: 14,
    paddingTop: 14,
  },
  authSwitchText: {
    color: '#7DD3FC',
    fontFamily: fonts.monoBold,
    fontSize: 11,
    fontWeight: '900',
  },
  systemNoticeBar: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(107, 219, 255, 0.18)',
    backgroundColor: 'rgba(14, 165, 233, 0.08)',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  systemNoticeText: {
    color: '#BAE6FD',
    fontFamily: fonts.monoBold,
    fontSize: 9,
    fontWeight: '900',
    lineHeight: 13,
  },
  accountActionRow: {
    flexDirection: 'row',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(107, 219, 255, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  accountActionButton: {
    flex: 1,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.22)',
    paddingVertical: 8,
  },
  accountActionText: {
    color: 'rgba(219, 243, 255, 0.62)',
    fontFamily: fonts.monoBold,
    fontSize: 9,
    fontWeight: '900',
  },
  allocationControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(107, 219, 255, 0.12)',
    paddingVertical: 9,
  },
  pointButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#6BDBFF',
    backgroundColor: 'rgba(107, 219, 255, 0.08)',
  },
  pointButtonText: {
    color: '#C8F2FF',
    fontFamily: fonts.displayBold,
    fontSize: 18,
    fontWeight: '900',
  },
  allocationValue: {
    minWidth: 20,
    textAlign: 'center',
    color: '#FFD24D',
    fontFamily: fonts.displayBold,
    fontSize: 16,
    fontWeight: '900',
  },
  skillSelectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.18)',
    backgroundColor: 'rgba(2, 6, 23, 0.38)',
    marginTop: 8,
    padding: 10,
  },
  skillSelectRowActive: {
    borderColor: '#FFD24D',
    backgroundColor: 'rgba(255, 210, 77, 0.1)',
  },
  floatNotice: {
    position: 'absolute',
    top: '38%',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 80,
  },
  floatNoticeText: {
    color: '#FFD24D',
    fontFamily: fonts.displayBold,
    fontSize: 24,
    fontWeight: '900',
    textShadowColor: 'rgba(255, 210, 77, 0.8)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
});
