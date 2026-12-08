import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Text } from '@/components/ds';
import {
  dismissPushPrompt,
  pushPromptDismissed,
  pushState,
  registerForPush,
} from '@/lib/notifications';
import { space } from '@/theme/tokens';

/**
 * Home card for phones that have never been asked about notifications: Turn on (the
 * system prompt) or Not now (hidden on this phone; Push settings still has the button).
 * Without it, people who never set a Journey reminder were never asked, and on Android
 * 13+ that means no notifications at all.
 */
export function PushPrompt() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const state = useQuery({ queryKey: ['push-status'], queryFn: pushState });
  const dismissed = useQuery({ queryKey: ['push-prompt-dismissed'], queryFn: pushPromptDismissed });
  const [busy, setBusy] = useState(false);

  if (state.data !== 'ask' || dismissed.data !== false) return null;

  const turnOn = async () => {
    setBusy(true);
    const next = await registerForPush({ ask: true });
    queryClient.setQueryData(['push-status'], next);
    setBusy(false);
  };
  const notNow = async () => {
    await dismissPushPrompt();
    queryClient.setQueryData(['push-prompt-dismissed'], true);
  };

  return (
    <Card>
      <Text variant="heading">{t('notifications.prompt.title')}</Text>
      <Text variant="body" color="muted">
        {t('notifications.prompt.body')}
      </Text>
      <View style={styles.actions}>
        <View style={styles.flex}>
          <Button
            label={t('notifications.prompt.notNow')}
            variant="secondary"
            fullWidth
            disabled={busy}
            onPress={() => void notNow()}
          />
        </View>
        <View style={styles.flex}>
          <Button
            label={t('notifications.prompt.turnOn')}
            icon="bell"
            fullWidth
            loading={busy}
            onPress={() => void turnOn()}
          />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: space[3], marginTop: space[2] },
  flex: { flex: 1 },
});
