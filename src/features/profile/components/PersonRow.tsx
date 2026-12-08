import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button, IconButton, ListRow } from '@/components/ds';
import { avatarUrl } from '@/lib/storage';
import { colors, space } from '@/theme/tokens';

import { initials } from '../format';
import { useConnectAction, useConnectionStatusLabel } from '../useConnectAction';

export type PersonRowProps = {
  person: {
    id: string;
    handle: string;
    display_name: string;
    avatar_path: string | null;
    city?: string | null;
  };
  /** Shown before the connection status, e.g. "Owner". */
  badge?: string;
  /** A sent request offers Cancel instead of a disabled "Requested". */
  allowCancel?: boolean;
  /** A "more" button after the connect action (e.g. crew admin actions). */
  more?: { accessibilityLabel: string; onPress: () => void };
};

/** A person with their next connection step beside them; the row opens their profile. */
export function PersonRow({ person, badge, allowCancel, more }: PersonRowProps) {
  const action = useConnectAction(person.id, { allowCancel });
  const status = useConnectionStatusLabel(person.id);
  // A pending request says so on its own (it would be cut off after the handle on phones).
  const meta =
    status && action
      ? [badge, status].filter(Boolean).join(' · ')
      : [badge, `@${person.handle}`, status ?? person.city].filter(Boolean).join(' · ');

  return (
    // Row and button side by side: a button inside a button isn't valid on the web.
    <View style={styles.row}>
      <View style={styles.flex}>
        <ListRow
          title={person.display_name}
          meta={meta}
          avatar={{ initials: initials(person.display_name), uri: avatarUrl(person.avatar_path) }}
          right={<></>}
          onPress={() => router.push(`/profile/${person.handle}`)}
        />
      </View>
      {action && (
        <Button
          label={action.label}
          variant={action.variant}
          disabled={action.disabled}
          onPress={action.onPress}
        />
      )}
      {more && (
        <View style={styles.more}>
          <IconButton
            icon="more"
            accessibilityLabel={more.accessibilityLabel}
            onPress={more.onPress}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: space[4],
    backgroundColor: colors.card,
  },
  flex: { flex: 1 },
  more: { marginLeft: space[2] },
});
