import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { supabase } from '@/lib/supabase';

const BUCKET = 'avatars';
/** Profile photos are shown small; 512px is sharp on any screen. */
const SIZE = 512;

export type PickedPhoto = { uri: string; width: number; height: number };

/** Pick one photo from the library, cropped square where the phone offers it. Null if cancelled. */
export async function pickProfilePhoto(): Promise<PickedPhoto | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
    exif: false,
  });
  if (result.canceled || !result.assets[0]) return null;
  const { uri, width, height } = result.assets[0];
  return { uri, width, height };
}

/** The centred square of a photo (the web has no crop step). */
export function centreSquare(width: number, height: number) {
  const side = Math.min(width, height);
  return {
    originX: Math.floor((width - side) / 2),
    originY: Math.floor((height - side) / 2),
    width: side,
    height: side,
  };
}

/**
 * Square, 512px, re-encoded as JPEG. Re-encoding drops EXIF metadata, including GPS
 * location, as the privacy policy promises.
 */
async function preparePhoto(photo: PickedPhoto): Promise<string> {
  const context = ImageManipulator.manipulate(photo.uri);
  if (photo.width !== photo.height) context.crop(centreSquare(photo.width, photo.height));
  context.resize({ width: SIZE, height: SIZE });
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ compress: 0.85, format: SaveFormat.JPEG });
  return saved.uri;
}

/**
 * Uploads to avatars/{userId}/{time}.jpg and returns the path. A new name each time, so
 * every screen shows the new photo straight away instead of a cached old one.
 */
export async function uploadProfilePhoto(userId: string, photo: PickedPhoto): Promise<string> {
  const uri = await preparePhoto(photo);
  const path = `${userId}/${Date.now()}.jpg`;
  const body = await (await fetch(uri)).arrayBuffer();
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, body, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return path;
}

/** Removes an old photo. Only paths in the person's own folder (storage rules agree). */
export async function deleteProfilePhoto(userId: string, path: string | null | undefined) {
  if (!path || !path.startsWith(`${userId}/`)) return;
  await supabase.storage.from(BUCKET).remove([path]);
}
