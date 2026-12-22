import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, Text } from '@/components/ds';
import { colors, fonts, radius, space, touchTarget } from '@/theme/tokens';

import { useOccupationList } from '../api';
import { OccupationPicker } from './OccupationPicker';

type Props = {
  /** ANZSCO code, or '' for none. */
  value: string;
  onChange: (code: string) => void;
  error?: string;
};

/** The occupation on a skilled visa stamp: looks like a field, opens a search. */
export function OccupationField({ value, onChange, error }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const list = useOccupationList(!!value);
  const title = list.data?.find((o) => o.code === value)?.title;

  return (
    <View style={styles.wrap}>
      <View style={styles.labelRow}>
        <Text variant="label" color="muted">
          {t('occupations.label')}
        </Text>
        <Text variant="label" color="muted">
          {t('occupations.optional')}
        </Text>
      </View>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={
          value
            ? t('occupations.fieldA11y', { title: title ?? value, code: value })
            : t('occupations.choose')
        }
        style={({ pressed }) => [
          styles.field,
          { borderColor: error ? colors.rust : colors.rule },
          pressed && styles.pressed,
        ]}
      >
        <View style={styles.text}>
          {value ? (
            <>
              <Text style={styles.value} numberOfLines={2}>
                {title ?? value}
              </Text>
              <Text variant="meta" color="muted">
                {t('occupations.code', { code: value })}
              </Text>
            </>
          ) : (
            <Text style={[styles.value, styles.placeholder]}>{t('occupations.choose')}</Text>
          )}
        </View>
        <Icon name="search" size={20} color="muted" />
      </Pressable>
      {error ? (
        <Text variant="meta" color="rust" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : (
        <Text variant="meta" color="muted">
          {t('occupations.hint')}
        </Text>
      )}
      <OccupationPicker
        visible={open}
        selected={value || null}
        onPick={(code) => {
          setOpen(false);
          onChange(code ?? '');
        }}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[1] + 2, alignSelf: 'stretch' },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between' },
  field: {
    minHeight: touchTarget + 4,
    borderRadius: radius.ticket,
    borderWidth: 2,
    backgroundColor: colors.card,
    paddingHorizontal: space[4] + 2,
    paddingVertical: space[2],
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
  },
  pressed: { opacity: 0.85 },
  text: { flex: 1, gap: 2 },
  value: { color: colors.navy, fontFamily: fonts.sans600, fontSize: 15 },
  placeholder: { color: colors.muted },
});
