import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { Card, Divider, Icon, Input, ListRow, Text } from '@/components/ds';
import { colors, space } from '@/theme/tokens';

import { useVisaSubclasses } from '../api';
import { cleanSubclass } from '../stats';
import { Sheet } from './Sheet';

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
    <Sheet visible={visible} title={t('visaStats.pickerTitle')} onClose={close}>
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
        {yours.length > 0 && <Section title={t('visaStats.pickerYours')}>{yours.map(row)}</Section>}
        {list.isPending ? (
          <ActivityIndicator color={colors.navy} />
        ) : list.isError ? (
          <Text variant="meta" color="muted">
            {t('common.error')}
          </Text>
        ) : others.length > 0 ? (
          <Section title={t('visaStats.pickerAll')}>{others.map((v) => row(v.subclass))}</Section>
        ) : !typed && (list.data ?? []).length === 0 ? (
          <Text variant="meta" color="muted">
            {t('visaStats.pickerNone')}
          </Text>
        ) : null}
      </ScrollView>
    </Sheet>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode[] }) {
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
  stack: { gap: space[4], paddingBottom: space[6] },
  group: { gap: space[2] },
});
