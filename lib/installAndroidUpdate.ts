import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { File, FileMode, Paths } from 'expo-file-system';
import { startActivityAsync } from 'expo-intent-launcher';
import type { AndroidUpdate } from './androidUpdate';

async function hasChecksum(file: File, expected: string, signal: AbortSignal) {
  if (!file.exists) return false;
  const hash = sha256.create();
  const handle = file.open(FileMode.ReadOnly);
  try {
    while (!signal.aborted) {
      const chunk = await handle.readBytes(1024 * 1024);
      if (!chunk.length) return bytesToHex(hash.digest()) === expected;
      hash.update(chunk);
      // Let the dialog render and process cancellation during verification.
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
    return false;
  } finally {
    handle.close();
  }
}

export async function downloadAndroidUpdate(
  update: AndroidUpdate,
  signal: AbortSignal,
  onProgress: (progress: number | null) => void,
) {
  const apk = new File(Paths.cache, 'moodpixels-update.apk');
  if (!(await hasChecksum(apk, update.sha256, signal))) {
    if (signal.aborted) return;
    try {
      if (apk.exists) apk.delete();
      const task = File.createDownloadTask(update.url, apk, {
        signal,
        onProgress: ({ bytesWritten, totalBytes }) => {
          if (totalBytes > 0) onProgress(Math.min(100, Math.floor(bytesWritten * 100 / totalBytes)));
        },
      });
      const downloaded = await task.downloadAsync().finally(() => task.release());
      onProgress(null);
      if (!downloaded || !(await hasChecksum(downloaded, update.sha256, signal))) {
        throw new Error('Android update checksum did not match the release');
      }
    } catch (error) {
      if (apk.exists) apk.delete();
      if (signal.aborted) return;
      throw error;
    }
  }

  if (!signal.aborted) return apk;
}

export async function installAndroidUpdate(apk: File) {
  await startActivityAsync('android.intent.action.VIEW', {
    data: apk.contentUri,
    type: 'application/vnd.android.package-archive',
    flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
  });
}
