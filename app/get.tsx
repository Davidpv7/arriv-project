import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';

import { useSession } from '@/features/auth/session';
import { useMyProfile } from '@/features/profile/api';
import { linkDestination, deviceFromUserAgent } from '@/lib/shareLinks';
import { APP_STORE_URL, PLAY_STORE_URL } from '@/lib/storeLinks';
import { colors } from '@/theme/tokens';

/**
 * The smart "get Arriv" link people share (arrivsocial.com/get, optionally ?visa=186).
 * A phone browser goes to its store (Android stays on the website until Arriv is on
 * Google Play). Anyone else, and the app itself, carries on into Arriv: signed in, to the
 * visa's stats if the link names one; signed out, to Welcome, and the root layout
 * remembers the visa for after sign-up.
 */
export default function GetArriv() {
  const { visa } = useLocalSearchParams<{ visa?: string }>();
  const { session } = useSession();
  const profile = useMyProfile();
  const [toStore, setToStore] = useState(() => storeForThisBrowser());

  useEffect(() => {
    if (!toStore) return;
    window.location.replace(toStore);
    // If the store doesn't open (blocked, or back pressed), carry on into Arriv.
    const fallback = setTimeout(() => setToStore(null), 2500);
    return () => clearTimeout(fallback);
  }, [toStore]);

  if (toStore) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.navy} />
      </View>
    );
  }
  const inApp = !!session && !!profile.data?.onboarded_at;
  const to = inApp ? linkDestination(`/get?visa=${visa ?? ''}`) : null;
  return <Redirect href={(to ?? '/') as Href} />;
}

function storeForThisBrowser(): string | null {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return null;
  const device = deviceFromUserAgent(navigator.userAgent, navigator.maxTouchPoints);
  if (device === 'ios') return APP_STORE_URL;
  if (device === 'android') return PLAY_STORE_URL;
  return null;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
