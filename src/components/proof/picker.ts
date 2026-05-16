export type Picker = {
  launchImageLibraryAsync: (opts?: any) => Promise<any>;
  launchCameraAsync?: (opts?: any) => Promise<any>;
  requestMediaLibraryPermissionsAsync?: () => Promise<any>;
  requestCameraPermissionsAsync?: () => Promise<any>;
};

export function loadPicker(): Picker | null {
  try {
    const mod = require('expo-image-picker');
    if (mod && typeof mod.launchImageLibraryAsync === 'function') return mod;
    return null;
  } catch {
    return null;
  }
}
