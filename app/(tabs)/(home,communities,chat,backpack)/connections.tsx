import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button, Card, Divider, Header, Input, ListRow, Screen, Text } from '@/components/ds';
import {
  useAcceptConnection,
  useMyConnections,
  usePeopleSearch,
  useRemoveConnection,
  useRequestConnection,
  type ConnectionPerson,
  type ConnectionRow,
} from '@/features/profile/api';
import { initials } from '@/features/profile/format';
import { avatarUrl } from '@/lib/storage';
import { colors, space } from '@/theme/tokens';

/** My connections and requests, and a search to find people by name or @handle. */
export default function Connections() {
  const { t } = useTranslation();
  const { data, isPending, isError } = useMyConnections();
  const accept = useAcceptConnection();
  const remove = useRemoveConnection();
  const [query, setQuery] = useState('');
  const searching = query.trim().replace(/^@/, '').length >= 2;

  const incoming = (data ?? []).filter((c) => c.status === 'pending' && c.direction === 'incoming');
  const outgoing = (data ?? []).filter((c) => c.status === 'pending' && c.direction === 'outgoing');
  const connected = (data ?? []).filter((c) => c.status === 'accepted');

  const row = (c: ConnectionRow, meta: string | undefined, actions?: ReactNode) => (
    <>
      <ListRow
        title={c.person.display_name}
        meta={meta ?? `@${c.person.handle}${c.person.city ? ` · ${c.person.city}` : ''}`}
        avatar={{ initials: initials(c.person.display_name), uri: avatarUrl(c.person.avatar_path) }}
        onPress={() => router.push(`/profile/${c.person.handle}`)}
      />
      {actions}
    </>
  );

  const section = (title: string, rows: ReactNode[]) =>
    rows.length > 0 && (
      <View style={styles.section}>
        <Text variant="label" color="rust" accessibilityRole="header">
          {title}
        </Text>
        <Card flush>
          {rows.map((r, i) => (
            <View key={i}>
              {i > 0 && <Divider />}
              {r}
            </View>
          ))}
        </Card>
      </View>
    );

  return (
    <Screen scroll>
      <View style={styles.stack}>
        <Header
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          backLabel={t('common.back')}
          title={t('connections.title')}
        />
        <Input
          label={t('connections.find')}
          placeholder={t('connections.findPlaceholder')}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />

        {searching ? (
          <SearchResults query={query} mine={data ?? []} />
        ) : (
          <>
            {isPending && <ActivityIndicator color={colors.navy} />}
            {isError && <Text variant="body">{t('common.error')}</Text>}

            {section(
              t('connections.requests'),
              incoming.map((c) =>
                row(
                  c,
                  t('connections.incomingMeta'),
                  <View style={styles.actions}>
                    <Button
                      label={t('profile.accept')}
                      disabled={accept.isPending}
                      onPress={() => accept.mutate(c.person.id)}
                    />
                    <Button
                      label={t('profile.decline')}
                      variant="secondary"
                      disabled={remove.isPending}
                      onPress={() => remove.mutate(c.person.id)}
                    />
                  </View>,
                ),
              ),
            )}
            {section(
              t('connections.connected'),
              connected.map((c) => row(c, undefined)),
            )}
            {section(
              t('connections.sent'),
              outgoing.map((c) => row(c, t('connections.outgoingMeta'))),
            )}

            {data && data.length === 0 && (
              <Card>
                <Text variant="body" color="muted">
                  {t('connections.empty')}
                </Text>
              </Card>
            )}
          </>
        )}
      </View>
    </Screen>
  );
}

/** People matching the search, each with the next step: connect, accept, or cancel. */
function SearchResults({ query, mine }: { query: string; mine: ConnectionRow[] }) {
  const { t } = useTranslation();
  const search = usePeopleSearch(query);
  const request = useRequestConnection();
  const accept = useAcceptConnection();
  const remove = useRemoveConnection();
  const busy = request.isPending || accept.isPending || remove.isPending;
  const byId = new Map(mine.map((c) => [c.person.id, c]));

  if (search.isPending) return <ActivityIndicator color={colors.navy} />;
  if (search.isError) return <Text variant="body">{t('common.error')}</Text>;
  const people = search.data ?? [];
  if (people.length === 0) {
    return (
      <Card>
        <Text variant="body" color="muted">
          {t('connections.noMatches')}
        </Text>
      </Card>
    );
  }

  const action = (p: ConnectionPerson) => {
    const c = byId.get(p.id);
    if (c?.status === 'accepted') return null;
    if (c?.direction === 'incoming') {
      return (
        <Button label={t('profile.accept')} disabled={busy} onPress={() => accept.mutate(p.id)} />
      );
    }
    if (c?.direction === 'outgoing') {
      return (
        <Button
          label={t('connections.cancel')}
          variant="secondary"
          disabled={busy}
          onPress={() => remove.mutate(p.id)}
        />
      );
    }
    return (
      <Button label={t('profile.connect')} disabled={busy} onPress={() => request.mutate(p.id)} />
    );
  };

  const meta = (p: ConnectionPerson) => {
    const c = byId.get(p.id);
    const status =
      c?.status === 'accepted'
        ? t('profile.connected')
        : c?.direction === 'incoming'
          ? t('connections.incomingMeta')
          : c?.direction === 'outgoing'
            ? t('connections.outgoingMeta')
            : null;
    // A pending request says so on its own (it would be cut off after the handle on phones).
    if (c && c.status !== 'accepted' && status) return status;
    return [`@${p.handle}`, status ?? p.city].filter(Boolean).join(' · ');
  };

  return (
    <View style={styles.section}>
      <Text variant="label" color="rust" accessibilityRole="header">
        {t('connections.results')}
      </Text>
      <Card flush>
        {people.map((p, i) => (
          <View key={p.id}>
            {i > 0 && <Divider />}
            {/* Row and button side by side: a button inside a button isn't valid on the web. */}
            <View style={styles.result}>
              <View style={styles.flex}>
                <ListRow
                  title={p.display_name}
                  meta={meta(p)}
                  avatar={{ initials: initials(p.display_name), uri: avatarUrl(p.avatar_path) }}
                  right={<></>}
                  onPress={() => router.push(`/profile/${p.handle}`)}
                />
              </View>
              {action(p)}
            </View>
          </View>
        ))}
      </Card>
      {(request.isError || accept.isError || remove.isError) && (
        <Text variant="meta" color="rust">
          {t('common.error')}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: space[4],
    backgroundColor: colors.card,
  },
  stack: { gap: space[5] },
  section: { gap: space[3] },
  actions: {
    flexDirection: 'row',
    gap: space[2],
    paddingHorizontal: space[4],
    paddingBottom: space[3],
    backgroundColor: colors.card,
  },
});
