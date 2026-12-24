import * as Clipboard from 'expo-clipboard';
import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import { Platform, type View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** The view a card is drawn in. */
export type CardView = ComponentRef<typeof View>;

/** shared: the share sheet opened. saved: the browser downloaded it. */
export type ShareImageResult = 'shared' | 'saved' | 'failed';

/**
 * Turn a card on screen into a PNG and share it. The caption (with its link) is copied
 * first: share sheets drop text sent with an image in most apps, so people paste it, or
 * put the link on an Instagram link sticker.
 */
export async function shareImage({
  view,
  size,
  caption,
  fileName,
  title,
}: {
  view: RefObject<CardView | null>;
  size: { width: number; height: number };
  caption: string;
  fileName: string;
  title: string;
}): Promise<ShareImageResult> {
  try {
    if (Platform.OS !== 'web') {
      const uri = await captureRef(view, { format: 'png', result: 'tmpfile', fileName, ...size });
      await Clipboard.setStringAsync(caption);
      await Sharing.shareAsync(uri, {
        mimeType: 'image/png',
        UTI: 'public.png',
        dialogTitle: title,
      });
      return 'shared';
    }
    return await shareOnWeb(view, size, caption, `${fileName}.png`, title);
  } catch {
    return 'failed';
  }
}

async function shareOnWeb(
  view: RefObject<CardView | null>,
  size: { width: number; height: number },
  caption: string,
  fileName: string,
  title: string,
): Promise<ShareImageResult> {
  const dataUri = await captureRef(view, { format: 'png', result: 'data-uri', ...size });
  const blob = await (await fetch(dataUri)).blob();
  const file = new File([blob], fileName, { type: 'image/png' });
  await navigator.clipboard?.writeText(caption).catch(() => undefined);

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: caption, title });
      return 'shared';
    } catch (error) {
      // Closing the sheet isn't a failure; anything else falls back to a download.
      if (error instanceof Error && error.name === 'AbortError') return 'shared';
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  return 'saved';
}
