import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/ds';
import {
  arrivalAnswered,
  cityAnswered,
  ONBOARDING_STEPS,
  useOnboarding,
} from '@/features/onboarding/store';
import { useSaveProfile } from '@/features/profile/api';
import { CityField } from '@/features/profile/components/CityField';
import { StepLayout } from '@/features/shared/StepLayout';

/**
 * Step 4: where you're based, or (not here yet) where you're heading, which can be "Not
 * sure yet". Saves everything collected so far (without finishing onboarding), so the
 * next step can suggest crews from the saved city, visa and home country.
 */
export default function CityStep() {
  const { t } = useTranslation();
  const state = useOnboarding();
  const save = useSaveProfile();
  const city = state.city.trim();
  const notYet = state.landed === 'notYet';
  const hasVisa = !!(state.visaSubclass || state.visaLabel.trim());

  const next = () =>
    save.mutate(
      {
        visa: {
          visa_subclass: state.visaSubclass || null,
          visa_label: state.visaLabel.trim() || null,
          status: hasVisa ? state.visaStatus : null,
          visibility: state.visibility,
        },
        profile: { origin_country: state.origin, arrived_on: state.arrivedOn, city: city || null },
      },
      { onSuccess: () => router.push('/crews') },
    );

  return (
    <StepLayout
      total={ONBOARDING_STEPS}
      step={4}
      title={notYet ? t('onboarding.city.titleNotYet') : t('onboarding.city.title')}
      body={notYet ? t('onboarding.city.bodyNotYet') : t('onboarding.city.body')}
      primary={{
        label: t('common.continue'),
        disabled: !cityAnswered(state) || !state.origin || !arrivalAnswered(state),
        loading: save.isPending,
        onPress: next,
      }}
      error={save.error ? t('common.error') : undefined}
    >
      {notYet && (
        <View style={styles.unsure}>
          <Chip
            label={t('onboarding.city.unsure')}
            selected={state.cityUnsure && !city}
            onPress={() => state.set({ city: '', cityUnsure: true })}
          />
        </View>
      )}
      <CityField value={state.city} onChange={(c) => state.set({ city: c, cityUnsure: false })} />
    </StepLayout>
  );
}

const styles = StyleSheet.create({
  unsure: { alignSelf: 'stretch' },
});
