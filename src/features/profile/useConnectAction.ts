import { useTranslation } from 'react-i18next';

import { useUserId } from '@/features/auth/session';

import {
  useAcceptConnection,
  useMyConnections,
  useRemoveConnection,
  useRequestConnection,
} from './api';

export type ConnectAction = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  variant: 'primary' | 'secondary';
};

/**
 * The next connection step with a person: Connect, Accept, or a sent request
 * ("Requested", or Cancel with `allowCancel`). Undefined for me and my connections.
 */
export function useConnectAction(
  personId: string | null | undefined,
  { allowCancel = false }: { allowCancel?: boolean } = {},
): ConnectAction | undefined {
  const { t } = useTranslation();
  const me = useUserId();
  const mine = useMyConnections();
  const request = useRequestConnection();
  const accept = useAcceptConnection();
  const remove = useRemoveConnection();
  if (!personId || personId === me || !mine.data) return undefined;

  const c = mine.data.find((row) => row.person.id === personId);
  if (c?.status === 'accepted') return undefined;
  if (c?.direction === 'incoming') {
    return {
      label: t('profile.accept'),
      variant: 'primary',
      disabled: accept.isPending,
      onPress: () => accept.mutate(personId),
    };
  }
  if (c?.direction === 'outgoing' || request.isPending) {
    return allowCancel
      ? {
          label: t('connections.cancel'),
          variant: 'secondary',
          disabled: remove.isPending || request.isPending,
          onPress: () => remove.mutate(personId),
        }
      : { label: t('profile.requested'), variant: 'secondary', disabled: true };
  }
  return {
    label: t('profile.connect'),
    variant: 'primary',
    onPress: () => request.mutate(personId),
  };
}

/** "Connected", "Wants to connect" or "Request sent", for a person's meta line. */
export function useConnectionStatusLabel(personId: string | null | undefined): string | null {
  const { t } = useTranslation();
  const me = useUserId();
  const mine = useMyConnections();
  if (!personId || personId === me) return null;
  const c = mine.data?.find((row) => row.person.id === personId);
  if (!c) return null;
  if (c.status === 'accepted') return t('profile.connected');
  return c.direction === 'incoming' ? t('connections.incomingMeta') : t('connections.outgoingMeta');
}
