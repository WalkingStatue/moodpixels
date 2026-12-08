import { createHash } from 'node:crypto';
import { File } from 'expo-file-system';
import { startActivityAsync } from 'expo-intent-launcher';
import { downloadAndroidUpdate, installAndroidUpdate } from '../lib/installAndroidUpdate';

const mockApk = {
  uri: 'file:///cache/moodpixels-update.apk',
  contentUri: 'content://moodpixels/apk',
  exists: false,
  open: jest.fn(),
  delete: jest.fn(),
};

jest.mock('expo-file-system', () => ({
  File: Object.assign(jest.fn(() => mockApk), { createDownloadTask: jest.fn() }),
  FileMode: { ReadOnly: 'r' },
  Paths: { cache: 'file:///cache' },
}));
jest.mock('expo-intent-launcher', () => ({ startActivityAsync: jest.fn() }));

const bytes = Uint8Array.of(11, 22, 33);
const candidate = {
  version: '0.2.0-preview.30',
  url: 'https://github.com/WalkingStatue/moodpixels/releases/download/v0.2.0-preview.30/app-release.apk',
  sha256: createHash('sha256').update(bytes).digest('hex'),
};

beforeEach(() => {
  jest.clearAllMocks();
  mockApk.exists = false;
  mockApk.open.mockImplementation(() => ({
    close: jest.fn(),
    readBytes: jest.fn().mockResolvedValueOnce(bytes).mockResolvedValue(new Uint8Array()),
  }));
  jest.mocked(File.createDownloadTask).mockImplementation(() => ({
    release: jest.fn(),
    downloadAsync: async () => {
      mockApk.exists = true;
      return mockApk;
    },
  }) as unknown as ReturnType<typeof File.createDownloadTask>);
});

it('downloads and verifies the file before handing a content URI to Android', async () => {
  const apk = await downloadAndroidUpdate(candidate, new AbortController().signal, jest.fn());
  expect(File.createDownloadTask).toHaveBeenCalledWith(candidate.url, mockApk, expect.any(Object));
  expect(apk).toBe(mockApk);
  expect(startActivityAsync).not.toHaveBeenCalled();

  await installAndroidUpdate(apk!);
  expect(startActivityAsync).toHaveBeenCalledWith('android.intent.action.VIEW', {
    data: 'content://moodpixels/apk',
    type: 'application/vnd.android.package-archive',
    flags: 1,
  });
});

it('deletes a download that fails checksum validation', async () => {
  await expect(downloadAndroidUpdate({ ...candidate, sha256: '0'.repeat(64) }, new AbortController().signal, jest.fn()))
    .rejects.toThrow('checksum');
  expect(mockApk.delete).toHaveBeenCalledTimes(1);
  expect(startActivityAsync).not.toHaveBeenCalled();
});

it('allows cancellation while verifying the downloaded APK', async () => {
  const controller = new AbortController();
  const result = await downloadAndroidUpdate(candidate, controller.signal, () => {
    setTimeout(() => controller.abort(), 0);
  });

  expect(result).toBeUndefined();
  expect(controller.signal.aborted).toBe(true);
  expect(mockApk.delete).toHaveBeenCalledTimes(1);
  expect(startActivityAsync).not.toHaveBeenCalled();
});
