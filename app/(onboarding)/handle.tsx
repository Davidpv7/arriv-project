import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';

import { useErrorText } from '@/i18n/useErrorText';
import { ONBOARDING_STEPS } from '@/features/onboarding/store';
import { useHandleStatus, useMyProfile, useSaveProfile } from '@/features/profile/api';
import { HandleField } from '@/features/profile/components/HandleField';
import { handleSaveErrorKey, isWellFormedHandle } from '@/features/profile/handles';
import { StepLayout } from '@/features/shared/StepLayout';
import { colors } from '@/theme/tokens';

/**
 * Step 1: pick a handle. It starts as the one made from your name; saving it now
 * (not at the end) means a handle someone else just took shows up right here.
 * Changes during onboarding are free; after that, once every 30 days.
 */
export default function HandleStep() {
  const { data: profile } = useMyProfile();
  if (!profile) return <ActivityIndicator color={colors.navy} />;
  return <HandleForm current={profile.handle} />;
}

function HandleForm({ current }: { current: string }) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const save = useSaveProfile();
  const [value, setValue] = useState(current);
  const [formatError, setFormatError] = useState(false);
  const status = useHandleStatus(value, current);
  const handle = value.trim();

  const next = () => {
    if (!isWellFormedHandle(handle)) return setFormatError(true);
    if (handle === current) return router.push('/origin');
    save.mutate({ profile: { handle } }, { onSuccess: () => router.push('/origin') });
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
      title={t('onboarding.handle.title')}
      body={t('onboarding.handle.body')}
      primary={{
        label: t('common.continue'),
        disabled: status === 'taken' || status === 'checking',
        loading: save.isPending,
        onPress: next,
      }}
      error={save.error && !saveError ? t('common.error') : undefined}
    >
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
