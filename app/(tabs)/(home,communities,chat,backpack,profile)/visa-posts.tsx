import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Header, Screen, Text } from '@/components/ds';
import { useOccupationList } from '@/features/visa-stats/api';
import { UpdatesList } from '@/features/visa-stats/components/UpdatesList';
import { cleanSubclass } from '@/features/visa-stats/stats';
import { space } from '@/theme/tokens';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/visa-stats'));

/**
 * Journey updates from members on one visa who chose to show one occupation on the
 * post. Phone: one column. Desktop: a centred column.
 */
export default function VisaPostsScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ subclass?: string; occupation?: string }>();
  const subclass = cleanSubclass(params.subclass);
  const code = /^\d{6}$/.test(params.occupation ?? '') ? params.occupation : undefined;
  const list = useOccupationList(!!code);
  const title = list.data?.find((o) => o.code === code)?.title ?? code ?? '';

  return (
    <Screen scroll>
      <View style={styles.stack}>
        <Header
          onBack={goBack}
          backLabel={t('common.back')}
          eyebrow={t('occupations.postsEyebrow', { subclass: subclass ?? '' })}
          title={title}
        />
        <Text variant="meta" color="muted">
          {t('occupations.postsNote')}
        </Text>
        {subclass && code ? (
          <UpdatesList
            subclass={subclass}
            occupationCode={code}
            emptyText={t('occupations.postsEmpty')}
          />
        ) : (
          <Text variant="body" color="muted">
            {t('common.error')}
          </Text>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[5] },
});
