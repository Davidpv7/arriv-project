import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, StyleSheet } from 'react-native';

import { Button, Icon, Input, ListRow, Text } from '@/components/ds';
import { colors, space } from '@/theme/tokens';

import { useOccupationList } from '../api';
import { searchOccupations } from '../occupations';
import { Section } from './SubclassPicker';
import { Sheet } from './Sheet';

type Props = {
  visible: boolean;
  selected: string | null;
  onPick: (code: string | null) => void;
  onClose: () => void;
};

/** Search the official occupation list (ANZSCO) by title or code. */
export function OccupationPicker({ visible, selected, onPick, onClose }: Props) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const list = useOccupationList(visible);
  const hits = searchOccupations(list.data ?? [], query);

  const done = (code: string | null) => {
    setQuery('');
    onPick(code);
  };
  const close = () => {
    setQuery('');
    onClose();
  };

  return (
    <Sheet visible={visible} title={t('occupations.pickerTitle')} onClose={close}>
      <Input
        label={t('occupations.search')}
        placeholder={t('occupations.searchPlaceholder')}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        returnKeyType="search"
        maxLength={60}
      />
      <ScrollView contentContainerStyle={styles.stack} keyboardShouldPersistTaps="handled">
        {list.isPending ? (
          <ActivityIndicator color={colors.navy} />
        ) : list.isError ? (
          <Text variant="meta" color="muted">
            {t('common.error')}
          </Text>
        ) : !query.trim() ? (
          <Text variant="meta" color="muted">
            {t('occupations.searchHint')}
          </Text>
        ) : hits.length === 0 ? (
          <Text variant="meta" color="muted">
            {t('occupations.noMatch')}
          </Text>
        ) : (
          <Section title={t('occupations.results')}>
            {hits.map((o) => (
              <ListRow
                key={o.code}
                title={o.title}
                meta={t('occupations.code', { code: o.code })}
                right={o.code === selected ? <Icon name="check" color="teal" /> : undefined}
                onPress={() => done(o.code)}
              />
            ))}
          </Section>
        )}
        {selected ? (
          <Button
            label={t('occupations.remove')}
            variant="secondary"
            icon="close"
            onPress={() => done(null)}
          />
        ) : null}
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[4], paddingBottom: space[6] },
});
