import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

/** iPhone uses Apple's own sign-in sheet; Android and web go through the browser. */
export const hasNativeApple = Platform.OS === 'ios';

type NamedCredential = Pick<AppleAuthentication.AppleAuthenticationCredential, 'fullName'>;

/** "Ana Costa" from Apple's name parts. Apple sends them only the first time someone signs in. */
export function appleDisplayName({ fullName }: NamedCredential): string {
  return [fullName?.givenName, fullName?.familyName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ')
    .slice(0, 50);
}

const isCancel = (error: unknown) =>
  error instanceof Error && 'code' in error && error.code === 'ERR_REQUEST_CANCELED';

/**
 * Opens Apple's sheet and signs in to Supabase with the result. Null if they closed the sheet.
 * `onName` gets the name before the session exists, so onboarding can already prefill it.
 */
export async function signInWithAppleSheet(onName: (name: string) => void): Promise<true | null> {
  // Apple signs the hash into its token and Supabase checks it against the raw value,
  // so a stolen token can't be replayed.
  const nonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });
  } catch (error) {
    if (isCancel(error)) return null;
    throw error;
  }
  if (!credential.identityToken) throw new Error('Apple returned no identity token');
  onName(appleDisplayName(credential));
  const { error } = await supabase.auth.signInWithIdToken({
    provider: 'apple',
    token: credential.identityToken,
    nonce,
  });
  if (error) throw error;
  return true;
}

/**
 * Asks Apple for a fresh one-time code, which the server uses to disconnect Arriv from the
 * person's Apple Account when they delete theirs. 'cancelled' if they closed the sheet; null if
 * Apple couldn't help (deleting must still work then).
 */
export async function appleRevocationCode(): Promise<string | 'cancelled' | null> {
  try {
    const { authorizationCode } = await AppleAuthentication.signInAsync();
    return authorizationCode;
  } catch (error) {
    return isCancel(error) ? 'cancelled' : null;
  }
}
