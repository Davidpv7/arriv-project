import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { Button, Card, Chip, Header, Input, Screen, SwitchRow, Text } from '@/components/ds';
import {
  isCrewAdmin,
  useCommunity,
  useMyMemberships,
  useUpdateCommunity,
  type Community,
} from '@/features/communities/api';
import { CrewStamp } from '@/features/communities/components/CrewPreview';
import { crewEditSchema, type CrewEditValues } from '@/features/communities/schemas';
import {
  asStampColor,
  autoStampCode,
  cleanStampCode,
  countryOfFlag,
  flagFor,
  STAMP_CODE_MAX,
  STAMP_COLORS,
} from '@/features/feed/format';
import { CityField } from '@/features/profile/components/CityField';
import { CountryField } from '@/features/profile/components/CountryField';
import { useErrorText } from '@/i18n/useErrorText';
import { colors, space } from '@/theme/tokens';

/**
 * Edit a crew's name, description, gate city and stamp (owner and admins). Kind, visa and
 * language stay as created, and so does the link. Phone and desktop: a centred column.
 */
export default function EditCrew() {
  const { t } = useTranslation();
  const { slug = '' } = useLocalSearchParams<{ slug: string }>();
  const community = useCommunity(slug);
  const memberships = useMyMemberships();

  if (community.isPending || memberships.isPending) {
    return (
      <Screen>
        <ActivityIndicator color={colors.navy} />
      </Screen>
    );
  }
  const crew = community.data;
  if (!crew || !isCrewAdmin(memberships.data?.get(crew.id))) {
    return (
      <Screen scroll>
        <Header
          onBack={() => goBack(slug)}
          backLabel={t('common.back')}
          title={t('communities.notFound')}
        />
      </Screen>
    );
  }
  return <EditCrewForm crew={crew} />;
}

const goBack = (slug: string) =>
  router.canGoBack() ? router.back() : router.replace(`/community/${slug}`);

type CodeMode = 'letters' | 'flag';

function EditCrewForm({ crew }: { crew: Community }) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const update = useUpdateCommunity();
  const { control, handleSubmit, formState, setValue } = useForm<CrewEditValues>({
    resolver: zodResolver(crewEditSchema),
    defaultValues: {
      name: crew.name,
      description: crew.description,
      kind: crew.kind,
      city: crew.city ?? '',
      stampCode: crew.stamp_code ?? '',
      stampColor: asStampColor(crew.stamp_color),
      isPrivate: crew.is_private,
    },
  });
  const errors = formState.errors;
  const values = useWatch({ control });
  const [mode, setMode] = useState<CodeMode>(
    countryOfFlag(crew.stamp_code ?? '') ? 'flag' : 'letters',
  );

  const stampSource = {
    name: values.name?.trim() || crew.name,
    kind: crew.kind,
    city: values.city?.trim() || null,
    language: crew.language,
    visa_subclass: crew.visa_subclass,
    stamp_code: values.stampCode || null,
  };
  const { stamp_code: _chosen, ...autoSource } = stampSource;
  const auto = autoStampCode(autoSource);

  const onSubmit = handleSubmit((v) =>
    update.mutate(
      {
        id: crew.id,
        name: v.name,
        description: v.description,
        city: v.city || null,
        stamp_code: v.stampCode || null,
        stamp_color: v.stampColor,
        is_private: v.isPrivate,
      },
      { onSuccess: () => goBack(crew.slug) },
    ),
  );

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen scroll>
        <View style={styles.stack}>
          <Header
            onBack={() => goBack(crew.slug)}
            backLabel={t('common.back')}
            eyebrow={crew.name}
            title={t('communities.edit.title')}
          />
          <CrewStamp crew={stampSource} color={values.stampColor ?? 'tangerine'} />

          <Controller
            control={control}
            name="name"
            render={({ field }) => (
              <Input
                label={t('communities.wizard.name.label')}
                hint={t('communities.edit.nameHint')}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errorText(errors.name?.message)}
                maxLength={40}
              />
            )}
          />
          <Controller
            control={control}
            name="description"
            render={({ field }) => (
              <Input
                label={t('communities.wizard.about.label')}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errorText(errors.description?.message)}
                multiline
                maxLength={500}
              />
            )}
          />
          <Controller
            control={control}
            name="city"
            render={({ field }) => (
              <View style={styles.group}>
                <Text variant="label" color="muted">
                  {t('communities.wizard.details.gate')}
                </Text>
                {crew.kind !== 'city' && (
                  <Chip
                    label={t('communities.create.australiaWide')}
                    selected={!field.value}
                    onPress={() => field.onChange('')}
                  />
                )}
                <CityField
                  value={field.value}
                  onChange={field.onChange}
                  error={errorText(errors.city?.message)}
                />
              </View>
            )}
          />

          <Controller
            control={control}
            name="stampCode"
            render={({ field }) => (
              <View style={styles.group}>
                <Text variant="label" color="muted">
                  {t('communities.wizard.stamp.code')}
                </Text>
                <View style={styles.chips} accessibilityRole="radiogroup">
                  {(['letters', 'flag'] as const).map((m) => (
                    <Chip
                      key={m}
                      label={t(`communities.wizard.stamp.${m}`)}
                      selected={mode === m}
                      onPress={() => {
                        if (m === mode) return;
                        setMode(m);
                        field.onChange('');
                      }}
                    />
                  ))}
                </View>
                {mode === 'letters' ? (
                  <Input
                    label={t('communities.wizard.stamp.lettersLabel')}
                    value={field.value}
                    placeholder={auto}
                    onChangeText={(v) => field.onChange(cleanStampCode(v))}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    maxLength={STAMP_CODE_MAX}
                    hint={t('communities.wizard.stamp.lettersHint', { code: auto })}
                    error={errorText(errors.stampCode?.message)}
                  />
                ) : (
                  <CountryField
                    label={t('communities.wizard.stamp.flagLabel')}
                    value={countryOfFlag(field.value)}
                    onChange={(alpha2) => field.onChange(alpha2 ? flagFor(alpha2) : '')}
                  />
                )}
              </View>
            )}
          />

          <View style={styles.group}>
            <Text variant="label" color="muted">
              {t('communities.wizard.stamp.colour')}
            </Text>
            <View style={styles.chips} accessibilityRole="radiogroup">
              {STAMP_COLORS.map((c) => (
                <Chip
                  key={c}
                  label={t(`communities.colors.${c}`)}
                  selected={values.stampColor === c}
                  onPress={() => setValue('stampColor', c, { shouldDirty: true })}
                />
              ))}
            </View>
          </View>

          <Controller
            control={control}
            name="isPrivate"
            render={({ field }) => (
              <Card flush>
                <SwitchRow
                  label={t('communities.private.switch')}
                  description={t('communities.private.switchHint')}
                  value={field.value}
                  onValueChange={field.onChange}
                />
              </Card>
            )}
          />

          {update.error ? (
            <Text variant="meta" color="rust" accessibilityLiveRegion="polite">
              {t('common.error')}
            </Text>
          ) : null}
          <Button
            label={t('common.save')}
            size="lg"
            fullWidth
            loading={update.isPending}
            onPress={() => void onSubmit()}
          />
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stack: { gap: space[4] },
  group: { gap: space[2], alignSelf: 'stretch' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
});
