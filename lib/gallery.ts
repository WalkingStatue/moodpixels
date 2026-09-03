/**
 * Writing an image to the device gallery.
 *
 * Separate from lib/shareImage.ts so the caption logic stays importable under
 * jest — `expo-media-library` needs its native module and throws on import
 * without one.
 */

import * as MediaLibrary from 'expo-media-library';

export type SaveResult =
  | { status: 'saved' }
  /** Permission was refused; the caller should offer sharing instead. */
  | { status: 'denied' }
  | { status: 'failed'; error: unknown };

/**
 * Save a captured image to the device gallery.
 *
 * Asks for permission at the point of use rather than on launch — a mood
 * journal has no business requesting photo access until you press Save.
 */
export async function saveToGallery(uri: string): Promise<SaveResult> {
  try {
    const existing = await MediaLibrary.getPermissionsAsync();
    // `canAskAgain` false means the user has permanently refused; asking again
    // shows nothing and looks like the button is broken.
    const granted =
      existing.granted ||
      (existing.canAskAgain && (await MediaLibrary.requestPermissionsAsync()).granted);

    if (!granted) return { status: 'denied' };

    await MediaLibrary.saveToLibraryAsync(uri);
    return { status: 'saved' };
  } catch (error) {
    return { status: 'failed', error };
  }
}
