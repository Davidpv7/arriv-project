import { router, useLocalSearchParams } from 'expo-router';

import { useIsWide } from '@/components/ds';
import { isBrowseKind } from '@/features/communities/browse';
import { CommunitySplit } from '@/features/communities/components/CommunitySplit';
import { Departures } from '@/features/communities/components/Departures';

/**
 * Communities tab. Phone: the tab, with browse pages pushed on top.
 * Desktop: the tab or a browse page on the left, the selected crew on the right.
 */
export default function CommunitiesTab() {
  const wide = useIsWide();
  const { c, browse, place } = useLocalSearchParams<{
    c?: string;
    browse?: string;
    place?: string;
  }>();
  if (wide) {
    const kind = isBrowseKind(browse) ? browse : null;
    const go = (next: { c?: string; browse?: string | null; place?: string | null }) =>
      router.replace({
        pathname: '/communities',
        params: Object.fromEntries(
          Object.entries(next).filter((entry): entry is [string, string] => !!entry[1]),
        ),
      });
    return (
      <CommunitySplit
        selectedSlug={c ?? null}
        browse={kind ? { kind, place: place ?? null } : null}
        onSelect={(slug) => go({ c: slug, browse: kind, place })}
        onBrowse={(k, p) => go({ c, browse: k, place: p })}
        onBack={() =>
          // From a city back to City, otherwise back to the tab.
          go({ c, browse: kind === 'city' && place ? 'city' : null })
        }
      />
    );
  }
  return (
    <Departures
      onOpen={(slug) => router.push(`/community/${slug}`)}
      onBrowse={(kind) => router.push({ pathname: '/browse/[kind]', params: { kind } })}
    />
  );
}
