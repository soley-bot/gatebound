import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  getSystemPersona,
  systemPersonas,
  type Profile,
  type SystemPersonaKey,
} from '../system';

type Props = {
  profile: Profile | null;
  email: string | null;
  isSupabaseConfigured: boolean;
  onUpdateProfile: (profile: Profile) => Promise<{ error: string | null }>;
  onSignOut: () => void;
  onResetLocal: () => void;
  onRequestPasswordReset: () => Promise<void>;
};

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

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.panel}>
      <CornerBrackets />
      <Text style={styles.bracketLabel}>{`[ ${title} ]`}</Text>
      <View style={styles.panelBody}>{children}</View>
    </View>
  );
}

function SettingsScreen({
  profile,
  email,
  isSupabaseConfigured,
  onUpdateProfile,
  onSignOut,
  onResetLocal,
  onRequestPasswordReset,
}: Props) {
  const [name, setName] = useState(profile?.name ?? '');
  const [focus, setFocus] = useState(profile?.focus ?? '');
  const initialGoals = profile?.goals ?? [];
  const [goal1, setGoal1] = useState(initialGoals[0] ?? '');
  const [goal2, setGoal2] = useState(initialGoals[1] ?? '');
  const [goal3, setGoal3] = useState(initialGoals[2] ?? '');
  const [systemPersona, setSystemPersona] = useState<SystemPersonaKey>(profile?.systemPersona ?? 'TACTICIAN');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [resetting, setResetting] = useState(false);

  async function handleSave() {
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(false);
    const goals = [goal1, goal2, goal3].map((g) => g.trim()).filter((g) => g.length > 0);
    const result = await onUpdateProfile({
      systemPersona,
      baseline: profile?.baseline ?? 'intermediate',
      pressureLevel: profile?.pressureLevel ?? 'standard',
      dailyMinutes: profile?.dailyMinutes ?? 60,
      proofStyle: profile?.proofStyle ?? 'mixed',
      name: name.trim(),
      focus: focus.trim(),
      goals,
    });
    setSaving(false);
    if (result.error) {
      setSaveError(result.error);
    } else {
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    }
  }

  async function handleResetPassword() {
    if (resetting || resetSent) return;
    setResetting(true);
    await onRequestPasswordReset();
    setResetting(false);
    setResetSent(true);
    setTimeout(() => setResetSent(false), 3000);
  }

  const selectedPersona = getSystemPersona(systemPersona);

  return (
    <ScrollView contentContainerStyle={styles.screenContent} showsVerticalScrollIndicator={false}>
      <Panel title="ACCOUNT">
        <Text style={styles.label}>EMAIL</Text>
        <View style={styles.readOnly}>
          <Text style={styles.readOnlyText}>{email ?? '—'}</Text>
        </View>
        <Pressable
          onPress={handleResetPassword}
          disabled={resetting || resetSent}
          style={({ pressed }) => [
            styles.primaryButton,
            (resetting || resetSent) && styles.disabledButton,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={styles.primaryButtonText}>
            {resetSent ? 'SENT' : resetting ? 'SENDING…' : 'RESET PASSWORD'}
          </Text>
        </Pressable>
        <Pressable
          onPress={onSignOut}
          style={({ pressed }) => [
            styles.dangerButton,
            styles.dangerSpacing,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={styles.dangerButtonText}>SIGN OUT</Text>
        </Pressable>
      </Panel>

      <Panel title="SYSTEM / PERSONALITY">
        <Text style={styles.body}>
          {selectedPersona.name.toUpperCase()} MODE / {selectedPersona.archetype}. {selectedPersona.tone}.
        </Text>
        <View style={styles.personaGrid}>
          {systemPersonas.map((persona) => {
            const selected = persona.key === systemPersona;
            return (
              <Pressable
                key={persona.key}
                onPress={() => setSystemPersona(persona.key)}
                style={[styles.personaTile, selected && styles.personaTileSelected]}
              >
                <Text style={[styles.personaName, selected && styles.personaNameSelected]}>{persona.name}</Text>
                <Text style={styles.personaDetail}>{persona.archetype}</Text>
              </Pressable>
            );
          })}
        </View>
      </Panel>

      <Panel title="PROFILE / EDIT">
        <Text style={styles.label}>NAME</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Enter your name"
          placeholderTextColor="rgba(186, 230, 253, 0.35)"
          style={styles.input}
        />
        <Text style={[styles.label, styles.labelSpaced]}>FOCUS</Text>
        <TextInput
          value={focus}
          onChangeText={setFocus}
          placeholder="Your current focus"
          placeholderTextColor="rgba(186, 230, 253, 0.35)"
          style={styles.input}
        />
        <Text style={[styles.label, styles.labelSpaced]}>GOAL 01</Text>
        <TextInput
          value={goal1}
          onChangeText={setGoal1}
          placeholder="Primary goal"
          placeholderTextColor="rgba(186, 230, 253, 0.35)"
          style={styles.input}
        />
        <Text style={[styles.label, styles.labelSpaced]}>GOAL 02</Text>
        <TextInput
          value={goal2}
          onChangeText={setGoal2}
          placeholder="Secondary goal"
          placeholderTextColor="rgba(186, 230, 253, 0.35)"
          style={styles.input}
        />
        <Text style={[styles.label, styles.labelSpaced]}>GOAL 03</Text>
        <TextInput
          value={goal3}
          onChangeText={setGoal3}
          placeholder="Tertiary goal"
          placeholderTextColor="rgba(186, 230, 253, 0.35)"
          style={styles.input}
        />
        <Pressable
          onPress={handleSave}
          disabled={saving}
          style={({ pressed }) => [
            styles.primaryButton,
            saving && styles.disabledButton,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={styles.primaryButtonText}>{saving ? 'SAVING…' : 'SAVE PROFILE'}</Text>
        </Pressable>
        {saveError ? <Text style={styles.errorText}>{saveError}</Text> : null}
        {saveSuccess ? <Text style={styles.successText}>PROFILE SAVED</Text> : null}
      </Panel>

      <Panel title="LOCAL CACHE">
        <Text style={styles.body}>
          The System stores your profile, daily quests, stats, and progress locally on this
          device for offline access. Resetting will clear cached data; remote data on the
          backend is unaffected.
        </Text>
        <Pressable
          onPress={onResetLocal}
          style={({ pressed }) => [
            styles.dangerButton,
            styles.dangerSpacing,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={styles.dangerButtonText}>RESET LOCAL CACHE</Text>
        </Pressable>
      </Panel>

      <Panel title="ABOUT">
        <Text style={styles.aboutPrimary}>THE SYSTEM / PRIVATE BETA</Text>
        <Text style={styles.aboutLine}>v0.1.0</Text>
        <Text style={styles.aboutLine}>
          {`Backend: ${isSupabaseConfigured ? 'Supabase' : 'Local-only'}`}
        </Text>
      </Panel>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screenContent: {
    paddingBottom: 116,
    gap: 12,
  },
  panel: {
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.34)',
    borderRadius: 0,
    backgroundColor: 'rgba(7, 24, 48, 0.84)',
    padding: 16,
    shadowColor: '#6BDBFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
  },
  panelBody: {
    marginTop: 12,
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
    fontFamily: 'ChakraPetch_700Bold',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.8,
    textTransform: 'uppercase',
  },
  label: {
    color: '#BAE6FD',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  labelSpaced: {
    marginTop: 14,
  },
  body: {
    color: '#DBF3FF',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 12,
    lineHeight: 19,
    opacity: 0.78,
  },
  personaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  personaTile: {
    width: '48%',
    minHeight: 66,
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.22)',
    backgroundColor: 'rgba(2, 6, 23, 0.46)',
    padding: 10,
    justifyContent: 'space-between',
  },
  personaTileSelected: {
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(56, 189, 248, 0.17)',
  },
  personaName: {
    color: '#DBF3FF',
    fontFamily: 'ChakraPetch_700Bold',
    fontSize: 13,
    fontWeight: '900',
  },
  personaNameSelected: {
    color: '#F8FAFC',
    textShadowColor: 'rgba(107, 219, 255, 0.55)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  personaDetail: {
    color: 'rgba(186, 230, 253, 0.58)',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 10,
    lineHeight: 14,
  },
  readOnly: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.22)',
    backgroundColor: 'rgba(2, 6, 23, 0.6)',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  readOnlyText: {
    color: '#DBF3FF',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 13,
  },
  input: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.32)',
    borderRadius: 0,
    backgroundColor: 'rgba(2, 6, 23, 0.72)',
    color: '#DBF3FF',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  primaryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
    marginTop: 16,
    borderRadius: 0,
    backgroundColor: '#38BDF8',
    paddingHorizontal: 14,
  },
  primaryButtonText: {
    color: '#082F49',
    fontFamily: 'ChakraPetch_700Bold',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2.4,
    textTransform: 'uppercase',
  },
  dangerButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
    borderWidth: 1,
    borderColor: 'rgba(252, 165, 165, 0.62)',
    borderRadius: 0,
    backgroundColor: 'rgba(127, 29, 29, 0.38)',
    paddingHorizontal: 14,
  },
  dangerSpacing: {
    marginTop: 12,
  },
  dangerButtonText: {
    color: '#FECACA',
    fontFamily: 'ChakraPetch_700Bold',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  disabledButton: {
    opacity: 0.45,
  },
  buttonPressed: {
    opacity: 0.72,
    transform: [{ scale: 0.99 }],
  },
  errorText: {
    marginTop: 12,
    color: '#FF5C72',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    letterSpacing: 0.8,
  },
  successText: {
    marginTop: 12,
    color: '#5BFFA0',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    letterSpacing: 0.8,
  },
  aboutPrimary: {
    color: '#DBF3FF',
    fontFamily: 'ChakraPetch_700Bold',
    fontSize: 14,
    letterSpacing: 2,
  },
  aboutLine: {
    marginTop: 8,
    color: '#BAE6FD',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 12,
  },
});

export default SettingsScreen;
