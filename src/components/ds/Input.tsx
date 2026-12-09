import { useState, type ComponentRef, type Ref } from 'react';
import { Platform, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { colors, fonts, radius, space, touchTarget } from '@/theme/tokens';

import { KEYBOARD_DONE_ID } from './KeyboardDoneBar';
import { useRevealOnFocus } from './Screen';
import { Text } from './Text';

export type InputProps = TextInputProps & {
  label: string;
  hint?: string;
  error?: string;
  /** Keep the label for screen readers only (chat composer). */
  hideLabel?: boolean;
  /** iPhone: show the "Done" bar above the keyboard (off for the chat composer). */
  doneBar?: boolean;
  /** The text field, e.g. to focus it when someone taps Reply. */
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

/** Text field: DM Mono label above, card fill, pill radius. Never rotated. */
export function Input({
  label,
  hint,
  error,
  style,
  onFocus,
  onBlur,
  multiline,
  hideLabel = false,
  doneBar = true,
  ref,
  ...rest
}: InputProps) {
  const [focused, setFocused] = useState(false);
  const reveal = useRevealOnFocus();
  const borderColor = error ? colors.rust : focused ? colors.navy : colors.rule;

  return (
    <View style={styles.wrap}>
      {!hideLabel && (
        <Text
          variant="label"
          color="muted"
          nativeID={rest.nativeID ? `${rest.nativeID}-label` : undefined}
        >
          {label}
        </Text>
      )}
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={colors.muted}
        inputAccessoryViewID={doneBar && Platform.OS === 'ios' ? KEYBOARD_DONE_ID : undefined}
        multiline={multiline}
        style={[styles.field, multiline && styles.multiline, { borderColor }, style]}
        onFocus={(e) => {
          setFocused(true);
          reveal();
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        {...rest}
      />
      {error ? (
        <Text variant="meta" color="rust" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="meta" color="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[1] + 2, alignSelf: 'stretch' },
  field: {
    minHeight: touchTarget + 4,
    borderRadius: radius.pill,
    borderWidth: 2,
    backgroundColor: colors.card,
    paddingHorizontal: space[4] + 2,
    color: colors.navy,
    fontFamily: fonts.sans600,
    fontSize: 15,
  },
  multiline: {
    borderRadius: radius.ticket,
    paddingVertical: space[3],
    minHeight: 96,
    textAlignVertical: 'top',
  },
});
