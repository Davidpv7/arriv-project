import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { Input, Text } from '@/components/ds';
import { useSignOut } from '@/features/auth/api';
import { useSession, useSignInMethods } from '@/features/auth/session';
import { useErrorText } from '@/i18n/useErrorText';
import { ONBOARDING_STEPS, useOnboarding } from '@/features/onboarding/store';
import { useHandleStatus, useMyProfile, useSaveProfile } from '@/features/profile/api';
import { HandleField } from '@/features/profile/components/HandleField';
import { handleSaveErrorKey, isWellFormedHandle } from '@/features/profile/handles';
import { StepLayout } from '@/features/shared/StepLayout';
import { colors, space, touchTarget } from '@/theme/tokens';

/** What the database calls a new account when Google or Apple didn't send a name. */
const NO_NAME = 'Traveller';

/**
 * Step 1: pick a handle. It starts as the one made from your name; saving it now
 * (not at the end) means a handle someone else just took shows up right here.
 * People who joined with Google or Apple also check their name here, because they never
 * typed one. Changes during onboarding are free; after that, once every 30 days.
 */
export default function HandleStep() {
  const { data: profile } = useMyProfile();
  const appleName = useOnboarding((s) => s.name);
  const methods = useSignInMethods();
  if (!profile) return <ActivityIndicator color={colors.navy} />;
  const known = profile.display_name === NO_NAME ? '' : profile.display_name;
  return (
    <HandleForm
      current={profile.handle}
      currentName={appleName || known}
      askName={!methods.includes('email')}
    />
  );
}

function HandleForm({
  current,
  currentName,
  askName,
}: {
  current: string;
  currentName: string;
  askName: boolean;
}) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const save = useSaveProfile();
  const [value, setValue] = useState(current);
  const [formatError, setFormatError] = useState(false);
  const [name, setName] = useState(currentName);
  const [nameError, setNameError] = useState(false);
  const status = useHandleStatus(value, current);
  const handle = value.trim();

  const next = () => {
    const nameMissing = askName && !name.trim();
    setNameError(nameMissing);
    if (!isWellFormedHandle(handle)) return setFormatError(true);
    if (nameMissing) return;
    if (handle === current && !askName) return router.push('/origin');
    const changes = {
      ...(handle === current ? {} : { handle }),
      ...(askName ? { display_name: name.trim() } : {}),
    };
    save.mutate({ profile: changes }, { onSuccess: () => router.push('/origin') });
  };

  const saveError = save.error ? handleSaveErrorKey(save.error) : null;
  const error = formatError
    ? errorText('profile.errors.handle')
    : saveError && !save.isPending
      ? errorText(saveError)
      : undefined;

  return (
    <StepLayout
      total={ONBOARDING_STEPS}
      step={1}
      title={t(askName ? 'onboarding.handle.titleWithName' : 'onboarding.handle.title')}
      body={t(askName ? 'onboarding.handle.bodyWithName' : 'onboarding.handle.body')}
      primary={{
        label: t('common.continue'),
        disabled: status === 'taken' || status === 'checking',
        loading: save.isPending,
        onPress: next,
      }}
      error={save.error && !saveError ? t('common.error') : undefined}
      footer={<WrongAccount />}
    >
      {askName ? (
        <Input
          label={t('auth.fields.name')}
          placeholder={t('auth.fields.namePlaceholder')}
          hint={t('auth.fields.nameHint')}
          value={name}
          onChangeText={(v) => {
            setName(v);
            setNameError(false);
          }}
          error={nameError ? errorText('auth.errors.nameRequired') : undefined}
          autoComplete="name"
          textContentType="name"
          maxLength={50}
        />
      ) : null}
      <HandleField
        value={value}
        onChange={(v) => {
          setValue(v);
          setFormatError(false);
          save.reset();
        }}
        status={status}
        hint={t('onboarding.handle.hint')}
        error={error}
        onSubmitEditing={next}
      />
    </StepLayout>
  );
}

/**
 * The way out of a new account made by mistake, e.g. Apple with a hidden email when they
 * already had an account with a password.
 */
function WrongAccount() {
  const { t } = useTranslation();
  const { session } = useSession();
  const signOut = useSignOut();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={signOut.isPending}
      onPress={() => signOut.mutate()}
      style={styles.wrongAccount}
    >
      <Text variant="meta" color="muted" align="center">
        {t('onboarding.handle.signedInAs', { email: session?.user.email ?? '' })}
      </Text>
      <Text variant="meta" color="rust" align="center">
        {t('onboarding.handle.signOut')}
      </Text>
      {signOut.isError ? (
        <Text variant="meta" color="rust" align="center" accessibilityLiveRegion="polite">
          {t('common.error')}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrongAccount: { minHeight: touchTarget, justifyContent: 'center', paddingVertical: space[2] },
});
