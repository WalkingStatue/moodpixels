/**
 * The journal owner's display name.
 *
 * `ProfileCard` used to hardcode "You" as a placeholder while the "tracking
 * since" line beside it was real data — a card that was half true. There is no
 * account and no server to get a name from, so it is simply stored on device.
 *
 * Pure helpers here; the storage calls are thin wrappers so screens do not have
 * to know the key.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { emotionMap } from '../components/MoodFace';
import type { EmotionName } from '../components/MoodFace';

export const PROFILE_NAME_KEY = 'moodpixels_profile_name';
export const PROFILE_AVATAR_KEY = 'moodpixels_profile_avatar';

/** Shown when no name has been set. */
export const DEFAULT_DISPLAY_NAME = 'You';

export const MAX_DISPLAY_NAME_LENGTH = 24;

/**
 * Clean a typed name for storage.
 *
 * Collapses runs of whitespace — a name pasted from elsewhere can carry
 * newlines, which would otherwise reflow the settings card — and trims to the
 * length limit. Returns an empty string for a blank name, which is the signal
 * to fall back to the default rather than store whitespace.
 */
export function normalizeDisplayName(input: string): string {
  return input.replace(/\s+/g, ' ').trim().slice(0, MAX_DISPLAY_NAME_LENGTH);
}

/** What to render, given whatever is stored. */
export function displayNameOrDefault(stored: string | null | undefined): string {
  const cleaned = normalizeDisplayName(stored ?? '');
  return cleaned || DEFAULT_DISPLAY_NAME;
}

export async function loadDisplayName(): Promise<string> {
  try {
    return displayNameOrDefault(await AsyncStorage.getItem(PROFILE_NAME_KEY));
  } catch {
    return DEFAULT_DISPLAY_NAME;
  }
}

/**
 * Store a name, or clear it when blank so the card falls back to the default
 * instead of showing an empty line.
 */
export async function saveDisplayName(name: string): Promise<string> {
  const cleaned = normalizeDisplayName(name);
  if (cleaned) {
    await AsyncStorage.setItem(PROFILE_NAME_KEY, cleaned);
  } else {
    await AsyncStorage.removeItem(PROFILE_NAME_KEY);
  }
  return cleaned || DEFAULT_DISPLAY_NAME;
}


// ─── Avatar face ────────────────────────────────────────────────────────────

/**
 * The face on the Settings card was hardcoded to `calm`, next to a name the
 * user can now set. No colour is stored alongside it: `MoodFace` falls back to
 * the emotion's own palette colour, which keeps a mood's face and its grid
 * cell from ever disagreeing about what, say, "calm" looks like.
 */
export const DEFAULT_AVATAR_EMOTION: EmotionName = 'calm';

export function isEmotionName(value: unknown): value is EmotionName {
  return typeof value === 'string' && value in emotionMap;
}

/**
 * Fall back for anything unrecognised — an emotion removed in a later version,
 * or a corrupted write — rather than rendering a face with no configuration.
 */
export function avatarOrDefault(stored: string | null | undefined): EmotionName {
  return isEmotionName(stored) ? stored : DEFAULT_AVATAR_EMOTION;
}

export async function loadAvatarEmotion(): Promise<EmotionName> {
  try {
    return avatarOrDefault(await AsyncStorage.getItem(PROFILE_AVATAR_KEY));
  } catch {
    return DEFAULT_AVATAR_EMOTION;
  }
}

export async function saveAvatarEmotion(emotion: EmotionName): Promise<void> {
  await AsyncStorage.setItem(PROFILE_AVATAR_KEY, emotion);
}
