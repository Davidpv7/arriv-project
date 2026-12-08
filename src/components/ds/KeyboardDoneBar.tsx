import { InputAccessoryView, Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';

import { colors, fonts, space, touchTarget } from '@/theme/tokens';

import { Text } from './Text';

/** Text fields point at this bar (iOS) so every keyboard has a way to close. */
export const KEYBOARD_DONE_ID = 'arriv-keyboard-done';

/**
 * A "Done" bar above the iPhone keyboard. Number pads (dates, visa subclass) have no
 * return key, so without it the keyboard can't be closed. Rendered once at the app root;
 * Android keyboards have their own hide key, and the web has none to hide.
 */
export function KeyboardDoneBar({ label }: { label: string }) {
  if (Platform.OS !== 'ios') return null;
  return (
    <InputAccessoryView nativeID={KEYBOARD_DONE_ID}>
      <View style={styles.bar}>
        <Pressable
          onPress={() => Keyboard.dismiss()}
          accessibilityRole="button"
          accessibilityLabel={label}
          hitSlop={8}
          style={({ pressed }) => [styles.done, pressed && styles.pressed]}
        >
          <Text style={styles.doneText}>{label}</Text>
        </Pressable>
      </View>
    </InputAccessoryView>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.rule,
    paddingHorizontal: space[4],
  },
  done: { minHeight: touchTarget, justifyContent: 'center', paddingHorizontal: space[2] },
  doneText: { fontFamily: fonts.sans800, fontSize: 16, color: colors.navy },
  pressed: { opacity: 0.6 },
});
