import { Platform } from 'react-native';

import { linkDestination } from './shareLinks';

/**
 * Where a shared link was taking someone who wasn't signed in yet (a crew, a visa's
 * stats). Kept until they've signed in and finished onboarding, then used once.
 * The web keeps it in localStorage for a day, because the sign-up email link often
 * opens a new tab; phones keep it in memory.
 */

const KEY = 'arriv.pendingLink';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

let memory: string | null = null;

const webStorage = (): Storage | null => {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

/** Remember where `link` leads, if it's one of ours. Other links are ignored. */
export function rememberLink(link: string | null | undefined) {
  const to = linkDestination(link);
  if (!to) return;
  memory = to;
  webStorage()?.setItem(KEY, JSON.stringify({ to, at: Date.now() }));
}

/** The remembered destination, if any (still valid and under a day old). */
export function pendingLink(): string | null {
  if (memory) return memory;
  const storage = webStorage();
  if (!storage) return null;
  try {
    const saved = JSON.parse(storage.getItem(KEY) ?? 'null') as {
      to?: unknown;
      at?: unknown;
    } | null;
    if (saved && typeof saved.to === 'string' && typeof saved.at === 'number') {
      // Check again: never trust what's in storage.
      if (Date.now() - saved.at < MAX_AGE_MS) return linkDestination(saved.to);
    }
  } catch {
    // Unreadable: ignore it.
  }
  return null;
}

/** Forget it, once it has been used (or the link opened directly). */
export function clearPendingLink() {
  memory = null;
  webStorage()?.removeItem(KEY);
}
