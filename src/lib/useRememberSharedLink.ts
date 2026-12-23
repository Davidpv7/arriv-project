import { useEffect } from 'react';
import { Linking, Platform } from 'react-native';

import { rememberLink } from './pendingLink';

/**
 * While someone can't see the app yet (signed out, or still onboarding), remember the
 * shared link they opened, so they land there afterwards and not on Home. Once they're
 * in, links open directly and anything remembered is used by `index`.
 */
export function useRememberSharedLink(ready: boolean, inApp: boolean) {
  useEffect(() => {
    if (!ready || inApp) return;
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') {
        rememberLink(window.location.pathname + window.location.search);
      }
      return;
    }
    void Linking.getInitialURL().then(rememberLink);
    const sub = Linking.addEventListener('url', ({ url }) => rememberLink(url));
    return () => sub.remove();
    // Only the first check counts on the web: the router changes the address afterwards.
  }, [ready, inApp]);
}
