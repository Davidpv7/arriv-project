import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';

import { dayMonthYear } from '@/features/profile/format';

type Source = {
  version: string | null;
  updatesEnabled: boolean;
  isEmbeddedLaunch: boolean;
  updateId: string | null;
  createdAt: Date | null;
};

export type VersionLine =
  | { key: 'settings.version'; params: { version: string } }
  | { key: 'settings.versionBuiltIn'; params: { version: string } }
  | { key: 'settings.versionUpdate'; params: { version: string; date: string; id: string } };

/**
 * What Settings shows: the app version, and which over-the-air update is running
 * ("Update 9 DEC 2026 (01a2595f)"), so a bug report says exactly what someone has.
 */
export function versionLine(s: Source): VersionLine {
  const version = s.version ?? '?';
  if (!s.updatesEnabled) return { key: 'settings.version', params: { version } };
  if (s.isEmbeddedLaunch || !s.updateId) {
    return { key: 'settings.versionBuiltIn', params: { version } };
  }
  return {
    key: 'settings.versionUpdate',
    params: {
      version,
      date: s.createdAt ? dayMonthYear(s.createdAt) : '?',
      id: s.updateId.slice(0, 8),
    },
  };
}

/** The running app's version line (web and dev builds show the version only). */
export function currentVersionLine(): VersionLine {
  return versionLine({
    version: Constants.expoConfig?.version ?? Updates.runtimeVersion ?? null,
    // Over-the-air updates only exist in store builds on phones.
    updatesEnabled: Platform.OS !== 'web' && !__DEV__ && Updates.isEnabled,
    isEmbeddedLaunch: Updates.isEmbeddedLaunch,
    updateId: Updates.updateId,
    createdAt: Updates.createdAt,
  });
}
