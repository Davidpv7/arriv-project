import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, View } from 'react-native';

import { Button, DateField, KEYBOARD_BEHAVIOR, Text } from '@/components/ds';
import { todayIso } from '@/features/profile/places';
import { colors, radius, space } from '@/theme/tokens';

import { formatDay, grantDateError } from '../rules';

export type GrantedDateDialogProps = {
  visible: boolean;
  lodgedOn: string | null;
  onSave: (date: string) => void;
  onCancel: () => void;
  loading?: boolean;
  /** The save failed. */
  failed?: boolean;
};

/** "When was it granted?": today is filled in, so the usual case is one tap. */
export function GrantedDateDialog(props: GrantedDateDialogProps) {
  // Mounting the body only while visible resets the date each time it opens.
  return (
    <Modal visible={props.visible} transparent animationType="fade" onRequestClose={props.onCancel}>
      {props.visible && <Body {...props} />}
    </Modal>
  );
}

function Body({ lodgedOn, onSave, onCancel, loading, failed }: GrantedDateDialogProps) {
  const { t } = useTranslation();
  const [date, setDate] = useState<string | null>(todayIso());
  const [error, setError] = useState<ReturnType<typeof grantDateError>>(null);
  const save = () => {
    const problem = grantDateError(date, lodgedOn);
    setError(problem);
    if (!problem && date) onSave(date);
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={KEYBOARD_BEHAVIOR}>
      <Pressable style={styles.scrim} onPress={onCancel} accessibilityLabel={t('common.cancel')}>
        <Pressable style={styles.card} accessibilityViewIsModal>
          <Text variant="heading" accessibilityRole="header">
            {t('journey.detail.grantedTitle')}
          </Text>
          <Text variant="body">{t('journey.detail.grantedBody')}</Text>
          <DateField
            label={t('journey.form.grantedOn')}
            value={date}
            onChange={(v) => {
              setError(null);
              setDate(v);
            }}
            parts={{ day: t('date.day'), month: t('date.month'), year: t('date.year') }}
            error={
              error
                ? t(error, { date: lodgedOn ? formatDay(lodgedOn) : '' })
                : failed
                  ? t('common.error')
                  : undefined
            }
          />
          <View style={styles.actions}>
            <Button label={t('common.cancel')} variant="secondary" onPress={onCancel} />
            <Button
              label={t('journey.detail.grantedSave')}
              icon="check"
              onPress={save}
              loading={loading}
              disabled={!date}
            />
          </View>
        </Pressable>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrim: {
    flex: 1,
    backgroundColor: colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space[5],
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.card,
    borderRadius: radius.ticket,
    padding: space[5],
    gap: space[3],
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: space[3],
    marginTop: space[2],
  },
});
