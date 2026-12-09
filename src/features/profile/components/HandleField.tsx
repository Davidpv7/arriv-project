import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Input, Text } from '@/components/ds';
import type { HandleStatus } from '@/features/profile/api';
import { colors, space } from '@/theme/tokens';

type Props = {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  status: HandleStatus;
  /** Shown under the field when there's nothing live to say. */
  hint: string;
  /** Form or save error (format, taken at save time, 30-day wait). */
  error?: string;
  editable?: boolean;
  onSubmitEditing?: () => void;
};

/** Handle input with a live "available" / "taken" line under it. */
export function HandleField({
  value,
  onChange,
  onBlur,
  status,
  hint,
  error,
  editable = true,
  onSubmitEditing,
}: Props) {
  const { t } = useTranslation();
  const handle = value.trim();
  const live =
    status === 'checking'
      ? { text: t('profile.handle.checking'), color: 'muted' as const }
      : status === 'available'
        ? { text: t('profile.handle.available', { handle }), color: 'teal' as const }
        : status === 'taken'
          ? { text: t('profile.handle.taken', { handle }), color: 'rust' as const }
          : null;

  return (
    <View style={styles.wrap}>
      <Input
        label={t('profile.fields.handle')}
        hint={live || error ? undefined : hint}
        error={error}
        value={value}
        onChangeText={(v) => onChange(v.toLowerCase().replace(/^@/, ''))}
        onBlur={onBlur}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username-new"
        textContentType="username"
        maxLength={20}
        editable={editable}
        style={editable ? undefined : styles.locked}
        returnKeyType="done"
        onSubmitEditing={onSubmitEditing}
      />
      {live && !error ? (
        <Text variant="meta" color={live.color} accessibilityLiveRegion="polite">
          {live.text}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[1] },
  locked: { color: colors.muted },
});
