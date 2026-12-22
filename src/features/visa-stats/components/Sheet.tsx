import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, View } from 'react-native';

import { IconButton, KEYBOARD_BEHAVIOR, Text, useIsWide } from '@/components/ds';
import { colors, radius, space } from '@/theme/tokens';

type Props = {
  visible: boolean;
  title: string;
  /** Small line above the title. */
  eyebrow?: string;
  onClose: () => void;
  children: ReactNode;
};

/** A sheet from the bottom on phones; a centred panel on desktop. Tap outside to close. */
export function Sheet({ visible, title, eyebrow, onClose, children }: Props) {
  const { t } = useTranslation();
  const wide = useIsWide();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.flex} behavior={KEYBOARD_BEHAVIOR}>
        <Pressable
          style={[styles.scrim, wide && styles.scrimWide]}
          onPress={onClose}
          accessibilityLabel={t('common.close')}
        >
          <Pressable style={[styles.sheet, wide && styles.sheetWide]} accessibilityViewIsModal>
            <View style={styles.head}>
              <View style={styles.flex}>
                {eyebrow ? (
                  <Text variant="label" color="rust">
                    {eyebrow}
                  </Text>
                ) : null}
                <Text variant="heading" accessibilityRole="header">
                  {title}
                </Text>
              </View>
              <IconButton icon="close" onPress={onClose} accessibilityLabel={t('common.close')} />
            </View>
            {children}
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrim: { flex: 1, backgroundColor: colors.scrim, justifyContent: 'flex-end' },
  scrimWide: { justifyContent: 'center', alignItems: 'center', padding: space[5] },
  sheet: {
    maxHeight: '88%',
    backgroundColor: colors.paper,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    padding: space[5],
    gap: space[4],
  },
  sheetWide: { width: '100%', maxWidth: 480, borderRadius: radius.sheet },
  head: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
});
