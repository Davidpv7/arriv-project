import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import {
  Card,
  Divider,
  Icon,
  IconButton,
  Input,
  KEYBOARD_BEHAVIOR,
  ListRow,
  Text,
  useIsWide,
} from '@/components/ds';
import { colors, radius, space } from '@/theme/tokens';

import { useVisaSubclasses } from '../api';
import { cleanSubclass } from '../stats';

type Props = {
  visible: boolean;
  selected: string | null;
  /** My own visa subclasses (profile and visa stamps), shown first. */
  mine: string[];
  onPick: (subclass: string) => void;
  onClose: () => void;
};

/**
 * Choose a visa: mine first, then every subclass 5 or more members share, most shared
 * first. Any 3-digit subclass can be typed. Phone: a sheet from the bottom. Desktop: centred.
 */
export function SubclassPicker({ visible, selected, mine, onPick, onClose }: Props) {
  const { t } = useTranslation();
  const wide = useIsWide();
  const [query, setQuery] = useState('');
  const list = useVisaSubclasses(visible);

  const pick = (s: string) => {
    setQuery('');
    onPick(s);
  };
  const close = () => {
    setQuery('');
    onClose();
  };

  const counts = new Map((list.data ?? []).map((v) => [v.subclass, v.people]));
  const matches = (s: string) => s.startsWith(query);
  const yours = mine.filter(matches);
  const others = (list.data ?? []).filter((v) => !mine.includes(v.subclass) && matches(v.subclass));
  const typed = cleanSubclass(query);
  const typedIsListed = typed != null && (mine.includes(typed) || counts.has(typed));

  const row = (s: string) => {
    const people = counts.get(s);
    return (
      <ListRow
        key={s}
        title={t('visaStats.subclassTitle', { subclass: s })}
        meta={people ? t('visaStats.sharing', { count: people }) : t('visaStats.sharingFew')}
        right={s === selected ? <Icon name="check" color="teal" /> : undefined}
        onPress={() => pick(s)}
      />
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView style={styles.flex} behavior={KEYBOARD_BEHAVIOR}>
        <Pressable
          style={[styles.scrim, wide && styles.scrimWide]}
          onPress={close}
          accessibilityLabel={t('common.close')}
        >
          <Pressable style={[styles.sheet, wide && styles.sheetWide]} accessibilityViewIsModal>
            <View style={styles.head}>
              <Text variant="heading" accessibilityRole="header">
                {t('visaStats.pickerTitle')}
              </Text>
              <IconButton icon="close" onPress={close} accessibilityLabel={t('common.close')} />
            </View>
            <Input
              label={t('visaStats.pickerSearch')}
              placeholder={t('visaStats.subclassPlaceholder')}
              value={query}
              onChangeText={(v) => setQuery(v.replace(/\D/g, ''))}
              onSubmitEditing={() => typed && pick(typed)}
              keyboardType="number-pad"
              returnKeyType="search"
              maxLength={3}
            />
            <ScrollView contentContainerStyle={styles.stack} keyboardShouldPersistTaps="handled">
              {typed && !typedIsListed ? (
                <Card flush>
                  <ListRow
                    title={t('visaStats.subclassTitle', { subclass: typed })}
                    meta={t('visaStats.sharingFew')}
                    onPress={() => pick(typed)}
                  />
                </Card>
              ) : null}
              {yours.length > 0 && (
                <Section title={t('visaStats.pickerYours')}>{yours.map(row)}</Section>
              )}
              {list.isPending ? (
                <ActivityIndicator color={colors.navy} />
              ) : list.isError ? (
                <Text variant="meta" color="muted">
                  {t('common.error')}
                </Text>
              ) : others.length > 0 ? (
                <Section title={t('visaStats.pickerAll')}>
                  {others.map((v) => row(v.subclass))}
                </Section>
              ) : !typed && (list.data ?? []).length === 0 ? (
                <Text variant="meta" color="muted">
                  {t('visaStats.pickerNone')}
                </Text>
              ) : null}
            </ScrollView>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Section({ title, children }: { title: string; children: ReactNode[] }) {
  return (
    <View style={styles.group}>
      <Text variant="label" color="rust" accessibilityRole="header">
        {title}
      </Text>
      <Card flush>
        {children.map((c, i) => (
          <View key={i}>
            {i > 0 && <Divider />}
            {c}
          </View>
        ))}
      </Card>
    </View>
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
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stack: { gap: space[4], paddingBottom: space[6] },
  group: { gap: space[2] },
});
