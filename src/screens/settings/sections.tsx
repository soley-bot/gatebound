import { useState } from 'react';
import { Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';

import {
  getSystemPersona,
  type ProofStyle,
  type PressureLevel,
  systemPersonas,
  type SystemPersonaKey,
} from '../../system';
import type { SettingsAccess } from '../../settingsAccess';
import type { AiAllowedUser } from '../../backend';
import {
  formatReminderTime,
  getReminderCapabilityCopy,
  type PhoneCapabilityModel,
} from '../../phoneCapabilities';
import type { ReminderPreference } from '../../storage';
import {
  startupAccessCopy,
  type StartupAccessKey,
  type StartupAccessStatus,
} from '../../startupPermissions';
import { Panel } from './Panel';
import { styles } from './styles';
import { getSystemTheme } from '../../systemTheme';

const placeholderTextColor = 'rgba(186, 230, 253, 0.35)';

type Option<T extends string> = {
  value: T;
  label: string;
  detail: string;
};

const pressureOptions: Option<PressureLevel>[] = [
  { value: 'low', label: 'Low', detail: 'Gentler quest pressure' },
  { value: 'standard', label: 'Standard', detail: 'Balanced pressure' },
  { value: 'hard', label: 'Hard', detail: 'Stricter quest pressure' },
];

const proofStyleOptions: Option<ProofStyle>[] = [
  { value: 'note', label: 'Note', detail: 'Written proof first' },
  { value: 'photo', label: 'Photo', detail: 'Visual proof first' },
  { value: 'timer', label: 'Timer', detail: 'Time proof first' },
  { value: 'mixed', label: 'Mixed', detail: 'Flexible proof' },
];

const allowlistRoleOptions: Option<AiAllowedUser['role']>[] = [
  { value: 'tester', label: 'Tester', detail: 'System access only' },
  { value: 'developer', label: 'Developer', detail: 'System and dev settings' },
  { value: 'admin', label: 'Admin', detail: 'Can manage access' },
];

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

export function SettingsAccessPanel({
  access,
  email,
  isSupabaseConfigured,
}: {
  access: SettingsAccess;
  email: string | null;
  isSupabaseConfigured: boolean;
}) {
  return (
    <Panel title="SETTINGS / MODE">
      <View style={styles.modeHeaderRow}>
        <View style={styles.modeCopy}>
          <Text style={styles.modeTitle}>{access.label}</Text>
          <Text style={styles.body}>{access.description}</Text>
        </View>
        <View style={[styles.modeBadge, access.isDeveloperMode && styles.modeBadgeDeveloper]}>
          <Text style={styles.modeBadgeText}>{access.mode.toUpperCase()}</Text>
        </View>
      </View>
      <View style={styles.modeStatusGrid}>
        <StatusPill label="Account" value={email ? 'Signed in' : 'Local only'} />
        <StatusPill label="Cloud" value={isSupabaseConfigured ? 'Ready' : 'Off'} />
        <StatusPill label="System" value={access.isDeveloperMode ? 'Remote ready' : 'Local only'} />
      </View>
    </Panel>
  );
}

function StatusPill({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statusPill}>
      <Text style={styles.statusPillLabel}>{label}</Text>
      <Text style={styles.statusPillValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

type AccountPanelProps = {
  email: string | null;
  isSupabaseConfigured: boolean;
  isDeveloperMode: boolean;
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
  isDeveloperMode,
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
          {!isDeveloperMode ? (
            <Text style={styles.body}>
              This account is in player mode. Progress uses cloud state while signed in.
            </Text>
          ) : null}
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
            Your progress stays on this phone. Sign in if you are using an approved beta account.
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
      {isDeveloperMode ? (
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
      ) : null}
      {authError ? <Text style={styles.errorText}>{authError}</Text> : null}
      {authMessage ? <Text style={styles.successText}>{authMessage}</Text> : null}
      {syncError ? <Text style={styles.errorText}>{syncError}</Text> : null}
      {syncMessage ? <Text style={styles.successText}>{syncMessage}</Text> : null}
    </Panel>
  );
}

type PersonaPanelProps = {
  systemPersona: SystemPersonaKey;
  saving: boolean;
  saveError: string | null;
  saveSuccess: boolean;
  onSystemPersonaChange: (persona: SystemPersonaKey) => void;
  onSave: () => void;
};

export function PersonaPanel({
  systemPersona,
  saving,
  saveError,
  saveSuccess,
  onSystemPersonaChange,
  onSave,
}: PersonaPanelProps) {
  const selectedPersona = getSystemPersona(systemPersona);
  const selectedTheme = getSystemTheme(systemPersona);

  return (
    <Panel title={`${selectedTheme.surfaceNoun.toUpperCase()} / PERSONALITY`}>
      <View
        style={[
          styles.selectedPersonaRow,
          {
            borderColor: selectedTheme.accentGlow,
            backgroundColor: selectedTheme.surface,
          },
        ]}
      >
        <Text
          style={[
            styles.selectedPersonaName,
            {
              color: selectedTheme.text,
              textShadowColor: selectedTheme.accentGlow,
            },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.72}
        >
          {selectedPersona.name}
        </Text>
        <Text style={[styles.selectedPersonaTone, { color: selectedTheme.textMuted }]} numberOfLines={1}>
          {selectedTheme.label}
        </Text>
      </View>
      <View style={styles.personaGrid}>
        {systemPersonas.map((persona) => {
          const selected = persona.key === systemPersona;
          const theme = getSystemTheme(persona.key);
          return (
            <Pressable
              key={persona.key}
              onPress={() => onSystemPersonaChange(persona.key)}
              accessibilityRole="button"
              accessibilityLabel={`Select ${persona.name} System theme`}
              accessibilityState={{ selected }}
              style={[
                styles.personaTile,
                {
                  borderColor: selected ? theme.accentGlow : theme.accentSoft,
                  backgroundColor: selected ? theme.accentSoft : theme.surface,
                },
              ]}
            >
              <Text
                style={[
                  styles.personaName,
                  {
                    color: selected ? theme.text : theme.textMuted,
                    textShadowColor: selected ? theme.accentGlow : 'transparent',
                  },
                ]}
                numberOfLines={1}
              >
                {persona.name}
              </Text>
              <Text style={[styles.personaDetail, { color: theme.accent }]} numberOfLines={1}>
                {theme.alignment}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <SaveProfileAction
        label={saving ? 'SAVING THEME...' : 'SAVE THEME'}
        saving={saving}
        saveError={saveError}
        saveSuccess={saveSuccess}
        successLabel="THEME SAVED"
        onSave={onSave}
      />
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
      <SaveProfileAction
        label={saving ? 'SAVING...' : 'SAVE PROFILE'}
        saving={saving}
        saveError={saveError}
        saveSuccess={saveSuccess}
        successLabel="PROFILE SAVED"
        onSave={onSave}
      />
    </Panel>
  );
}

type PhoneAccessPanelProps = {
  statuses: Record<StartupAccessKey, StartupAccessStatus>;
  message: string | null;
  error: string | null;
  onRequest: (key: StartupAccessKey) => void;
  onOpenSettings: () => void;
};

export function PhoneAccessPanel({
  statuses,
  message,
  error,
  onRequest,
  onOpenSettings,
}: PhoneAccessPanelProps) {
  const hasBlockedPermission = (Object.values(statuses) as StartupAccessStatus[]).includes('blocked');

  return (
    <Panel title="PHONE / PERMISSIONS">
      <Text style={styles.body}>
        Allow camera, gallery, and alert permission here. The reminder time is controlled separately in Phone / Reminders.
      </Text>
      <View style={styles.phoneAccessGrid}>
        {(['camera', 'photos', 'notifications'] as StartupAccessKey[]).map((key) => {
          const copy = startupAccessCopy[key];
          const status = statuses[key];
          const busy = status === 'requesting';
          const granted = status === 'granted';
          const blocked = status === 'blocked';
          const checking = status === 'checking';
          const denied = status === 'denied' || status === 'error' || blocked;
          const stateLabel = getPhoneAccessStateLabel(status);

          return (
            <Pressable
              key={key}
              onPress={() => (blocked ? onOpenSettings() : onRequest(key))}
              disabled={busy || checking}
              style={({ pressed }) => [
                styles.phoneAccessTile,
                granted && styles.phoneAccessTileGranted,
                denied && styles.phoneAccessTileDenied,
                (busy || checking) && styles.disabledButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <View style={styles.phoneAccessHeader}>
                <Text style={styles.phoneAccessTitle}>{copy.label}</Text>
                <Text style={[
                  styles.phoneAccessState,
                  granted && styles.phoneAccessStateGranted,
                  denied && styles.phoneAccessStateDenied,
                ]}>
                  {stateLabel}
                </Text>
              </View>
              <Text style={styles.phoneAccessDetail}>{copy.detail}</Text>
              {blocked ? (
                <Text style={styles.phoneAccessRecovery}>Open phone settings to recover this access.</Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      {hasBlockedPermission ? (
        <Pressable
          onPress={onOpenSettings}
          style={({ pressed }) => [styles.phoneSettingsButton, pressed && styles.buttonPressed]}
        >
          <Text style={styles.secondaryButtonText}>OPEN PHONE SETTINGS</Text>
        </Pressable>
      ) : null}
      {message ? <Text style={styles.successText}>{message}</Text> : null}
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </Panel>
  );
}

function getPhoneAccessStateLabel(status: StartupAccessStatus) {
  if (status === 'checking') return 'CHECK';
  if (status === 'requesting') return 'ASKING';
  if (status === 'granted') return 'READY';
  if (status === 'blocked') return 'SETTINGS';
  if (status === 'denied' || status === 'error') return 'RETRY';
  return 'ALLOW';
}

type NotificationsPanelProps = {
  busy: boolean;
  message: string | null;
  error: string | null;
  preference: ReminderPreference;
  onTimeChange: (deltaHour: number) => void;
  onEnable: () => void;
  onDisable: () => void;
  capabilityModel: PhoneCapabilityModel;
  showCapabilityDetails: boolean;
};

export function NotificationsPanel({
  busy,
  message,
  error,
  preference,
  onTimeChange,
  onEnable,
  onDisable,
  capabilityModel,
  showCapabilityDetails,
}: NotificationsPanelProps) {
  const timeLabel = formatReminderTime(preference);
  const visibleCapabilities = capabilityModel.current.filter((capability) =>
    capability.key === 'notification_timing' ||
    capability.key === 'photo_proof' ||
    capability.key === 'haptics' ||
    capability.key === 'local_first_privacy'
  );

  return (
    <Panel title="PHONE / REMINDERS">
      <Text style={styles.body}>
        Choose when the gate opens each day. The alert can be off, but this time still controls automatic new quest cycles.
      </Text>
      <View style={styles.reminderTimeRow}>
        <View style={styles.reminderTimeCopy}>
          <Text style={styles.label}>GATE TIME</Text>
          <Text style={styles.reminderTimeValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
            {timeLabel}
          </Text>
          <Text style={styles.reminderStatus}>{preference.enabled ? 'REMINDER ON' : 'REMINDER OFF'}</Text>
          <Text style={styles.reminderCapabilityCopy}>{getReminderCapabilityCopy(preference)}</Text>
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
      {showCapabilityDetails ? (
        <View style={styles.capabilityList}>
          {visibleCapabilities.map((capability) => (
            <View key={capability.key} style={styles.capabilityRow}>
              <Text style={styles.capabilityName} numberOfLines={1}>{capability.label}</Text>
              <Text style={styles.capabilityStatus} numberOfLines={1}>
                {capability.status === 'active' ? 'LOCAL' : 'ASKS FIRST'}
              </Text>
            </View>
          ))}
          <Text style={styles.capabilityLocked}>
            Calendar and health access are locked for later.
          </Text>
        </View>
      ) : (
        <Text style={styles.reminderPrivacyCopy}>
          Gate Time stays local on this phone and is used to open the next quest cycle after the current board is complete or closed.
        </Text>
      )}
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

type AiAllowlistPanelProps = {
  users: AiAllowedUser[];
  email: string;
  role: AiAllowedUser['role'];
  busy: boolean;
  message: string | null;
  error: string | null;
  onEmailChange: (value: string) => void;
  onRoleChange: (value: AiAllowedUser['role']) => void;
  onRefresh: () => void;
  onAdd: () => void;
  onRemove: (email: string) => void;
};

export function AiAllowlistPanel({
  users,
  email,
  role,
  busy,
  message,
  error,
  onEmailChange,
  onRoleChange,
  onRefresh,
  onAdd,
  onRemove,
}: AiAllowlistPanelProps) {
  return (
    <Panel title="DEV / SYSTEM ACCESS">
      <Text style={styles.body}>
        Manage the server-side System allowlist. Only approved emails can spend remote System calls.
      </Text>
      <SettingsField
        label="APPROVED EMAIL"
        value={email}
        onChangeText={onEmailChange}
        autoCapitalize="none"
        keyboardType="email-address"
        placeholder="tester@example.com"
        spaced
      />
      <OptionGroup
        label="ROLE"
        options={allowlistRoleOptions}
        value={role}
        onChange={onRoleChange}
      />
      <View style={styles.authActionRow}>
        <Pressable
          onPress={onAdd}
          disabled={busy}
          style={({ pressed }) => [
            styles.splitButton,
            busy && styles.disabledButton,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={styles.primaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.62}>
            {busy ? 'WAIT' : 'ADD / UPDATE'}
          </Text>
        </Pressable>
        <Pressable
          onPress={onRefresh}
          disabled={busy}
          style={({ pressed }) => [
            styles.splitButtonAlt,
            busy && styles.disabledButton,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={styles.secondaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.62}>
            REFRESH
          </Text>
        </Pressable>
      </View>
      <View style={styles.allowlistRows}>
        {users.length > 0 ? users.map((user) => (
          <View key={user.email} style={styles.allowlistRow}>
            <View style={styles.allowlistCopy}>
              <Text style={styles.allowlistEmail} numberOfLines={1}>{user.email}</Text>
              <Text style={styles.allowlistRole}>{user.role.toUpperCase()}</Text>
            </View>
            <Pressable
              onPress={() => onRemove(user.email)}
              disabled={busy}
              style={({ pressed }) => [
                styles.allowlistRemoveButton,
                busy && styles.disabledButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.dangerButtonText}>REMOVE</Text>
            </Pressable>
          </View>
        )) : (
          <Text style={styles.goalSummary}>No approved System users loaded yet.</Text>
        )}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      {message ? <Text style={styles.successText}>{message}</Text> : null}
    </Panel>
  );
}

type AdvancedGamePanelProps = {
  pressureLevel: PressureLevel;
  proofStyle: ProofStyle;
  saving: boolean;
  saveError: string | null;
  saveSuccess: boolean;
  onPressureLevelChange: (value: PressureLevel) => void;
  onProofStyleChange: (value: ProofStyle) => void;
  onSave: () => void;
};

export function AdvancedGamePanel({
  pressureLevel,
  proofStyle,
  saving,
  saveError,
  saveSuccess,
  onPressureLevelChange,
  onProofStyleChange,
  onSave,
}: AdvancedGamePanelProps) {
  return (
    <Panel title="DEV / GAME RULES">
      <Text style={styles.body}>
        Developer-only profile knobs. These shape future quest generation and proof expectations.
      </Text>
      <OptionGroup
        label="PRESSURE"
        options={pressureOptions}
        value={pressureLevel}
        onChange={onPressureLevelChange}
      />
      <OptionGroup
        label="PROOF DEFAULT"
        options={proofStyleOptions}
        value={proofStyle}
        onChange={onProofStyleChange}
      />
      <Text style={styles.advancedHint}>Save here to persist these profile rules.</Text>
      <SaveProfileAction
        label={saving ? 'SAVING RULES...' : 'SAVE RULES'}
        saving={saving}
        saveError={saveError}
        saveSuccess={saveSuccess}
        successLabel="RULES SAVED"
        onSave={onSave}
      />
    </Panel>
  );
}

function SaveProfileAction({
  label,
  saving,
  saveError,
  saveSuccess,
  successLabel,
  onSave,
}: {
  label: string;
  saving: boolean;
  saveError: string | null;
  saveSuccess: boolean;
  successLabel: string;
  onSave: () => void;
}) {
  return (
    <>
      <Pressable
        onPress={onSave}
        disabled={saving}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: saving }}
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
          {label}
        </Text>
      </Pressable>
      {saveError ? <Text style={styles.errorText}>{saveError}</Text> : null}
      {saveSuccess ? <Text style={styles.successText}>{successLabel}</Text> : null}
    </>
  );
}

function OptionGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.optionGroup}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.optionGrid}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              style={[styles.optionTile, selected && styles.optionTileSelected]}
            >
              <Text style={[styles.optionTitle, selected && styles.optionTitleSelected]} numberOfLines={1}>
                {option.label}
              </Text>
              <Text style={styles.optionDetail} numberOfLines={2}>{option.detail}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function AboutPanel({ isSupabaseConfigured }: { isSupabaseConfigured: boolean }) {
  return (
    <Panel title="ABOUT / GATEBOUND">
      <Text style={styles.aboutPrimary}>GATEBOUND / PRIVATE BETA</Text>
      <Text style={styles.aboutLine}>The System is the in-world guide inside Gatebound.</Text>
      <Text style={styles.aboutLine}>App version 1.0.0</Text>
      <Text style={styles.aboutLine}>
        {`Mode: ${isSupabaseConfigured ? 'Local when signed out / cloud when signed in' : 'Local-only'}`}
      </Text>
      <Text style={styles.aboutLine}>
        Sign-in conflicts ask which progress source to keep.
      </Text>
    </Panel>
  );
}
