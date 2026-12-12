import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Screen, Text, useIsWide } from '@/components/ds';
import { isBrowseKind } from '@/features/communities/browse';
import { BrowseCommunities } from '@/features/communities/components/BrowseCommunities';

/** Phone: one browse page (a type of crew, a city, near me, your crews). */
export default function BrowseScreen() {
  const { t } = useTranslation();
  const wide = useIsWide();
  const { kind, place } = useLocalSearchParams<{ kind: string; place?: string }>();

  if (!isBrowseKind(kind)) {
    return (
      <Screen>
        <Text variant="body">{t('common.notFound')}</Text>
      </Screen>
    );
  }
  // Desktop browses inside the Communities tab, with the crew open beside the list.
  if (wide) {
    return <Redirect href={{ pathname: '/communities', params: { browse: kind, place } }} />;
  }
  return (
    <BrowseCommunities
      kind={kind}
      place={place ?? null}
      onOpen={(slug) => router.push(`/community/${slug}`)}
      onBrowse={(k, p) =>
        router.push({ pathname: '/browse/[kind]', params: { kind: k, place: p } })
      }
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/communities'))}
    />
  );
}
