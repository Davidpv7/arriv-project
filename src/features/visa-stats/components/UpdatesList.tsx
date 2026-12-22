import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';

import { Button, Card, Text } from '@/components/ds';
import { usePostList } from '@/features/feed/api';
import { PostCard } from '@/features/feed/components/PostCard';
import { colors } from '@/theme/tokens';

type Props = {
  subclass: string;
  /** Only posts whose authors chose to show this occupation. */
  occupationCode?: string;
  emptyText: string;
};

/** Journey updates sharing a visa stamp of this subclass, with likes and comments. */
export function UpdatesList({ subclass, occupationCode, emptyText }: Props) {
  const { t } = useTranslation();
  const list = usePostList({ visaSubclass: subclass, occupationCode });
  const posts = list.data?.pages.flatMap((p) => p.posts) ?? [];

  if (list.isPending) return <ActivityIndicator color={colors.navy} />;
  if (posts.length === 0) {
    return (
      <Card>
        <Text variant="body" color="muted">
          {list.isError ? t('common.error') : emptyText}
        </Text>
      </Card>
    );
  }
  return (
    <>
      {posts.map((p) => (
        <PostCard key={p.id} post={p} />
      ))}
      {list.hasNextPage && (
        <Button
          label={t('visaStats.moreUpdates')}
          variant="secondary"
          loading={list.isFetchingNextPage}
          onPress={() => void list.fetchNextPage()}
        />
      )}
    </>
  );
}
