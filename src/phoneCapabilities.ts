import type { ReminderPreference } from './storage';

export type PhoneCapabilityStatus = 'active' | 'permission_required' | 'locked_later';

export type PhoneCapabilityKey =
  | 'notification_timing'
  | 'photo_proof'
  | 'haptics'
  | 'local_first_privacy'
  | 'calendar'
  | 'health';

export type PhoneCapability = {
  key: PhoneCapabilityKey;
  label: string;
  status: PhoneCapabilityStatus;
  aiUse: string;
  permission: string | null;
};

export type PhoneCapabilityModel = {
  version: 1;
  localFirst: true;
  current: PhoneCapability[];
  later: PhoneCapability[];
  privacy: {
    aiPayload: string;
    proofPhotos: string;
    reminders: string;
  };
};

export function getPhoneCapabilityModel(): PhoneCapabilityModel {
  return {
    version: 1,
    localFirst: true,
    current: [
      {
        key: 'notification_timing',
        label: 'Gate open timing',
        status: 'permission_required',
        aiUse: 'Use only the saved gate-open time for local quest rollover and in-app nudge timing.',
        permission: 'notifications',
      },
      {
        key: 'photo_proof',
        label: 'Photo proof',
        status: 'permission_required',
        aiUse: 'Review photos only when the user attaches proof for a quest.',
        permission: 'camera_or_media_library',
      },
      {
        key: 'haptics',
        label: 'Haptics',
        status: 'active',
        aiUse: 'Treat haptics as local feedback only; no personal data is created.',
        permission: null,
      },
      {
        key: 'local_first_privacy',
        label: 'Local-first privacy',
        status: 'active',
        aiUse: 'Send compact quest/profile context only; do not request raw history or private photos.',
        permission: null,
      },
    ],
    later: [
      {
        key: 'calendar',
        label: 'Calendar',
        status: 'locked_later',
        aiUse: 'Do not request or infer calendar data in this build.',
        permission: 'locked',
      },
      {
        key: 'health',
        label: 'Health',
        status: 'locked_later',
        aiUse: 'Do not request or infer health data in this build.',
        permission: 'locked',
      },
    ],
    privacy: {
      aiPayload: 'Compact context only. No raw log history is included.',
      proofPhotos: 'Photos are user-attached proof only and stay out of share cards.',
      reminders: 'Gate-open timing and reminders are local schedules, not calendar events.',
    },
  };
}

export function buildPhoneCapabilityAiContext() {
  const model = getPhoneCapabilityModel();

  return {
    version: model.version,
    local_first: model.localFirst,
    current: model.current.map((capability) => ({
      key: capability.key,
      status: capability.status,
      ai_use: capability.aiUse,
      permission: capability.permission,
    })),
    locked_later: model.later.map((capability) => capability.key),
    privacy: model.privacy,
  };
}

export function getReminderCapabilityCopy(preference: ReminderPreference) {
  return preference.enabled
    ? `Gate opens and reminder fires at ${formatReminderTime(preference)}.`
    : `Gate opens at ${formatReminderTime(preference)}. Reminder is off.`;
}

export function formatReminderTime(preference: Pick<ReminderPreference, 'hour' | 'minute'>) {
  const hour12 = preference.hour % 12 || 12;
  const suffix = preference.hour >= 12 ? 'PM' : 'AM';
  return `${hour12}:${String(preference.minute).padStart(2, '0')} ${suffix}`;
}
