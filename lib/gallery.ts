/**
 * Writing an image to the device gallery.
 *
 * Separate from lib/shareImage.ts so the caption logic stays importable under
 * jest — `expo-media-library` needs its native module and throws on import
 * without one.
 */

import { Asset, getPermissionsAsync, requestPermissionsAsync } from 'expo-media-library';

export type SaveResult =
  | { status: 'saved' }
  /** Permission was refused; the caller should offer sharing instead. */
  | { status: 'denied' }
  | { status: 'failed'; error: unknown };

/**
 * `Asset.create` takes a file PATH. `captureRef` hands back a `file://` URI on
 * some platforms and a bare path on others, so try what we were given and fall
 * back to the other form rather than guessing which one this platform meant.
 */
async function createAsset(uri: string): Promise<void> {
  try {
    await Asset.create(uri);
  } catch (first) {
    const alternative = uri.startsWith('file://') ? uri.replace(/^file:\/\//, '') : `file://${uri}`;
    if (alternative === uri) throw first;
    await Asset.create(alternative);
  }
}

/**
 * Save a captured image to the device gallery.
 *
 * Asks for permission at the point of use rather than on launch — a mood
 * journal has no business requesting photo access until you press Save — and
 * asks for WRITE-ONLY access, because saving an image is no reason to be able
 * to read someone's photo library.
 *
 * Uses the class-based `Asset.create` API: `saveToLibraryAsync` is deprecated
 * in SDK 57 and throws rather than warning.
 */
export async function saveToGallery(uri: string): Promise<SaveResult> {
  try {
    const existing = await getPermissionsAsync(true, []);
    // `canAskAgain` false means the user has permanently refused; asking again
    // shows nothing and looks like the button is broken.
    const granted =
      existing.granted ||
      (existing.canAskAgain && (await requestPermissionsAsync(true, [])).granted);

    if (!granted) return { status: 'denied' };

    await createAsset(uri);
    return { status: 'saved' };
  } catch (error) {
    return { status: 'failed', error };
  }
}
