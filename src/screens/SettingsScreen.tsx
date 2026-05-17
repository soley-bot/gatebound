import { useEffect, useState } from 'react';
import { ScrollView } from 'react-native';

import {
  type BaselineKey,
  type Profile,
  type ProofStyle,
  type PressureLevel,
  type SystemPersonaKey,
} from '../system';
import {
  AboutPanel,
  AccountPanel,
  AdvancedGamePanel,
  AiAllowlistPanel,
  NotificationsPanel,
  PersonaPanel,
  ProfileEditPanel,
  SettingsAccessPanel,
} from './settings/sections';
import { styles } from './settings/styles';
import { cancelDailyQuestReminder, scheduleDailyQuestReminder } from '../notifications';
import { formatReminderTime, getPhoneCapabilityModel } from '../phoneCapabilities';
import { getSettingsAccess } from '../settingsAccess';
import { syncAdminAiAllowlist } from '../sync';
import type { AiAllowedUser } from '../backend';
import {
  defaultReminderPreference,
  loadReminderPreference,
  saveReminderPreference,
  type ReminderPreference,
} from '../storage';

type Props = {
  profile: Profile | null;
  email: string | null;
  isSupabaseConfigured: boolean;
  onUpdateProfile: (profile: Profile) => Promise<{ error: string | null }>;
  onSignOut: () => void;
  onResetLocal: () => void;
  onCloudBackup: () => Promise<{ error: string | null }>;
  onCloudSignIn: (email: string, password: string) => Promise<{ error: string | null; message?: string }>;
  onCloudSignUp: (email: string, password: string) => Promise<{ error: string | null; message?: string }>;
  onRequestPasswordReset: () => Promise<void>;
};

function SettingsScreen({
  profile,
  email,
  isSupabaseConfigured,
  onUpdateProfile,
  onSignOut,
  onResetLocal,
  onCloudBackup,
  onCloudSignIn,
  onCloudSignUp,
  onRequestPasswordReset,
}: Props) {
  const [name, setName] = useState(profile?.name ?? '');
  const [focus, setFocus] = useState(profile?.focus ?? '');
  const initialGoals = profile?.goals ?? [];
  const [goal1, setGoal1] = useState(initialGoals[0] ?? '');
  const [goal2, setGoal2] = useState(initialGoals[1] ?? '');
  const [goal3, setGoal3] = useState(initialGoals[2] ?? '');
  const [systemPersona, setSystemPersona] = useState<SystemPersonaKey>(profile?.systemPersona ?? 'TACTICIAN');
  const [baseline, setBaseline] = useState<BaselineKey>(profile?.baseline ?? 'intermediate');
  const [pressureLevel, setPressureLevel] = useState<PressureLevel>(profile?.pressureLevel ?? 'standard');
  const [proofStyle, setProofStyle] = useState<ProofStyle>(profile?.proofStyle ?? 'mixed');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [notificationBusy, setNotificationBusy] = useState(false);
  const [notificationMessage, setNotificationMessage] = useState<string | null>(null);
  const [notificationError, setNotificationError] = useState<string | null>(null);
  const [reminderPreference, setReminderPreference] = useState<ReminderPreference>(defaultReminderPreference);
  const settingsAccess = getSettingsAccess(email);
  const [allowlistUsers, setAllowlistUsers] = useState<AiAllowedUser[]>([]);
  const [allowlistEmail, setAllowlistEmail] = useState('');
  const [allowlistRole, setAllowlistRole] = useState<AiAllowedUser['role']>('tester');
  const [allowlistBusy, setAllowlistBusy] = useState(false);
  const [allowlistMessage, setAllowlistMessage] = useState<string | null>(null);
  const [allowlistError, setAllowlistError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    void loadReminderPreference().then((preference) => {
      if (mounted) {
        setReminderPreference(preference);
      }
    });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (settingsAccess.isDeveloperMode) {
      void handleAllowlistAction('list');
    }
  }, [settingsAccess.isDeveloperMode]);

  async function handleSave() {
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(false);
    const goals = [goal1, goal2, goal3].map((g) => g.trim()).filter((g) => g.length > 0);
    const result = await onUpdateProfile({
      systemPersona,
      baseline,
      pressureLevel,
      dailyMinutes: profile?.dailyMinutes ?? 1440,
      proofStyle,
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

  async function handleCloudBackup() {
    if (syncing) return;
    setSyncing(true);
    setSyncMessage(null);
    setSyncError(null);
    const result = await onCloudBackup();
    setSyncing(false);
    if (result.error) {
      setSyncError(result.error);
    } else {
      setSyncMessage('LOCAL STATE UPLOADED');
      setTimeout(() => setSyncMessage(null), 3000);
    }
  }

  async function handleCloudAuth(mode: 'sign-in' | 'sign-up') {
    if (authBusy) return;
    if (!isSupabaseConfigured) {
      setAuthError('CLOUD BACKUP IS NOT AVAILABLE IN THIS BUILD');
      return;
    }
    const nextEmail = authEmail.trim();
    if (nextEmail.length < 4 || authPassword.length < 6) {
      setAuthError('ENTER EMAIL AND 6+ CHARACTER PASSWORD');
      return;
    }

    setAuthBusy(true);
    setAuthMessage(null);
    setAuthError(null);
    const result = mode === 'sign-in'
      ? await onCloudSignIn(nextEmail, authPassword)
      : await onCloudSignUp(nextEmail, authPassword);
    setAuthBusy(false);
    if (result.error) {
      setAuthError(result.error);
    } else {
      setAuthMessage(result.message ?? (mode === 'sign-in' ? 'CLOUD LINK ACTIVE' : 'ACCOUNT CREATED'));
      setAuthPassword('');
      setTimeout(() => setAuthMessage(null), 3500);
    }
  }

  async function handleEnableNotifications() {
    if (notificationBusy) return;
    setNotificationBusy(true);
    setNotificationMessage(null);
    setNotificationError(null);
    const result = await scheduleDailyQuestReminder(reminderPreference.hour, reminderPreference.minute);
    setNotificationBusy(false);
    if (result.error) {
      setNotificationError(result.error);
    } else {
      const nextPreference = { ...reminderPreference, enabled: true };
      setReminderPreference(nextPreference);
      await saveReminderPreference(nextPreference);
      setNotificationMessage(`GATE REMINDER SET / ${formatReminderTime(nextPreference)}`);
      setTimeout(() => setNotificationMessage(null), 3000);
    }
  }

  async function handleDisableNotifications() {
    if (notificationBusy) return;
    setNotificationBusy(true);
    setNotificationMessage(null);
    setNotificationError(null);
    await cancelDailyQuestReminder();
    const nextPreference = { ...reminderPreference, enabled: false };
    setReminderPreference(nextPreference);
    await saveReminderPreference(nextPreference);
    setNotificationBusy(false);
    setNotificationMessage('DAILY REMINDER OFF');
    setTimeout(() => setNotificationMessage(null), 3000);
  }

  async function handleReminderTimeChange(deltaHour: number) {
    const nextPreference = {
      ...reminderPreference,
      hour: (reminderPreference.hour + deltaHour + 24) % 24,
    };
    setReminderPreference(nextPreference);
    await saveReminderPreference(nextPreference);

    if (nextPreference.enabled) {
      await scheduleDailyQuestReminder(nextPreference.hour, nextPreference.minute);
      setNotificationMessage(`GATE REMINDER MOVED / ${formatReminderTime(nextPreference)}`);
      setTimeout(() => setNotificationMessage(null), 3000);
    }
  }

  async function handleAllowlistAction(
    action: 'list' | 'add' | 'remove',
    targetEmail = allowlistEmail,
    role = allowlistRole,
  ) {
    if (allowlistBusy) return;
    setAllowlistBusy(true);
    setAllowlistError(null);
    setAllowlistMessage(null);

    const result = await syncAdminAiAllowlist({
      action,
      email: targetEmail,
      role,
    });

    setAllowlistBusy(false);

    if (result.error) {
      setAllowlistError(result.error);
      return;
    }

    setAllowlistUsers(result.users);
    if (action === 'add') {
      setAllowlistEmail('');
      setAllowlistMessage('AI access added.');
    } else if (action === 'remove') {
      setAllowlistMessage('AI access removed.');
    } else {
      setAllowlistMessage('AI access list loaded.');
    }
    setTimeout(() => setAllowlistMessage(null), 3000);
  }

  return (
    <ScrollView contentContainerStyle={styles.screenContent} showsVerticalScrollIndicator={false}>
      <SettingsAccessPanel
        access={settingsAccess}
        email={email}
        isSupabaseConfigured={isSupabaseConfigured}
      />

      <AccountPanel
        email={email}
        isSupabaseConfigured={isSupabaseConfigured}
        isDeveloperMode={settingsAccess.isDeveloperMode}
        authEmail={authEmail}
        authPassword={authPassword}
        authBusy={authBusy}
        authMessage={authMessage}
        authError={authError}
        resetSent={resetSent}
        resetting={resetting}
        onAuthEmailChange={setAuthEmail}
        onAuthPasswordChange={setAuthPassword}
        onCloudAuth={handleCloudAuth}
        onResetPassword={handleResetPassword}
        onSignOut={onSignOut}
        syncing={syncing}
        syncError={syncError}
        syncMessage={syncMessage}
        onCloudBackup={handleCloudBackup}
        onResetLocal={onResetLocal}
      />

      <PersonaPanel
        systemPersona={systemPersona}
        onSystemPersonaChange={setSystemPersona}
      />

      <NotificationsPanel
        busy={notificationBusy}
        message={notificationMessage}
        error={notificationError}
        preference={reminderPreference}
        onTimeChange={handleReminderTimeChange}
        onEnable={handleEnableNotifications}
        onDisable={handleDisableNotifications}
        capabilityModel={getPhoneCapabilityModel()}
        showCapabilityDetails={settingsAccess.isDeveloperMode}
      />

      {settingsAccess.isDeveloperMode ? (
        <>
          <AiAllowlistPanel
            users={allowlistUsers}
            email={allowlistEmail}
            role={allowlistRole}
            busy={allowlistBusy}
            message={allowlistMessage}
            error={allowlistError}
            onEmailChange={setAllowlistEmail}
            onRoleChange={setAllowlistRole}
            onRefresh={() => handleAllowlistAction('list')}
            onAdd={() => handleAllowlistAction('add')}
            onRemove={(targetEmail) => handleAllowlistAction('remove', targetEmail)}
          />
          <AdvancedGamePanel
            baseline={baseline}
            pressureLevel={pressureLevel}
            proofStyle={proofStyle}
            onBaselineChange={setBaseline}
            onPressureLevelChange={setPressureLevel}
            onProofStyleChange={setProofStyle}
          />
        </>
      ) : null}

      <ProfileEditPanel
        name={name}
        focus={focus}
        goal1={goal1}
        goal2={goal2}
        goal3={goal3}
        saving={saving}
        saveError={saveError}
        saveSuccess={saveSuccess}
        onNameChange={setName}
        onFocusChange={setFocus}
        onGoal1Change={setGoal1}
        onGoal2Change={setGoal2}
        onGoal3Change={setGoal3}
        onSave={handleSave}
      />

      <AboutPanel isSupabaseConfigured={isSupabaseConfigured} />
    </ScrollView>
  );
}

export default SettingsScreen;
