import { Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';

import {
  getSystemPersona,
  systemPersonas,
  type SystemPersonaKey,
} from '../../system';
import { Panel } from './Panel';
import { styles } from './styles';

const placeholderTextColor = 'rgba(186, 230, 253, 0.35)';

type FieldProps = Pick<
  TextInputProps,
  'autoCapitalize' | 'keyboardType' | 'secureTextEntry'
> & {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  spaced?: boolean;
};

function SettingsField({
  label,
  value,
  onChangeText,
  placeholder,
  spaced,
  autoCapitalize,
  keyboardType,
  secureTextEntry,
}: FieldProps) {
  return (
    <>
      <Text style={[styles.label, spaced && styles.labelSpaced]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
        secureTextEntry={secureTextEntry}
        placeholder={placeholder}
        placeholderTextColor={placeholderTextColor}
        style={styles.input}
      />
    </>
  );
}

type AccountPanelProps = {
  email: string | null;
  isSupabaseConfigured: boolean;
  authEmail: string;
  authPassword: string;
  authBusy: boolean;
  authMessage: string | null;
  authError: string | null;
  resetSent: boolean;
  resetting: boolean;
  onAuthEmailChange: (value: string) => void;
  onAuthPasswordChange: (value: string) => void;
  onCloudAuth: (mode: 'sign-in' | 'sign-up') => void;
  onResetPassword: () => void;
  onSignOut: () => void;
};

export function AccountPanel({
  email,
  isSupabaseConfigured,
  authEmail,
  authPassword,
  authBusy,
  authMessage,
  authError,
  resetSent,
  resetting,
  onAuthEmailChange,
  onAuthPasswordChange,
  onCloudAuth,
  onResetPassword,
  onSignOut,
}: AccountPanelProps) {
  return (
    <Panel title="ACCOUNT">
      {email ? (
        <>
          <Text style={styles.label}>EMAIL</Text>
          <View style={styles.readOnly}>
            <Text style={styles.readOnlyText}>{email}</Text>
          </View>
          <Pressable
            onPress={onResetPassword}
            disabled={resetting || resetSent}
            style={({ pressed }) => [
              styles.primaryButton,
              (resetting || resetSent) && styles.disabledButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.primaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
              {resetSent ? 'SENT' : resetting ? 'SENDING...' : 'RESET PASSWORD'}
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
            <Text style={styles.dangerButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
              SIGN OUT
            </Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={styles.body}>
            Local progress stays on this device. Sign in only when you want to upload a backup.
          </Text>
          <SettingsField
            label="EMAIL"
            value={authEmail}
            onChangeText={onAuthEmailChange}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="you@example.com"
            spaced
          />
          <SettingsField
            label="PASSWORD"
            value={authPassword}
            onChangeText={onAuthPasswordChange}
            secureTextEntry
            placeholder="6+ characters"
            spaced
          />
          <View style={styles.authActionRow}>
            <Pressable
              onPress={() => onCloudAuth('sign-in')}
              disabled={authBusy || !isSupabaseConfigured}
              style={({ pressed }) => [
                styles.splitButton,
                (authBusy || !isSupabaseConfigured) && styles.disabledButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.primaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.62}>
                {authBusy ? 'WAIT' : 'SIGN IN'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => onCloudAuth('sign-up')}
              disabled={authBusy || !isSupabaseConfigured}
              style={({ pressed }) => [
                styles.splitButtonAlt,
                (authBusy || !isSupabaseConfigured) && styles.disabledButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.secondaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.62}>
                CREATE
              </Text>
            </Pressable>
          </View>
          {authError ? <Text style={styles.errorText}>{authError}</Text> : null}
          {authMessage ? <Text style={styles.successText}>{authMessage}</Text> : null}
        </>
      )}
    </Panel>
  );
}

type PersonaPanelProps = {
  systemPersona: SystemPersonaKey;
  onSystemPersonaChange: (persona: SystemPersonaKey) => void;
};

export function PersonaPanel({ systemPersona, onSystemPersonaChange }: PersonaPanelProps) {
  const selectedPersona = getSystemPersona(systemPersona);

  return (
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
              onPress={() => onSystemPersonaChange(persona.key)}
              style={[styles.personaTile, selected && styles.personaTileSelected]}
            >
              <Text style={[styles.personaName, selected && styles.personaNameSelected]}>{persona.name}</Text>
              <Text style={styles.personaDetail}>{persona.archetype}</Text>
            </Pressable>
          );
        })}
      </View>
    </Panel>
  );
}

type ProfileEditPanelProps = {
  name: string;
  focus: string;
  goal1: string;
  goal2: string;
  goal3: string;
  saving: boolean;
  saveError: string | null;
  saveSuccess: boolean;
  onNameChange: (value: string) => void;
  onFocusChange: (value: string) => void;
  onGoal1Change: (value: string) => void;
  onGoal2Change: (value: string) => void;
  onGoal3Change: (value: string) => void;
  onSave: () => void;
};

export function ProfileEditPanel({
  name,
  focus,
  goal1,
  goal2,
  goal3,
  saving,
  saveError,
  saveSuccess,
  onNameChange,
  onFocusChange,
  onGoal1Change,
  onGoal2Change,
  onGoal3Change,
  onSave,
}: ProfileEditPanelProps) {
  return (
    <Panel title="PROFILE / EDIT">
      <SettingsField
        label="NAME"
        value={name}
        onChangeText={onNameChange}
        placeholder="Enter your name"
      />
      <SettingsField
        label="FOCUS"
        value={focus}
        onChangeText={onFocusChange}
        placeholder="Your current focus"
        spaced
      />
      <SettingsField
        label="GOAL 01"
        value={goal1}
        onChangeText={onGoal1Change}
        placeholder="Primary goal"
        spaced
      />
      <SettingsField
        label="GOAL 02"
        value={goal2}
        onChangeText={onGoal2Change}
        placeholder="Secondary goal"
        spaced
      />
      <SettingsField
        label="GOAL 03"
        value={goal3}
        onChangeText={onGoal3Change}
        placeholder="Tertiary goal"
        spaced
      />
      <Pressable
        onPress={onSave}
        disabled={saving}
        style={({ pressed }) => [
          styles.primaryButton,
          saving && styles.disabledButton,
          pressed && styles.buttonPressed,
        ]}
      >
        <Text
          style={styles.primaryButtonText}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.68}
        >
          {saving ? 'SAVINGâ€¦' : 'SAVE PROFILE'}
        </Text>
      </Pressable>
      {saveError ? <Text style={styles.errorText}>{saveError}</Text> : null}
      {saveSuccess ? <Text style={styles.successText}>PROFILE SAVED</Text> : null}
    </Panel>
  );
}

type LocalCachePanelProps = {
  email: string | null;
  syncing: boolean;
  syncError: string | null;
  syncMessage: string | null;
  onCloudBackup: () => void;
  onResetLocal: () => void;
};

export function LocalCachePanel({
  email,
  syncing,
  syncError,
  syncMessage,
  onCloudBackup,
  onResetLocal,
}: LocalCachePanelProps) {
  return (
    <Panel title="LOCAL CACHE">
      <Text style={styles.body}>
        The System stores your profile, daily quests, stats, and progress locally on this
        device for offline access. Cloud sync is manual, so normal gameplay does not push
        every stat, quest, or skill change to the database.
      </Text>
      <Pressable
        onPress={onCloudBackup}
        disabled={syncing || !email}
        style={({ pressed }) => [
          styles.primaryButton,
          (syncing || !email) && styles.disabledButton,
          pressed && styles.buttonPressed,
        ]}
      >
        <Text
          style={styles.primaryButtonText}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.62}
        >
          {syncing ? 'UPLOADINGâ€¦' : email ? 'UPLOAD LOCAL STATE' : 'SIGN IN TO SYNC'}
        </Text>
      </Pressable>
      {syncError ? <Text style={styles.errorText}>{syncError}</Text> : null}
      {syncMessage ? <Text style={styles.successText}>{syncMessage}</Text> : null}
      <Pressable
        onPress={onResetLocal}
        style={({ pressed }) => [
          styles.dangerButton,
          styles.dangerSpacing,
          pressed && styles.buttonPressed,
        ]}
      >
        <Text
          style={styles.dangerButtonText}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.62}
        >
          RESET LOCAL CACHE
        </Text>
      </Pressable>
    </Panel>
  );
}

export function AboutPanel({ isSupabaseConfigured }: { isSupabaseConfigured: boolean }) {
  return (
    <Panel title="ABOUT">
      <Text style={styles.aboutPrimary}>THE SYSTEM / PRIVATE BETA</Text>
      <Text style={styles.aboutLine}>v0.1.0</Text>
      <Text style={styles.aboutLine}>
        {`Backend: ${isSupabaseConfigured ? 'Supabase' : 'Local-only'}`}
      </Text>
    </Panel>
  );
}
