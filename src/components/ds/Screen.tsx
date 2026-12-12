import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  type ComponentRef,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type FlatListProps,
  type ScrollViewInstance,
  type ScrollViewProps,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { colors, space } from '@/theme/tokens';

export type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  background?: 'paper' | 'navy';
  edges?: Edge[];
  /** Content width cap; desktop layouts with columns pass a wider one. Default 560. */
  maxWidth?: number;
  /** With `scroll`: the ScrollView, e.g. for scrolling back to the top. */
  scrollRef?: RefObject<ScrollViewInstance | null>;
  onScroll?: ScrollViewProps['onScroll'];
  scrollEventThrottle?: number;
  /**
   * With `scroll`: a bar pinned under the scrolling content (a comment box). It stays
   * in view and rides up with the keyboard.
   */
  footer?: ReactNode;
};

/**
 * How screens and dialogs make room for the keyboard: by adding space below themselves,
 * on iPhone and Android alike. Android used to shrink the whole app for the keyboard,
 * but the app now draws edge to edge (behind the system bars), and then Android no
 * longer does that, so fields near the bottom ended up behind the keyboard.
 */
export const KEYBOARD_BEHAVIOR = Platform.OS === 'web' ? undefined : ('padding' as const);

/** Space kept between a focused field and the keyboard. */
const REVEAL_MARGIN = space[4];
const CONTENT_PAD = space[6];

const RevealContext = createContext<() => void>(() => {});

/**
 * For fields: call on focus. If the keyboard is already open (moving from one field
 * to the next), scroll the screen so the newly focused field sits above it. When the
 * keyboard opens, Screen does this itself.
 */
export function useRevealOnFocus() {
  const reveal = useContext(RevealContext);
  return useCallback(() => {
    if (Platform.OS !== 'web' && Keyboard.isVisible()) setTimeout(reveal, 60);
  }, [reveal]);
}

/**
 * Screen container: paper ground, safe areas, 20px side padding, max width for wide web.
 * Keyboard: the screen shrinks to the space above the keyboard (KEYBOARD_BEHAVIOR), and a
 * scrolling screen scrolls the focused field into view. So screens don't wrap themselves
 * in a KeyboardAvoidingView (two of them double the gap).
 */
export function Screen({
  children,
  scroll = false,
  background = 'paper',
  edges = ['top'],
  maxWidth,
  scrollRef,
  onScroll,
  scrollEventThrottle,
  footer,
}: ScreenProps) {
  const bg = { backgroundColor: colors[background] };
  const cap = maxWidth ? { maxWidth } : null;
  const scroller = useRef<ScrollViewInstance | null>(null);
  const inner = useRef<ComponentRef<typeof View>>(null);
  const offset = useRef(0);
  const viewport = useRef(0);

  const reveal = useCallback(() => {
    const input = TextInput.State.currentlyFocusedInput();
    const content = inner.current;
    const view = scroller.current;
    if (!input || !content || !view) return;
    // Fails (and does nothing) for a field outside the scrolling content, like a footer.
    input.measureLayout(
      content,
      (_x, y, _w, h) => {
        const top = y + CONTENT_PAD;
        const bottom = top + h;
        const visible = viewport.current;
        if (bottom + REVEAL_MARGIN > offset.current + visible) {
          view.scrollTo({ y: bottom + REVEAL_MARGIN - visible, animated: true });
        } else if (top - REVEAL_MARGIN < offset.current) {
          view.scrollTo({ y: Math.max(0, top - REVEAL_MARGIN), animated: true });
        }
      },
      () => {},
    );
  }, []);

  useEffect(() => {
    if (!scroll || Platform.OS === 'web') return;
    const sub = Keyboard.addListener('keyboardDidShow', reveal);
    return () => sub.remove();
  }, [scroll, reveal]);

  return (
    <KeyboardAvoidingView style={[styles.flex, bg]} behavior={KEYBOARD_BEHAVIOR}>
      <SafeAreaView style={[styles.flex, bg]} edges={edges}>
        <RevealContext.Provider value={reveal}>
          {scroll ? (
            <ScrollView
              ref={(node) => {
                scroller.current = node;
                if (scrollRef) scrollRef.current = node;
              }}
              onScroll={(e) => {
                offset.current = e.nativeEvent.contentOffset.y;
                onScroll?.(e);
              }}
              scrollEventThrottle={scrollEventThrottle ?? 32}
              onLayout={(e) => {
                viewport.current = e.nativeEvent.layout.height;
                // The screen just made room for the keyboard: now the field can be
                // scrolled above it (on Android this comes after the keyboard event).
                if (Platform.OS !== 'web' && Keyboard.isVisible()) reveal();
              }}
              // Scrolling hides the keyboard; taps on buttons still work while it's open.
              keyboardDismissMode="on-drag"
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.content}
              style={styles.flex}
            >
              <View ref={inner} style={[styles.inner, cap]}>
                {children}
              </View>
            </ScrollView>
          ) : (
            <View style={[styles.flex, styles.content]}>
              <View style={[styles.inner, cap, styles.flex]}>{children}</View>
            </View>
          )}
          {scroll && footer ? (
            <View style={[styles.footer, bg]}>
              <View style={[styles.inner, cap]}>{footer}</View>
            </View>
          ) : null}
        </RevealContext.Provider>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

export type ListScreenProps<T> = Omit<FlatListProps<T>, 'contentContainerStyle'> & {
  edges?: Edge[];
  /** Pull to refresh. */
  refreshing?: boolean;
  onRefresh?: () => void;
  /** The FlatList, e.g. for scrolling back to the top. */
  listRef?: RefObject<FlatList<T> | null>;
};

/** Screen for long lists (feeds): a FlatList with the same padding, width and safe areas. */
export function ListScreen<T>({
  edges = ['top'],
  refreshing,
  onRefresh,
  listRef,
  ...props
}: ListScreenProps<T>) {
  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.paper }]} edges={edges}>
      <FlatList
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        {...props}
        ref={listRef}
        style={styles.flex}
        contentContainerStyle={[styles.content, styles.listContent]}
        ItemSeparatorComponent={props.ItemSeparatorComponent ?? ListGap}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={!!refreshing}
              onRefresh={onRefresh}
              tintColor={colors.navy}
              colors={[colors.tangerine]}
            />
          ) : undefined
        }
      />
    </SafeAreaView>
  );
}

function ListGap() {
  return <View style={styles.gap} />;
}

const styles = StyleSheet.create({
  listContent: { width: '100%', maxWidth: 600, alignSelf: 'center' },
  gap: { height: space[4] },
  flex: { flex: 1 },
  content: { paddingHorizontal: space[5], paddingVertical: CONTENT_PAD },
  inner: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  footer: {
    paddingHorizontal: space[5],
    paddingVertical: space[3],
    borderTopWidth: 1,
    borderTopColor: colors.rule,
  },
});
