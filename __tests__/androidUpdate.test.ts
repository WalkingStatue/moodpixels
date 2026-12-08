import { findAndroidUpdate } from '../lib/androidUpdate';

const packageName = 'com.walkingstatuesteam.moodpixels';
const signed = {
  tag_name: 'v0.2.0-preview.25', draft: false,
  assets: ['app-release.apk', 'moodpixels-build-identity.json'].map(name => ({ name, state: 'uploaded' })),
};
const identity = { channel: 'preview', schemaVersion: 1, versionName: '0.2.0-preview.25', versionCode: 1000031, packageName, apkSha256: 'a'.repeat(64) };
const originalFetch = global.fetch;
const fetchMock = jest.fn();
beforeEach(() => { global.fetch = fetchMock; fetchMock.mockReset(); });
afterEach(() => { global.fetch = originalFetch; });
function respond(data: unknown) {
  fetchMock.mockResolvedValueOnce({ ok: true, json: async () => data });
}

test('looks past OTA-only releases and other channels to find the next APK', async () => {
  respond(Array(30).fill({ ...signed, assets: [] }));
  respond([{ ...signed, tag_name: 'v1.0.0' }, { ...signed, draft: true }, signed]);
  respond(identity);
  const update = await findAndroidUpdate('preview', packageName, '1000030');
  expect(update?.url).toBe('https://github.com/WalkingStatue/moodpixels/releases/download/v0.2.0-preview.25/app-release.apk');
  expect(update?.sha256).toBe(identity.apkSha256);
  expect(fetchMock.mock.calls[1][0]).toContain('page=2');
});

test.each(['1000031', '1000032'])('does not offer an APK to installed build %s', async build => {
  respond([signed]);
  respond(identity);
  expect(await findAndroidUpdate('preview', packageName, build)).toBeNull();
});

test('rejects a mismatched identity and reports network failures', async () => {
  respond([signed]);
  respond({ ...identity, channel: 'production' });
  await expect(findAndroidUpdate('preview', packageName, '1')).rejects.toThrow('identity');
  fetchMock.mockResolvedValueOnce({ ok: false, status: 403 });
  await expect(findAndroidUpdate('preview', packageName, '1')).rejects.toThrow('HTTP 403');
});
