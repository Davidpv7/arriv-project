import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Chip, DateField, Text } from '@/components/ds';
import {
  arrivalAnswered,
  ONBOARDING_STEPS,
  useOnboarding,
  type Landed,
} from '@/features/onboarding/store';
import { arrivalSchema, plannedArrivalSchema } from '@/features/profile/schemas';
import { StepLayout } from '@/features/shared/StepLayout';
import { useErrorText } from '@/i18n/useErrorText';
import { space } from '@/theme/tokens';

/**
 * Step 3: in Australia already (the day you landed) or not yet (the day you plan to, or
 * "Not sure yet"). A planned date counts down on the boarding pass and becomes Day 1.
 */
export default function ArrivalStep() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const state = useOnboarding();
  const { landed, arrivedOn, arrivalUnsure, set } = state;
  const [error, setError] = useState<string>();
  // Bumped to clear the date field (it keeps half-typed input while its value is empty).
  const [dateKey, setDateKey] = useState(0);

  const choose = (next: Landed) => {
    if (next === landed) return;
    setError(undefined);
    setDateKey((k) => k + 1);
    // A landing date and a planned date are different answers: start the date again.
    set({
      landed: next,
      arrivedOn: null,
      arrivalUnsure: false,
      // Not here yet usually means the visa is still ahead; they can change it next step.
      visaStatus: next === 'notYet' ? 'planning' : 'granted',
      cityUnsure: false,
    });
  };

  const next = () => {
    if (landed === 'notYet' && arrivalUnsure && !arrivedOn) return router.push('/visa');
    const schema = landed === 'here' ? arrivalSchema : plannedArrivalSchema;
    const parsed = schema.safeParse(arrivedOn ?? '');
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }
    router.push('/visa');
  };

  return (
    <StepLayout
      total={ONBOARDING_STEPS}
      step={3}
      title={t('onboarding.arrival.title')}
      body={t('onboarding.arrival.body')}
      primary={{ label: t('common.continue'), disabled: !arrivalAnswered(state), onPress: next }}
    >
      <View style={styles.chips} accessibilityRole="radiogroup">
        <Chip
          label={t('onboarding.arrival.here')}
          selected={landed === 'here'}
          onPress={() => choose('here')}
        />
        <Chip
          label={t('onboarding.arrival.notYet')}
          selected={landed === 'notYet'}
          onPress={() => choose('notYet')}
        />
      </View>

      {landed && (
        <View style={styles.group}>
          <DateField
            key={dateKey}
            label={
              landed === 'here'
                ? t('onboarding.arrival.landedLabel')
                : t('onboarding.arrival.plannedLabel')
            }
            value={arrivedOn}
            onChange={(v) => {
              setError(undefined);
              set({ arrivedOn: v, arrivalUnsure: false });
            }}
            parts={{ day: t('date.day'), month: t('date.month'), year: t('date.year') }}
            error={errorText(error)}
          />
          {landed === 'notYet' && (
            <>
              <Chip
                label={t('onboarding.arrival.unsure')}
                selected={arrivalUnsure && !arrivedOn}
                onPress={() => {
                  setError(undefined);
                  setDateKey((k) => k + 1);
                  set({ arrivedOn: null, arrivalUnsure: true });
                }}
              />
              <Text variant="meta" color="muted">
                {t('onboarding.arrival.plannedHint')}
              </Text>
            </>
          )}
        </View>
      )}
    </StepLayout>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignSelf: 'stretch' },
  group: { gap: space[2], alignSelf: 'stretch' },
});
