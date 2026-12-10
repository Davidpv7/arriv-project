import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, fonts, radius, space, touchTarget, type FillColor } from '@/theme/tokens';

import { AirmailStripe } from './AirmailStripe';
import { Avatar } from './Avatar';
import { NameTag } from './BadgeStamp';
import { Button } from './Button';
import { Icon } from './Icon';
import { Postmark, type PostmarkProps } from './Postmark';
import { Stamp } from './Stamp';
import { Text } from './Text';

export type PostcardProps = {
  author: {
    name: string;
    initials: string;
    avatarUri?: string | null;
    avatarFill?: FillColor;
    /** A small tag beside the name, e.g. "Founder". */
    badge?: string;
    /** Opens the author. Only used when the card itself isn't pressable (no nested buttons). */
    onPress?: () => void;
    accessibilityLabel?: string;
  };
  /** DM Mono line under the name, e.g. "SYDNEY NEWCOMERS · 2H". */
  meta: string;
  community?: { initials: string; fill?: FillColor; name: string };
  body: string;
  /** Small DM Mono tag above the text, e.g. "QUESTION". */
  tag?: string;
  /** Long posts are cut to this many lines in lists; detail views pass undefined. */
  bodyLines?: number;
  /** Journey updates only: one postmark to the right of the text. */
  postmark?: Omit<PostmarkProps, 'size'>;
  /** Images, a question tag, etc. go between body and footer. */
  children?: ReactNode;
  likes: {
    count: number;
    label: string;
    liked?: boolean;
    onPress?: () => void;
    accessibilityLabel: string;
  };
  comments: { label: string; onPress?: () => void };
  /** A footer button, e.g. Connect on Discover. */
  action?: { label: string; onPress?: () => void; disabled?: boolean };
  onPress?: () => void;
};

/** A feed post as a postcard. Plain posts and questions share it; journey updates add a postmark. */
export function Postcard({
  author,
  meta,
  community,
  body,
  tag,
  bodyLines,
  postmark,
  children,
  likes,
  comments,
  action,
  onPress,
}: PostcardProps) {
  return (
    <View style={styles.card}>
      <AirmailStripe />
      {/* A disabled Pressable would mark everything inside it (the author link) disabled. */}
      <Content onPress={onPress}>
        <View style={styles.head}>
          {author.onPress && !onPress ? (
            <Pressable
              onPress={author.onPress}
              accessibilityRole="link"
              accessibilityLabel={author.accessibilityLabel ?? author.name}
              style={({ pressed }) => [styles.authorLink, pressed && styles.pressed]}
            >
              <Avatar initials={author.initials} uri={author.avatarUri} fill={author.avatarFill} />
              <View style={styles.who}>
                <AuthorName name={author.name} badge={author.badge} />
                <Text variant="label" color="muted" style={styles.meta} numberOfLines={1}>
                  {meta}
                </Text>
              </View>
            </Pressable>
          ) : (
            <>
              <Avatar initials={author.initials} uri={author.avatarUri} fill={author.avatarFill} />
              <View style={styles.who}>
                <AuthorName name={author.name} badge={author.badge} />
                <Text variant="label" color="muted" style={styles.meta} numberOfLines={1}>
                  {meta}
                </Text>
              </View>
            </>
          )}
          {community && (
            <Stamp
              label={community.initials}
              fill={community.fill}
              accessibilityLabel={community.name}
            />
          )}
        </View>

        {tag ? (
          <View style={styles.tag}>
            <Text variant="label">{tag}</Text>
          </View>
        ) : null}
        <View style={styles.bodyRow}>
          <Text variant="body" style={styles.flex} numberOfLines={bodyLines}>
            {body}
          </Text>
          {postmark && (
            <View style={styles.postmark}>
              <Postmark {...postmark} size={88} />
            </View>
          )}
        </View>
        {children}
      </Content>

      <View style={styles.foot}>
        <Pressable
          onPress={likes.onPress}
          accessibilityRole="button"
          accessibilityLabel={likes.accessibilityLabel}
          accessibilityState={{ selected: !!likes.liked }}
          style={styles.footAction}
          hitSlop={4}
        >
          <Icon name="heart" size={20} color={likes.liked ? 'rust' : 'navy'} filled={likes.liked} />
          <Text style={styles.footText}>{likes.label}</Text>
        </Pressable>
        <Pressable
          onPress={comments.onPress}
          accessibilityRole="button"
          style={styles.footAction}
          hitSlop={4}
        >
          <Icon name="chat" size={20} />
          <Text style={styles.footText}>{comments.label}</Text>
        </Pressable>
        {action && (
          <View style={styles.footEnd}>
            <Button
              label={action.label}
              variant="secondary"
              disabled={action.disabled}
              onPress={action.onPress}
            />
          </View>
        )}
      </View>
    </View>
  );
}

function AuthorName({ name, badge }: { name: string; badge?: string }) {
  return (
    <View style={styles.nameRow}>
      <Text style={styles.name} numberOfLines={1}>
        {name}
      </Text>
      {badge ? <NameTag label={badge} /> : null}
    </View>
  );
}

/** The card body: a link to the post in lists, a plain view on the post's own page. */
function Content({ onPress, children }: { onPress?: () => void; children: ReactNode }) {
  if (!onPress) return <View style={styles.content}>{children}</View>;
  return (
    <Pressable onPress={onPress} style={styles.content} accessibilityRole="link">
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.postcard,
    overflow: 'hidden',
  },
  content: { paddingTop: space[3], paddingHorizontal: space[4], gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  authorLink: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  pressed: { opacity: 0.8 },
  who: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  name: { flexShrink: 1, fontFamily: fonts.sans800, fontSize: 16, lineHeight: 20 },
  meta: { fontSize: 12 },
  tag: {
    alignSelf: 'flex-start',
    backgroundColor: colors.sky,
    borderRadius: radius.stamp,
    paddingHorizontal: space[2],
    paddingVertical: 2,
  },
  bodyRow: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  postmark: { marginRight: -space[1] },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: space[4],
    rowGap: space[1],
    marginTop: space[3],
    marginHorizontal: space[4],
    paddingBottom: space[3],
    borderTopWidth: 1,
    borderTopColor: colors.rule,
    paddingTop: space[1],
  },
  footAction: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: touchTarget },
  footText: { fontFamily: fonts.sans800, fontSize: 14, lineHeight: 18 },
  footEnd: { marginLeft: 'auto' },
  flex: { flex: 1 },
});
