import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ds';
import { colors, radius, space } from '@/theme/tokens';

import type { GrantedCardFacts } from '../shareCard';
import { GrantedCard, cardHeight } from './ShareCards';

const THUMB = 152;

/**
 * "Granted! Congratulations": pops up once, when a visa is marked granted (or added as
 * granted), with the member's card ready to share. Every detail on it starts off.
 */
export function GrantedSheet({
  visible,
  facts,
  onShare,
  onClose,
}: {
  visible: boolean;
  facts: GrantedCardFacts | null;
  onShare: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  if (!facts) return null;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={styles.scrim}
        onPress={onClose}
        accessibilityLabel={t('shareCard.momentLater')}
      >
        <Pressable style={styles.sheet} accessibilityViewIsModal>
          <View style={styles.handle} />
          <View
            style={styles.thumb}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <GrantedCard width={THUMB} facts={facts} name={null} from={null} occupation={null} />
          </View>
          <Text variant="title" align="center" accessibilityRole="header">
            {t('shareCard.momentTitle')}
          </Text>
          <Text variant="body" align="center">
            {facts.days != null
              ? t('shareCard.momentBody', { count: facts.days })
              : t('shareCard.momentBodyNoWait')}
          </Text>
          <View style={styles.actions}>
            <Button label={t('shareCard.momentShare')} icon="share" fullWidth onPress={onShare} />
            <Button
              label={t('shareCard.momentLater')}
              variant="secondary"
              fullWidth
              onPress={onClose}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: colors.scrim,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: 560,
    backgroundColor: colors.paper,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: space[5],
    paddingTop: space[3],
    paddingBottom: space[6] + space[3],
    alignItems: 'center',
    gap: space[3],
  },
  handle: { width: 44, height: 5, borderRadius: radius.pill, backgroundColor: colors.rule },
  thumb: {
    width: THUMB,
    height: cardHeight('story', THUMB),
    borderRadius: radius.postcard,
    overflow: 'hidden',
    marginVertical: space[2],
  },
  actions: { alignSelf: 'stretch', gap: space[2] },
});
