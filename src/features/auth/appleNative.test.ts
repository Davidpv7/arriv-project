import * as AppleAuthentication from 'expo-apple-authentication';

import { supabase } from '@/lib/supabase';

import { appleDisplayName, appleRevocationCode, signInWithAppleSheet } from './appleNative';

jest.mock('expo-apple-authentication', () => ({
  signInAsync: jest.fn(),
  AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
}));
jest.mock('expo-crypto', () => ({
  randomUUID: () => 'raw-nonce',
  digestStringAsync: async (_: string, value: string) => `hash(${value})`,
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
}));
jest.mock('@/lib/supabase', () => ({ supabase: { auth: { signInWithIdToken: jest.fn() } } }));

const sheet = jest.mocked(AppleAuthentication.signInAsync);
const idToken = jest.mocked(supabase.auth.signInWithIdToken);
const credential = (over: object) =>
  ({ identityToken: 'id-token', authorizationCode: 'code', fullName: null, ...over }) as Awaited<
    ReturnType<typeof AppleAuthentication.signInAsync>
  >;
const name = (givenName: string | null, familyName: string | null) =>
  credential({ fullName: { givenName, familyName } });
const cancelled = Object.assign(new Error('closed'), { code: 'ERR_REQUEST_CANCELED' });

beforeEach(() => {
  jest.clearAllMocks();
  idToken.mockResolvedValue({ error: null } as never);
});

it('builds a name from what Apple sends, if anything', () => {
  expect(appleDisplayName(name('Ana', 'Costa'))).toBe('Ana Costa');
  expect(appleDisplayName(name('Ana', null))).toBe('Ana');
  expect(appleDisplayName(credential({}))).toBe('');
});

it('gives Apple the hashed nonce and Supabase the raw one', async () => {
  sheet.mockResolvedValue(name('Ana', 'Costa'));
  const onName = jest.fn();
  await expect(signInWithAppleSheet(onName)).resolves.toBe(true);
  expect(sheet).toHaveBeenCalledWith(expect.objectContaining({ nonce: 'hash(raw-nonce)' }));
  expect(idToken).toHaveBeenCalledWith({
    provider: 'apple',
    token: 'id-token',
    nonce: 'raw-nonce',
  });
  expect(onName).toHaveBeenCalledWith('Ana Costa');
});

it('treats closing the sheet as a cancel, not an error', async () => {
  sheet.mockRejectedValue(cancelled);
  await expect(signInWithAppleSheet(jest.fn())).resolves.toBeNull();
  expect(idToken).not.toHaveBeenCalled();
  await expect(appleRevocationCode()).resolves.toBe('cancelled');
});

it('lets someone delete their account when Apple is not working', async () => {
  sheet.mockRejectedValue(new Error('Apple is down'));
  await expect(appleRevocationCode()).resolves.toBeNull();
});
