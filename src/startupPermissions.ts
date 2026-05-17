import * as ImagePicker from 'expo-image-picker';
import * as Notifications from 'expo-notifications';
import { Linking } from 'react-native';

export type StartupAccessKey = 'camera' | 'photos' | 'notifications';
export type StartupAccessStatus = 'idle' | 'checking' | 'requesting' | 'granted' | 'denied' | 'blocked' | 'error';

export type StartupAccessResult = {
  status: Exclude<StartupAccessStatus, 'idle' | 'requesting'>;
  message: string;
  canAskAgain: boolean;
};

export const startupAccessCopy: Record<StartupAccessKey, {
  label: string;
  detail: string;
  icon: 'camera-outline' | 'image-outline' | 'bell-outline';
}> = {
  camera: {
    label: 'Camera',
    detail: 'Capture proof when a quest asks for visible evidence.',
    icon: 'camera-outline',
  },
  photos: {
    label: 'Photos',
    detail: 'Attach existing proof from your gallery.',
    icon: 'image-outline',
  },
  notifications: {
    label: 'Alerts',
    detail: 'Permission only. Use the Reminders panel below to choose the time.',
    icon: 'bell-outline',
  },
};

export async function getStartupAccessStatuses(): Promise<Record<StartupAccessKey, StartupAccessStatus>> {
  const [camera, photos, notifications] = await Promise.all([
    ImagePicker.getCameraPermissionsAsync(),
    ImagePicker.getMediaLibraryPermissionsAsync(),
    Notifications.getPermissionsAsync(),
  ]);

  return {
    camera: mapPermissionStatus(camera),
    photos: mapPermissionStatus(photos),
    notifications: mapPermissionStatus(notifications),
  };
}

export async function requestStartupAccess(key: StartupAccessKey): Promise<StartupAccessResult> {
  try {
    if (key === 'camera') {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      return formatPermissionResult(permission, 'Camera access ready.', 'Camera access was not allowed.');
    }

    if (key === 'photos') {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      return formatPermissionResult(permission, 'Photo access ready.', 'Photo access was not allowed.');
    }

    const permission = await Notifications.requestPermissionsAsync();
    return formatPermissionResult(permission, 'Reminder alerts ready. Set the schedule below.', 'Reminder alerts were not allowed.');
  } catch (error) {
    return {
      status: 'error',
      message: error instanceof Error ? error.message : 'Permission request failed.',
      canAskAgain: true,
    };
  }
}

export async function openPhoneSettings() {
  await Linking.openSettings();
}

function formatPermissionResult(
  permission: { granted: boolean; canAskAgain?: boolean },
  grantedMessage: string,
  deniedMessage: string,
): StartupAccessResult {
  const canAskAgain = permission.canAskAgain !== false;
  const blockedMessage = `${deniedMessage} Change it in phone settings, then return here.`;

  return {
    status: permission.granted ? 'granted' : canAskAgain ? 'denied' : 'blocked',
    message: permission.granted ? grantedMessage : canAskAgain ? deniedMessage : blockedMessage,
    canAskAgain,
  };
}

function mapPermissionStatus(permission: { status?: string; granted: boolean; canAskAgain?: boolean }): StartupAccessStatus {
  if (permission.granted) return 'granted';
  if (permission.status === 'undetermined') return 'idle';
  if (permission.canAskAgain === false) return 'blocked';
  return 'denied';
}
