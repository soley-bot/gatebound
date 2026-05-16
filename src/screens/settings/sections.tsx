import { useState } from 'react';
import { Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';

import {
  getSystemPersona,
  systemPersonas,
  type SystemPersonaKey,
} from '../../system';
import type { ReminderPreference } from '../../storage';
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
  syncing: boolean;
  syncError: string | null;
  syncMessage: string | null;
  onCloudBackup: () => void;
  onResetLocal: () => void;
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
  syncing,
  syncError,
  syncMessage,
  onCloudBackup,
  onResetLocal,
}: AccountPanelProps) {
  return (
    <Panel title="ACCOUNT / BACKUP">
      {email ? (
        <>
          <Text style={styles.label}>EMAIL</Text>
          <View style={styles.readOnly}>
            <Text style={styles.readOnlyText}>{email}</Text>
          </View>
          <View style={styles.authActionRow}>
            <Pressable
              onPress={onResetPassword}
              disabled={resetting || resetSent}
              style={({ pressed }) => [
                styles.splitButton,
                (resetting || resetSent) && styles.disabledButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.primaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.62}>
                {resetSent ? 'SENT' : resetting ? 'SENDING...' : 'RESET PASS'}
              </Text>
            </Pressable>
            <Pressable
              onPress={onSignOut}
              style={({ pressed }) => [
                styles.splitButtonAlt,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.secondaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.62}>
                SIGN OUT
              </Text>
            </Pressable>
          </View>
        </>
      ) : (
        <>
          <Text style={styles.body}>
            Your progress stays on this phone. Sign in only when you want a cloud backup.
          </Text>
          {!isSupabaseConfigured ? (
            <Text style={styles.errorText}>CLOUD BACKUP IS NOT AVAILABLE IN THIS BUILD</Text>
          ) : null}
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
              disabled={authBusy}
              style={({ pressed }) => [
                styles.splitButton,
                authBusy && styles.disabledButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.primaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.62}>
                {authBusy ? 'WAIT' : 'SIGN IN'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => onCloudAuth('sign-up')}
              disabled={authBusy}
              style={({ pressed }) => [
                styles.splitButtonAlt,
                authBusy && styles.disabledButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.secondaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.62}>
                CREATE
              </Text>
            </Pressable>
          </View>
        </>
      )}
      <View style={styles.cacheActionRow}>
        <Pressable
          onPress={onCloudBackup}
          disabled={syncing}
          style={({ pressed }) => [
            styles.cacheButton,
            syncing && styles.disabledButton,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text
            style={styles.secondaryButtonText}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.62}
          >
            {syncing ? 'UPLOADING...' : email ? 'BACK UP TO CLOUD' : 'SIGN IN TO BACK UP'}
          </Text>
        </Pressable>
        <Pressable
          onPress={onResetLocal}
          style={({ pressed }) => [
            styles.cacheDangerButton,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text
            style={styles.dangerButtonText}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.62}
          >
            RESET
          </Text>
        </Pressable>
      </View>
      {authError ? <Text style={styles.errorText}>{authError}</Text> : null}
      {authMessage ? <Text style={styles.successText}>{authMessage}</Text> : null}
      {syncError ? <Text style={styles.errorText}>{syncError}</Text> : null}
      {syncMessage ? <Text style={styles.successText}>{syncMessage}</Text> : null}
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
      <View style={styles.selectedPersonaRow}>
        <Text style={styles.selectedPersonaName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
          {selectedPersona.name}
        </Text>
        <Text style={styles.selectedPersonaTone} numberOfLines={1}>{selectedPersona.tone}</Text>
      </View>
      <View style={styles.personaGrid}>
        {systemPersonas.map((persona) => {
          const selected = persona.key === systemPersona;
          return (
            <Pressable
              key={persona.key}
              onPress={() => onSystemPersonaChange(persona.key)}
              style={[styles.personaTile, selected && styles.personaTileSelected]}
            >
              <Text style={[styles.personaName, selected && styles.personaNameSelected]} numberOfLines={1}>
                {persona.name}
              </Text>
              <Text style={styles.personaDetail} numberOfLines={1}>{persona.archetype}</Text>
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
  const [showGoals, setShowGoals] = useState(false);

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
      <View style={styles.goalHeaderRow}>
        <Text style={styles.label}>GOALS</Text>
        <Pressable
          onPress={() => setShowGoals((value) => !value)}
          style={({ pressed }) => [styles.goalToggle, pressed && styles.buttonPressed]}
        >
          <Text style={styles.goalToggleText}>{showGoals ? 'HIDE' : 'EDIT GOALS'}</Text>
        </Pressable>
      </View>
      {showGoals ? (
        <>
          <SettingsField
            label="MAIN"
            value={goal1}
            onChangeText={onGoal1Change}
            placeholder="Primary goal"
          />
          <SettingsField
            label="SECOND"
            value={goal2}
            onChangeText={onGoal2Change}
            placeholder="Secondary goal"
            spaced
          />
          <SettingsField
            label="THIRD"
            value={goal3}
            onChangeText={onGoal3Change}
            placeholder="Optional third goal"
            spaced
          />
        </>
      ) : (
        <Text style={styles.goalSummary} numberOfLines={2}>
          {[goal1, goal2, goal3].filter(Boolean).join(' / ') || 'No goals added yet.'}
        </Text>
      )}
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
          {saving ? 'SAVING...' : 'SAVE PROFILE'}
        </Text>
      </Pressable>
      {saveError ? <Text style={styles.errorText}>{saveError}</Text> : null}
      {saveSuccess ? <Text style={styles.successText}>PROFILE SAVED</Text> : null}
    </Panel>
  );
}

type NotificationsPanelProps = {
  busy: boolean;
  message: string | null;
  error: string | null;
  preference: ReminderPreference;
  onTimeChange: (deltaHour: number) => void;
  onEnable: () => void;
  onDisable: () => void;
};

export function NotificationsPanel({
  busy,
  message,
  error,
  preference,
  onTimeChange,
  onEnable,
  onDisable,
}: NotificationsPanelProps) {
  const timeLabel = formatReminderTime(preference);

  return (
    <Panel title="PHONE / REMINDERS">
      <Text style={styles.body}>
        Choose when the Gate calls you back. It only reminds you to open Gatebound and clear one quest.
      </Text>
      <View style={styles.reminderTimeRow}>
        <View style={styles.reminderTimeCopy}>
          <Text style={styles.label}>GATE TIME</Text>
          <Text style={styles.reminderTimeValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
            {timeLabel}
          </Text>
          <Text style={styles.reminderStatus}>{preference.enabled ? 'REMINDER ON' : 'REMINDER OFF'}</Text>
        </View>
        <View style={styles.reminderStepper}>
          <Pressable
            onPress={() => onTimeChange(-1)}
            disabled={busy}
            style={({ pressed }) => [
              styles.timeButton,
              busy && styles.disabledButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.secondaryButtonText}>-1H</Text>
          </Pressable>
          <Pressable
            onPress={() => onTimeChange(1)}
            disabled={busy}
            style={({ pressed }) => [
              styles.timeButton,
              busy && styles.disabledButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.secondaryButtonText}>+1H</Text>
          </Pressable>
        </View>
      </View>
      <View style={styles.authActionRow}>
        <Pressable
          onPress={onEnable}
          disabled={busy}
          style={({ pressed }) => [
            styles.splitButton,
            busy && styles.disabledButton,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={styles.primaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.62}>
            {busy ? 'WAIT' : 'ENABLE'}
          </Text>
        </Pressable>
        <Pressable
          onPress={onDisable}
          disabled={busy}
          style={({ pressed }) => [
            styles.splitButtonAlt,
            busy && styles.disabledButton,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={styles.secondaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.62}>
            TURN OFF
          </Text>
        </Pressable>
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      {message ? <Text style={styles.successText}>{message}</Text> : null}
    </Panel>
  );
}

function formatReminderTime(preference: ReminderPreference) {
  const hour12 = preference.hour % 12 || 12;
  const suffix = preference.hour >= 12 ? 'PM' : 'AM';
  return `${hour12}:${String(preference.minute).padStart(2, '0')} ${suffix}`;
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
        The app stores your profile, daily quests, stats, and progress on this device.
        Cloud backup is manual, so normal gameplay does not upload every change.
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
          {syncing ? 'UPLOADING...' : email ? 'BACK UP TO CLOUD' : 'SIGN IN TO BACK UP'}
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
    <Panel title="ABOUT / GATEBOUND">
      <Text style={styles.aboutPrimary}>GATEBOUND / PRIVATE BETA</Text>
      <Text style={styles.aboutLine}>The System is the in-world guide inside Gatebound.</Text>
      <Text style={styles.aboutLine}>App version 1.0.0</Text>
      <Text style={styles.aboutLine}>
        {`Mode: ${isSupabaseConfigured ? 'Local-first with cloud backup' : 'Local-only'}`}
      </Text>
      <Text style={styles.aboutLine}>
        Progress stays on this phone until you sign in and sync.
      </Text>
    </Panel>
  );
}
