import * as Sentry from '@sentry/react-native';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';

import { scrubEvent } from './crashScrub';

/**
 * The only Sentry parts we use: catch errors, say which phone, app version and update they
 * came from, and make the code location readable. Left out on purpose: breadcrumbs (they
 * record web addresses, taps and console messages), tracing, replay, logs and feedback.
 */
const INTEGRATIONS = new Set([
  'ReactNativeErrorHandlers',
  'NativeLinkedErrors',
  'BrowserApiErrors',
  'GlobalHandlers',
  'LinkedErrors',
  'InboundFilters',
  'EventFilters',
  'FunctionToString',
  'Dedupe',
  'Release',
  'EventOrigin',
  'SdkInfo',
  'ReactNativeInfo',
  'RewriteFrames',
  'DebugMeta',
  'DeviceContext',
  'ExpoContext',
]);

/**
 * Crash reports (Sentry, stored in Germany). Off in development and when no DSN is set.
 * `scrubEvent` filters errors in our own code. A crash in native code is sent by the phone
 * without running it, so the native options below must stay off too.
 */
export function startCrashReporting() {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (!dsn || __DEV__) return;

  Sentry.init({
    dsn,
    environment: Platform.OS === 'web' ? 'web' : Updates.channel || 'local',
    integrations: (defaults) => defaults.filter(({ name }) => INTEGRATIONS.has(name)),
    beforeSend: scrubEvent,
    // Being offline isn't a bug.
    ignoreErrors: [/network request failed/i, /failed to fetch/i, /load failed/i, 'AbortError'],

    sendDefaultPii: false,
    enableAutoSessionTracking: false,
    tracePropagationTargets: [],

    maxBreadcrumbs: 0,
    beforeBreadcrumb: () => null,
    enableAutoBreadcrumbTracking: false,
    enableNetworkBreadcrumbs: false,
    enableNetworkEventBreadcrumbs: false,
    enableActivityLifecycleBreadcrumbs: false,
    enableAppLifecycleBreadcrumbs: false,
    enableSystemEventBreadcrumbs: false,
    enableAppComponentBreadcrumbs: false,

    attachScreenshot: false,
    attachViewHierarchy: false,
    enableMemoryIntrospection: false,
    enableCaptureFailedRequests: false,
    enableLogs: false,
    enableAutoPerformanceTracing: false,
    enableTurboModuleTracking: false,
  });

  // Set after init so it also reaches native crash reports. Without it, Sentry works out a
  // city from the real address, even though the project is set not to store the address.
  Sentry.setUser({ ip_address: '0.0.0.0' });
}
