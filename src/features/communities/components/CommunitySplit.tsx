import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Icon, Text } from '@/components/ds';
import type { BrowseKind } from '@/features/communities/browse';
import { colors, space } from '@/theme/tokens';

import { BrowseCommunities } from './BrowseCommunities';
import { CommunityView } from './CommunityView';
import { Departures } from './Departures';

type Props = {
  selectedSlug: string | null;
  /** A browse page shown on the left instead of the tab. */
  browse: { kind: BrowseKind; place: string | null } | null;
  onSelect: (slug: string) => void;
  onBrowse: (kind: BrowseKind, place?: string) => void;
  onBack: () => void;
};

/** Desktop communities: the tab or a browse page on the left, the selected crew on the right. */
export function CommunitySplit({ selectedSlug, browse, onSelect, onBrowse, onBack }: Props) {
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      <View style={styles.board}>
        {browse ? (
          <BrowseCommunities
            key={`${browse.kind}:${browse.place ?? ''}`}
            kind={browse.kind}
            place={browse.place}
            selectedSlug={selectedSlug}
            onOpen={onSelect}
            onBrowse={onBrowse}
            onBack={onBack}
          />
        ) : (
          <Departures selectedSlug={selectedSlug} onOpen={onSelect} onBrowse={onBrowse} />
        )}
      </View>
      <View style={styles.pane}>
        {selectedSlug ? (
          <CommunityView key={selectedSlug} slug={selectedSlug} embedded />
        ) : (
          <View style={styles.empty}>
            <Icon name="communities" size={40} color="muted" />
            <Text variant="heading">{t('communities.pickTitle')}</Text>
            <Text variant="body" color="muted" align="center">
              {t('communities.pickBody')}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row' },
  board: { width: 500, borderRightWidth: 1, borderRightColor: colors.rule },
  pane: { flex: 1 },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[3],
    padding: space[6],
  },
});
