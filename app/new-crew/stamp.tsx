import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Card, Chip, Input, Notice, SwitchRow, Text } from '@/components/ds';
import { useCreateCommunity } from '@/features/communities/api';
import { CrewBoardPreview, CrewStamp } from '@/features/communities/components/CrewPreview';
import {
  crewStampSource,
  NEW_CREW_STEPS,
  stampCodeError,
  useNewCrew,
} from '@/features/communities/newCrewStore';
import {
  autoStampCode,
  cleanStampCode,
  countryOfFlag,
  flagFor,
  STAMP_CODE_MAX,
  STAMP_COLORS,
} from '@/features/feed/format';
import { CountryField } from '@/features/profile/components/CountryField';
import { StepLayout } from '@/features/shared/StepLayout';
import { space } from '@/theme/tokens';

type CodeMode = 'letters' | 'flag';

/**
 * Last step: the stamp's code (letters or a flag) and colour, the board preview, public or
 * private, create.
 */
export default function CrewStampStep() {
  const { t } = useTranslation();
  const crew = useNewCrew();
  const create = useCreateCommunity();
  const [mode, setMode] = useState<CodeMode>(countryOfFlag(crew.stampCode) ? 'flag' : 'letters');
  const [codeError, setCodeError] = useState<string>();

  const source = crewStampSource(crew);
  const auto = autoStampCode(source);

  const switchMode = (next: CodeMode) => {
    if (next === mode) return;
    setMode(next);
    setCodeError(undefined);
    crew.set({ stampCode: '' });
  };

  const submit = () => {
    const e = stampCodeError(crew.stampCode);
    if (e) return setCodeError(t(e));
    create.mutate(
      {
        name: crew.name.trim(),
        description: crew.description.trim(),
        kind: crew.kind,
        city: crew.city.trim() || null,
        language: crew.kind === 'language' ? crew.language || null : null,
        visa_subclass: crew.kind === 'visa' ? crew.visaSubclass || null : null,
        tags: [],
        stamp_color: crew.stampColor,
        stamp_code: crew.stampCode || null,
        is_private: crew.isPrivate,
      },
      {
        onSuccess: (slug) => {
          crew.reset();
          // Replace the wizard with the new crew; Back goes to the departures board.
          router.dismissTo('/communities');
          router.push(`/community/${slug}`);
        },
      },
    );
  };

  return (
    <StepLayout
      step={5}
      total={NEW_CREW_STEPS}
      title={t('communities.wizard.stamp.title')}
      body={t('communities.wizard.stamp.body')}
      primary={{
        label: t('communities.wizard.stamp.create'),
        loading: create.isPending,
        onPress: submit,
      }}
      error={create.error ? t('common.error') : undefined}
    >
      <CrewStamp crew={source} color={crew.stampColor} />

      <View style={styles.group}>
        <Text variant="label" color="muted">
          {t('communities.wizard.stamp.code')}
        </Text>
        <View style={styles.chips} accessibilityRole="radiogroup">
          <Chip
            label={t('communities.wizard.stamp.letters')}
            selected={mode === 'letters'}
            onPress={() => switchMode('letters')}
          />
          <Chip
            label={t('communities.wizard.stamp.flag')}
            selected={mode === 'flag'}
            onPress={() => switchMode('flag')}
          />
        </View>
        {mode === 'letters' ? (
          <Input
            label={t('communities.wizard.stamp.lettersLabel')}
            value={crew.stampCode}
            placeholder={auto}
            onChangeText={(v) => {
              setCodeError(undefined);
              crew.set({ stampCode: cleanStampCode(v) });
            }}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={STAMP_CODE_MAX}
            hint={t('communities.wizard.stamp.lettersHint', { code: auto })}
            error={codeError}
          />
        ) : (
          <CountryField
            label={t('communities.wizard.stamp.flagLabel')}
            value={countryOfFlag(crew.stampCode)}
            onChange={(alpha2) => crew.set({ stampCode: alpha2 ? flagFor(alpha2) : '' })}
          />
        )}
      </View>

      <View style={styles.group}>
        <Text variant="label" color="muted">
          {t('communities.wizard.stamp.colour')}
        </Text>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {STAMP_COLORS.map((c) => (
            <Chip
              key={c}
              label={t(`communities.colors.${c}`)}
              selected={crew.stampColor === c}
              onPress={() => crew.set({ stampColor: c })}
            />
          ))}
        </View>
      </View>
      <CrewBoardPreview name={crew.name} city={crew.city} />
      <View style={styles.group}>
        <Card flush>
          <SwitchRow
            label={t('communities.private.switch')}
            description={t('communities.private.switchHint')}
            value={crew.isPrivate}
            onValueChange={(isPrivate) => crew.set({ isPrivate })}
          />
        </Card>
      </View>
      <Notice eyebrow={t('notice.customsEyebrow')} body={t('communities.create.note')} tone="sky" />
    </StepLayout>
  );
}

const styles = StyleSheet.create({
  group: { gap: space[2], alignSelf: 'stretch' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
});
