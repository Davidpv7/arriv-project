import '@/i18n';

import { DMMono_500Medium } from '@expo-google-fonts/dm-mono/500Medium';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { Nunito_900Black } from '@expo-google-fonts/nunito/900Black';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { KeyboardDoneBar } from '@/components/ds';

import { SessionProvider, useSession } from '@/features/auth/session';
import { useMyProfile } from '@/features/profile/api';
import { startCrashReporting } from '@/lib/crashReporting';
import { queryClient } from '@/lib/query-client';
import { colors } from '@/theme/tokens';
import { useDocumentTitle } from '@/lib/documentTitle';
import { useRememberSharedLink } from '@/lib/useRememberSharedLink';

startCrashReporting();
void SplashScreen.preventAutoHideAsync();

// When a guard blocks a route, fall back to `index`, which sends the person to the right place.
export const unstable_settings = { anchor: 'index' };

/**
 * Who sees what:
 * - signed out → (auth)
 * - signed in, onboarding not finished → (onboarding)
 * - signed in and onboarded → (tabs) and the rest of the app
 * `index` (the redirector), `ds` and `auth/callback` are reachable in every state.
 */
function RootNavigator({ fontsReady }: { fontsReady: boolean }) {
  const { session, isLoading } = useSession();
  useDocumentTitle(); // web: "Chat · Arriv" in the browser tab
  const profile = useMyProfile();
  const signedIn = !!session;
  const profileReady = !signedIn || profile.isSuccess || profile.isError;
  const onboarded = !!profile.data?.onboarded_at;
  const ready = fontsReady && !isLoading && profileReady;
  useRememberSharedLink(ready, signedIn && onboarded);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}>
      {/* Leaf screens (not groups) so a guard redirect lands on a real page, e.g. /welcome. */}
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen
          name="(auth)/welcome"
          options={{ contentStyle: { backgroundColor: colors.navy } }}
        />
        <Stack.Screen name="(auth)/sign-in" />
        <Stack.Screen name="(auth)/sign-up" />
        <Stack.Screen name="(auth)/check-email" />
        <Stack.Screen name="(auth)/forgot-password" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !onboarded}>
        <Stack.Screen name="(onboarding)/handle" />
        <Stack.Screen name="(onboarding)/origin" />
        <Stack.Screen name="(onboarding)/arrival" />
        <Stack.Screen name="(onboarding)/visa" />
        <Stack.Screen name="(onboarding)/city" />
        <Stack.Screen name="(onboarding)/crews" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && onboarded}>
        {/* Tabs hold their own stacks (home, crews, profiles, posts, settings…); the tab bar
            stays visible there. Below are full-screen tasks that cover it. */}
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="new-crew/name" />
        <Stack.Screen name="new-crew/kind" />
        <Stack.Screen name="new-crew/details" />
        <Stack.Screen name="new-crew/about" />
        <Stack.Screen name="new-crew/stamp" />
        <Stack.Screen name="new-stamp/kind" />
        <Stack.Screen name="new-stamp/when" />
        <Stack.Screen name="new-stamp/details" />
        <Stack.Screen name="new-stamp/remind" />
        <Stack.Screen name="new-stamp/visibility" />
        <Stack.Screen name="new-stamp/notes" />
        <Stack.Screen name="compose" options={{ presentation: 'modal' }} />
        <Stack.Screen name="share-card" options={{ presentation: 'modal' }} />
      </Stack.Protected>
      <Stack.Screen name="index" />
      <Stack.Screen name="auth/callback" />
      {/* Reached from a reset email (signed in by the link) or Settings; checks itself. */}
      <Stack.Screen name="reset-password" />
      <Stack.Screen name="ds" />
      {/* Public legal pages: open signed in or out (the app stores link to them). */}
      <Stack.Screen name="privacy" />
      <Stack.Screen name="terms" />
      <Stack.Screen name="guidelines" />
      <Stack.Screen name="delete-account" />
      <Stack.Screen name="child-safety" />
      {/* The smart "get Arriv" link people share: sends phones to their store. */}
      <Stack.Screen name="get" />
    </Stack>
  );
}

/** iPhone: the "Done" bar every text field shows above the keyboard. */
function DoneBar() {
  const { t } = useTranslation();
  return <KeyboardDoneBar label={t('common.done')} />;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Nunito_900Black,
    DMMono_500Medium,
  });

  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <StatusBar style="dark" />
        <RootNavigator fontsReady={fontsLoaded || !!fontError} />
        <DoneBar />
      </SessionProvider>
    </QueryClientProvider>
  );
}
