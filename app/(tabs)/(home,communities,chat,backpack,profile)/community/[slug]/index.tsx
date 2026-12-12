import { router, useLocalSearchParams } from 'expo-router';

import { useIsWide } from '@/components/ds';
import { CommunitySplit } from '@/features/communities/components/CommunitySplit';
import { CommunityView } from '@/features/communities/components/CommunityView';

/** One crew. On desktop it opens beside the departures board, wherever it was opened from. */
export default function CommunityScreen() {
  const { slug = '' } = useLocalSearchParams<{ slug: string }>();
  const wide = useIsWide();
  if (wide) {
    return (
      <CommunitySplit
        selectedSlug={slug}
        browse={null}
        onSelect={(next) => router.replace(`/community/${next}`)}
        // Browsing continues in the Communities tab, keeping this crew open.
        onBrowse={(kind, place) =>
          router.push({
            pathname: '/communities',
            params: place ? { browse: kind, place, c: slug } : { browse: kind, c: slug },
          })
        }
        onBack={() => undefined}
      />
    );
  }
  return <CommunityView slug={slug} />;
}
