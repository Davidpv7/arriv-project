import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';

import { Button, Card, Divider, Header, Notice, Screen, SwitchRow, Text } from '@/components/ds';
import { PUSH_KINDS, usePushSettings, useSetPushSetting } from '@/features/notifications/api';
import {
  lastPushError,
  pushState,
  registerForPush,
  useRecheckPushOnFocus,
} from '@/lib/notifications';
import { colors, space } from '@/theme/tokens';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/settings'));

/**
 * Which pushes I get. The in-app list always shows everything. Above the switches: this
 * phone's state, with the one action that fixes it (turn on, open the phone's settings,
 * or try again, showing why registering failed).
 */
export default function PushSettingsScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const settings = usePushSettings();
  const set = useSetPushSetting();
  const state = useQuery({ queryKey: ['push-status'], queryFn: pushState });
  const [busy, setBusy] = useState(false);

  const recheck = useCallback(
    () => void queryClient.invalidateQueries({ queryKey: ['push-status'] }),
    [queryClient],
  );
  useRecheckPushOnFocus(recheck);

  const turnOn = async () => {
    setBusy(true);
    const next = await registerForPush({ ask: true });
    queryClient.setQueryData(['push-status'], next);
    setBusy(false);
  };

  return (
    <Screen scroll>
      <View style={styles.stack}>
        <Header
          onBack={goBack}
          backLabel={t('common.back')}
          eyebrow={t('notifications.push.eyebrow')}
          title={t('notifications.push.title')}
        />
        <Text variant="body" color="muted">
          {t('notifications.push.intro')}
        </Text>

        {state.data === 'on' && (
          <Text variant="meta" color="teal">
            {t('notifications.push.on')}
          </Text>
        )}
        {state.data === 'ask' && (
          <View style={styles.group}>
            <Notice eyebrow={t('notifications.push.title')} body={t('notifications.push.ask')} />
            <Button
              label={t('notifications.push.turnOn')}
              icon="bell"
              fullWidth
              loading={busy}
              onPress={() => void turnOn()}
            />
          </View>
        )}
        {state.data === 'blocked' && (
          <View style={styles.group}>
            <Notice eyebrow={t('notifications.push.title')} body={t('notifications.push.off')} />
            <Button
              label={t('notifications.push.openSettings')}
              variant="secondary"
              fullWidth
              onPress={() => void Linking.openSettings()}
            />
          </View>
        )}
        {state.data === 'failed' && (
          <View style={styles.group}>
            <Notice eyebrow={t('notifications.push.title')} body={t('notifications.push.failed')} />
            {lastPushError() ? (
              <Text variant="meta" color="muted" selectable>
                {t('notifications.push.failedDetail', { error: lastPushError() })}
              </Text>
            ) : null}
            <Button
              label={t('common.retry')}
              variant="secondary"
              fullWidth
              loading={busy}
              onPress={() => void turnOn()}
            />
          </View>
        )}
        {state.data === 'unavailable' && (
          <Text variant="meta" color="muted">
            {t('notifications.push.unavailable')}
          </Text>
        )}

        {settings.isPending ? (
          <ActivityIndicator color={colors.navy} />
        ) : settings.isError ? (
          <Text variant="body" color="muted">
            {t('common.error')}
          </Text>
        ) : (
          <Card flush>
            {PUSH_KINDS.map((kind, i) => (
              <View key={kind}>
                {i > 0 && <Divider />}
                <SwitchRow
                  label={t(`notifications.push.kinds.${kind}.label`)}
                  description={t(`notifications.push.kinds.${kind}.hint`)}
                  value={settings.data?.[kind] ?? true}
                  onValueChange={(on) => set.mutate({ kind, on })}
                />
              </View>
            ))}
          </Card>
        )}
        {set.isError && (
          <Text variant="meta" color="rust" accessibilityLiveRegion="polite">
            {t('common.error')}
          </Text>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[5] },
  group: { gap: space[3] },
});
