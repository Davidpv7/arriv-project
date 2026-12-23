import { Platform, Share } from 'react-native';

export type ShareResult = 'shared' | 'copied' | 'failed';

/**
 * Share a message with a link through the phone's share sheet. On the web it uses the
 * browser's share sheet where there is one, else copies the link.
 */
export async function shareLink({
  message,
  url,
}: {
  message: string;
  url: string;
}): Promise<ShareResult> {
  if (Platform.OS !== 'web') {
    try {
      // Android ignores `url`, so the link goes in the message too.
      await Share.share({ message: `${message}\n${url}` });
      return 'shared';
    } catch {
      return 'failed';
    }
  }

  const nav = typeof navigator === 'undefined' ? undefined : navigator;
  if (nav && 'share' in nav) {
    try {
      await nav.share({ text: message, url });
      return 'shared';
    } catch (error) {
      // Closing the sheet isn't a failure.
      if (error instanceof Error && error.name === 'AbortError') return 'shared';
    }
  }
  try {
    await nav?.clipboard.writeText(url);
    return 'copied';
  } catch {
    return 'failed';
  }
}
