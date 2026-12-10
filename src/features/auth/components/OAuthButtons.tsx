import * as AppleAuthentication from 'expo-apple-authentication';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ds';
import { useErrorText } from '@/i18n/useErrorText';
import { SignUpLegalNotice } from '@/features/legal/LegalLinks';
import { radius, space } from '@/theme/tokens';

import { authErrorKey, enabledOAuthProviders, useOAuthSignIn } from '../api';
import { hasNativeApple } from '../appleNative';
import { AppleLogo, GoogleLogo } from './BrandLogos';

/**
 * Google / Apple buttons, shown only for providers switched on in .env. `showLegal` adds the
 * 18+ and terms line: on the sign-in screen these buttons can also create an account.
 */
export function OAuthButtons({ showLegal = false }: { showLegal?: boolean }) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const oauth = useOAuthSignIn();
  if (enabledOAuthProviders.length === 0) return null;

  return (
    <View style={styles.wrap}>
      {enabledOAuthProviders.map((provider) =>
        provider === 'apple' && hasNativeApple ? (
          // Apple's own button: the App Store expects its exact look and wording.
          <View key={provider} pointerEvents={oauth.isPending ? 'none' : 'auto'}>
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE_OUTLINE}
              cornerRadius={radius.pill}
              style={styles.apple}
              onPress={() => oauth.mutate(provider)}
            />
          </View>
        ) : (
          <Button
            key={provider}
            leading={provider === 'google' ? <GoogleLogo /> : <AppleLogo />}
            label={t(provider === 'google' ? 'auth.google' : 'auth.apple')}
            variant="secondary"
            fullWidth
            loading={oauth.isPending && oauth.variables === provider}
            disabled={oauth.isPending}
            onPress={() => oauth.mutate(provider)}
          />
        ),
      )}
      {oauth.error ? (
        <Text variant="meta" color="rust" accessibilityLiveRegion="polite">
          {errorText(authErrorKey(oauth.error))}
        </Text>
      ) : null}
      {showLegal ? <SignUpLegalNotice /> : null}
      <Text variant="label" color="muted" align="center">
        {t('auth.or')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[3] },
  apple: { height: 48, alignSelf: 'stretch' },
});
