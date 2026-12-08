import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router, type Href } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { supabase } from './supabase';

/**
 * Push notifications through Expo. The server sends them (the database queues them
 * to Expo's push service), so the app only has to register this device's token.
 * Push needs a development or store build; web never registers. Emulators with Google
 * Play can receive pushes too; where a device can't (e.g. some simulators), getting the
 * token fails and registerForPush reports 'unavailable'.
 */

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/**
 * This phone and push:
 * - on: allowed, and this phone's token is registered
 * - ask: not allowed yet, and the app can still show the system prompt
 * - blocked: turned off; only the phone's Settings can turn it back on
 * - failed: allowed, but registering this phone failed (see lastPushError)
 * - unavailable: web, or a build without push
 */
export type PushState = 'on' | 'ask' | 'blocked' | 'failed' | 'unavailable';

const projectId = (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)
  ?.projectId;

const canPush = () => Platform.OS !== 'web' && !!projectId;

let lastError: string | null = null;

/** Why registering this phone last failed (shown in Push settings), or null. */
export const lastPushError = () => lastError;

/**
 * Registers this device for push and reports its state. With `ask`, shows the system
 * prompt if it still can (when they set a reminder, or tap "Turn on").
 */
export async function registerForPush({ ask }: { ask: boolean }): Promise<PushState> {
  if (!canPush()) return 'unavailable';

  // Android 13+ only shows the permission prompt once the app has a notification
  // channel, so create it before asking.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Arriv',
      importance: AndroidImportance.DEFAULT,
    });
  }

  let permission = await Notifications.getPermissionsAsync();
  if (permission.status !== 'granted' && ask && permission.canAskAgain) {
    permission = await Notifications.requestPermissionsAsync();
  }
  if (permission.status !== 'granted') return permission.canAskAgain ? 'ask' : 'blocked';

  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    const { error } = await supabase.rpc('register_push_token', {
      p_token: token,
      p_platform: Platform.OS === 'ios' ? 'ios' : 'android',
    });
    if (error) throw error;
    lastError = null;
    return 'on';
  } catch (e) {
    // e.g. Firebase missing from an Android build, or no network. Kept so Push
    // settings can show it instead of failing silently.
    lastError = e instanceof Error ? e.message : String(e);
    return 'failed';
  }
}

/** Stops pushes to this device for the person signing out. Call before signOut(). */
export async function unregisterPush(): Promise<void> {
  if (!canPush()) return;
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await supabase.from('push_tokens').delete().eq('token', token);
  } catch {
    // Signing out must never fail because of push.
  }
}

/** This phone's push state, registering its token again if push is allowed. */
export const pushState = () => registerForPush({ ask: false });

const PROMPT_DISMISSED = 'push-prompt-dismissed';

/** Whether the person tapped "Not now" on the Home card (per phone). */
export async function pushPromptDismissed(): Promise<boolean> {
  if (!canPush()) return true;
  try {
    return (await SecureStore.getItemAsync(PROMPT_DISMISSED)) === '1';
  } catch {
    return false;
  }
}

export async function dismissPushPrompt(): Promise<void> {
  try {
    await SecureStore.setItemAsync(PROMPT_DISMISSED, '1');
  } catch {
    // Only a convenience: the card shows again next time.
  }
}

/** Re-check push when the app comes back (e.g. from the phone's Settings). */
export function useRecheckPushOnFocus(recheck: () => void) {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') recheck();
    });
    return () => sub.remove();
  }, [recheck]);
}

const openFrom = (response: Notifications.NotificationResponse | null) => {
  const url = response?.notification.request.content.data?.url;
  // Only in-app paths, e.g. "/journey/<id>".
  if (typeof url === 'string' && url.startsWith('/') && !url.startsWith('//')) {
    router.push(url as Href);
  }
};

/**
 * While signed in: refresh this device's token if push is already allowed, and open
 * the right screen when a notification is tapped (also when it launched the app).
 */
export function usePushNotifications() {
  useEffect(() => {
    void registerForPush({ ask: false });
    if (Platform.OS === 'web') return;
    void Notifications.getLastNotificationResponseAsync().then(openFrom);
    const sub = Notifications.addNotificationResponseReceivedListener(openFrom);
    return () => sub.remove();
  }, []);
}
