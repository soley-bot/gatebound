export type SettingsMode = 'local' | 'player' | 'developer';

export type SettingsAccess = {
  mode: SettingsMode;
  isDeveloperMode: boolean;
  label: string;
  description: string;
};

const fallbackDeveloperEmails = [
  '143jester@gmail.com',
  'jesterheng@gmail.com',
];

export function getSettingsAccess(email: string | null | undefined): SettingsAccess {
  const normalizedEmail = normalizeEmail(email);
  const isDeveloperMode = Boolean(normalizedEmail && getDeveloperEmails().includes(normalizedEmail));

  if (isDeveloperMode) {
    return {
      mode: 'developer',
      isDeveloperMode: true,
      label: 'Developer mode',
      description: 'Full Settings controls are active for this approved beta account.',
    };
  }

  if (normalizedEmail) {
    return {
      mode: 'player',
      isDeveloperMode: false,
      label: 'Player mode',
      description: 'Only everyday account, profile, reminder, and privacy settings are shown.',
    };
  }

  return {
    mode: 'local',
    isDeveloperMode: false,
    label: 'Local mode',
    description: 'Progress stays on this phone. Dev cloud and remote System controls are hidden.',
  };
}

function getDeveloperEmails() {
  const configured = process.env.EXPO_PUBLIC_GATEBOUND_DEV_EMAILS;
  const parsed = typeof configured === 'string'
    ? configured.split(/[,\s]+/).map(normalizeEmail).filter((item): item is string => Boolean(item))
    : [];

  return parsed.length > 0 ? parsed : fallbackDeveloperEmails;
}

function normalizeEmail(email: string | null | undefined) {
  const normalized = email?.trim().toLowerCase();
  return normalized && normalized.includes('@') ? normalized : null;
}
