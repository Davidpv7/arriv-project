import { useNavigation, useRoute } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

type Scrollable =
  | { scrollToOffset: (params: { offset: number; animated?: boolean }) => void }
  | { scrollTo: (params: { y: number; animated?: boolean }) => void };

type TabPressEvent = { defaultPrevented?: boolean };
type Listenable = {
  isFocused(): boolean;
  getState(): { routes: { key: string }[] } | undefined;
  getParent(): Listenable | undefined;
  addListener(type: 'tabPress', listener: (e: TabPressEvent) => void): () => void;
};

/** Further than this many screens down, jump most of the way before animating. */
const JUMP_SCREENS = 2;
/** Refresh anyway if the list never reports reaching the top (e.g. it was interrupted). */
const REFRESH_FALLBACK_MS = 900;

/**
 * Tapping the tab you're already on, while on its first screen, scrolls back to the top
 * and then refreshes. (On a deeper screen the tab's stack pops back to the first one.)
 * Pass `ref`, `onScroll` and `scrollEventThrottle` to the screen's ScrollView or FlatList.
 *
 * The refresh waits until the list is at the top: starting it mid-scroll re-renders the
 * list and moves it for the refresh spinner, which stops the scroll part-way.
 */
export function useTabReselect<T extends Scrollable>(onRefresh?: () => void) {
  const ref = useRef<T>(null);
  const navigation = useNavigation() as unknown as Listenable;
  const route = useRoute();
  const refresh = useRef(onRefresh);
  useEffect(() => {
    refresh.current = onRefresh;
  });

  const offset = useRef(0);
  const viewport = useRef(0);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);

  const runPending = useCallback(() => {
    if (!pending.current) return;
    clearTimeout(pending.current);
    pending.current = null;
    refresh.current?.();
  }, []);

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      offset.current = e.nativeEvent.contentOffset.y;
      viewport.current = e.nativeEvent.layoutMeasurement.height;
      if (offset.current <= 1) runPending();
    },
    [runPending],
  );

  useEffect(() => {
    const scrollTo = (y: number, animated: boolean) => {
      const node = ref.current;
      if (node && 'scrollToOffset' in node) node.scrollToOffset({ offset: y, animated });
      else if (node && 'scrollTo' in node) node.scrollTo({ y, animated });
    };

    const handler = (e: TabPressEvent) => {
      const focused = navigation.isFocused();
      const first = navigation.getState()?.routes[0]?.key === route.key;
      // Next frame, so every listener has run and preventDefault() is known.
      requestAnimationFrame(() => {
        if (!focused || !first || e.defaultPrevented) return;
        if (offset.current <= 1) {
          refresh.current?.();
          return;
        }
        // A long animated scroll through a virtualised list is slow and can stop short,
        // so jump to about one screen down first and animate only the last stretch.
        const screen = viewport.current || 800;
        if (offset.current > screen * JUMP_SCREENS) scrollTo(screen, false);
        scrollTo(0, true);
        if (pending.current) clearTimeout(pending.current);
        pending.current = setTimeout(runPending, REFRESH_FALLBACK_MS);
      });
    };
    // Only the tab navigator emits tabPress; listening on every ancestor finds it.
    const unsubscribers: (() => void)[] = [];
    for (let nav: Listenable | undefined = navigation; nav; nav = nav.getParent()) {
      unsubscribers.push(nav.addListener('tabPress', handler));
    }
    return () => {
      unsubscribers.forEach((off) => off());
      if (pending.current) clearTimeout(pending.current);
    };
  }, [navigation, route.key, runPending]);

  return { ref, onScroll, scrollEventThrottle: 32 };
}
