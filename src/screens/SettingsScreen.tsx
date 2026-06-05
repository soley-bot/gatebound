import { useEffect, useState } from 'react';
import { AppState, ScrollView } from 'react-native';

import {
  type Profile,
  type ProofStyle,
  type PressureLevel,
  type SystemPersonaKey,
} from '../system';
import { SegmentedControl, type SegmentOption } from '../components/app-shell/SegmentedControl';
import {
  AboutPanel,
  AccountPanel,
  AdvancedGamePanel,
  AiAllowlistPanel,
  NotificationsPanel,
  PersonaPanel,
  PhoneAccessPanel,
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
import {
  getStartupAccessStatuses,
  openPhoneSettings,
  requestStartupAccess,
  type StartupAccessKey,
  type StartupAccessStatus,
} from '../startupPermissions';

type SettingsCategory = 'account' | 'system' | 'phone' | 'profile' | 'advanced';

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
  onGateScheduleChange: (preference: ReminderPreference) => void;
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
  onGateScheduleChange,
}: Props) {
  const [activeCategory, setActiveCategory] = useState<SettingsCategory>('account');
  const [name, setName] = useState(profile?.name ?? '');
  const [focus, setFocus] = useState(profile?.focus ?? '');
  const initialGoals = profile?.goals ?? [];
  const [goal1, setGoal1] = useState(initialGoals[0] ?? '');
  const [goal2, setGoal2] = useState(initialGoals[1] ?? '');
  const [goal3, setGoal3] = useState(initialGoals[2] ?? '');
  const [systemPersona, setSystemPersona] = useState<SystemPersonaKey>(profile?.systemPersona ?? 'TACTICIAN');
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
  const [phoneAccessStatus, setPhoneAccessStatus] = useState<Record<StartupAccessKey, StartupAccessStatus>>({
    camera: 'idle',
    photos: 'idle',
    notifications: 'idle',
  });
  const [phoneAccessMessage, setPhoneAccessMessage] = useState<string | null>(null);
  const [phoneAccessError, setPhoneAccessError] = useState<string | null>(null);
  const settingsAccess = getSettingsAccess(email);
  const [allowlistUsers, setAllowlistUsers] = useState<AiAllowedUser[]>([]);
  const [allowlistEmail, setAllowlistEmail] = useState('');
  const [allowlistRole, setAllowlistRole] = useState<AiAllowedUser['role']>('tester');
  const [allowlistBusy, setAllowlistBusy] = useState(false);
  const [allowlistMessage, setAllowlistMessage] = useState<string | null>(null);
  const [allowlistError, setAllowlistError] = useState<string | null>(null);

  useEffect(() => {
    const goals = profile?.goals ?? [];
    setName(profile?.name ?? '');
    setFocus(profile?.focus ?? '');
    setGoal1(goals[0] ?? '');
    setGoal2(goals[1] ?? '');
    setGoal3(goals[2] ?? '');
    setSystemPersona(profile?.systemPersona ?? 'TACTICIAN');
    setPressureLevel(profile?.pressureLevel ?? 'standard');
    setProofStyle(profile?.proofStyle ?? 'mixed');
    setSaveError(null);
    setSaveSuccess(false);
  }, [
    profile?.name,
    profile?.focus,
    profile?.goals?.join('|'),
    profile?.systemPersona,
    profile?.pressureLevel,
    profile?.proofStyle,
  ]);

  useEffect(() => {
    let mounted = true;

    void loadReminderPreference().then((preference) => {
      if (mounted) {
        setReminderPreference(preference);
        onGateScheduleChange(preference);
      }
    });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    async function refreshPhoneAccess() {
      setPhoneAccessStatus((current) => ({
        camera: current.camera === 'requesting' ? 'requesting' : 'checking',
        photos: current.photos === 'requesting' ? 'requesting' : 'checking',
        notifications: current.notifications === 'requesting' ? 'requesting' : 'checking',
      }));

      try {
        const statuses = await getStartupAccessStatuses();
        if (mounted) {
          setPhoneAccessStatus((current) => ({
            camera: current.camera === 'requesting' ? 'requesting' : statuses.camera,
            photos: current.photos === 'requesting' ? 'requesting' : statuses.photos,
            notifications: current.notifications === 'requesting' ? 'requesting' : statuses.notifications,
          }));
        }
      } catch {
        if (mounted) {
          setPhoneAccessStatus((current) => ({
            camera: current.camera === 'requesting' ? 'requesting' : 'error',
            photos: current.photos === 'requesting' ? 'requesting' : 'error',
            notifications: current.notifications === 'requesting' ? 'requesting' : 'error',
          }));
        }
      }
    }

    void refreshPhoneAccess();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshPhoneAccess();
      }
    });

    return () => {
      mounted = false;
      subscription.remove();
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
      baseline: profile?.baseline ?? 'beginner',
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
      onGateScheduleChange(nextPreference);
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
    onGateScheduleChange(nextPreference);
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
    onGateScheduleChange(nextPreference);

    if (nextPreference.enabled) {
      await scheduleDailyQuestReminder(nextPreference.hour, nextPreference.minute);
      setNotificationMessage(`GATE REMINDER MOVED / ${formatReminderTime(nextPreference)}`);
      setTimeout(() => setNotificationMessage(null), 3000);
    }
  }

  async function handlePhoneAccessRequest(key: StartupAccessKey) {
    setPhoneAccessStatus((current) => ({ ...current, [key]: 'requesting' }));
    setPhoneAccessMessage(null);
    setPhoneAccessError(null);
    const result = await requestStartupAccess(key);
    setPhoneAccessStatus((current) => ({ ...current, [key]: result.status }));

    if (result.status === 'granted') {
      setPhoneAccessMessage(result.message);
      setTimeout(() => setPhoneAccessMessage(null), 3000);
    } else {
      setPhoneAccessError(result.message);
    }
  }

  async function handleOpenPhoneSettings() {
    setPhoneAccessMessage(null);
    setPhoneAccessError('After changing permission in phone settings, return to Gatebound and this panel will refresh.');
    await openPhoneSettings();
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
      setAllowlistMessage('System access added.');
    } else if (action === 'remove') {
      setAllowlistMessage('System access removed.');
    } else {
      setAllowlistMessage('System access list loaded.');
    }
    setTimeout(() => setAllowlistMessage(null), 3000);
  }

  const categoryOptions: SegmentOption<SettingsCategory>[] = [
    { key: 'account', label: 'Account', meta: email ? 'LINKED' : 'LOCAL' },
    { key: 'system', label: 'System', meta: systemPersona },
    { key: 'phone', label: 'Phone', meta: reminderPreference.enabled ? 'ON' : 'OFF' },
    { key: 'profile', label: 'Profile', meta: name.trim() ? 'READY' : 'EDIT' },
    { key: 'advanced', label: 'Advanced', meta: settingsAccess.isDeveloperMode ? 'DEV' : 'ABOUT' },
  ];

  function renderActivePanels() {
    switch (activeCategory) {
      case 'account':
        return (
          <>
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
          </>
        );

      case 'system':
        return (
          <PersonaPanel
            systemPersona={systemPersona}
            saving={saving}
            saveError={saveError}
            saveSuccess={saveSuccess}
            onSystemPersonaChange={setSystemPersona}
            onSave={handleSave}
          />
        );

      case 'phone':
        return (
          <>
            <PhoneAccessPanel
              statuses={phoneAccessStatus}
              message={phoneAccessMessage}
              error={phoneAccessError}
              onRequest={handlePhoneAccessRequest}
              onOpenSettings={handleOpenPhoneSettings}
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
          </>
        );

      case 'profile':
        return (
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
        );

      case 'advanced':
        return (
          <>
            <AboutPanel isSupabaseConfigured={isSupabaseConfigured} />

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
                  pressureLevel={pressureLevel}
                  proofStyle={proofStyle}
                  saving={saving}
                  saveError={saveError}
                  saveSuccess={saveSuccess}
                  onPressureLevelChange={setPressureLevel}
                  onProofStyleChange={setProofStyle}
                  onSave={handleSave}
                />
              </>
            ) : null}
          </>
        );
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.screenContent} showsVerticalScrollIndicator={false}>
      <SegmentedControl
        options={categoryOptions}
        value={activeCategory}
        onChange={setActiveCategory}
        wrap
      />

      {renderActivePanels()}
    </ScrollView>
  );
}

export default SettingsScreen;
