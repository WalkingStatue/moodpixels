const repository = 'WalkingStatue/moodpixels';
const pageSize = 30;

export type AndroidUpdate = { version: string; url: string; sha256: string };

type Release = {
  tag_name: string;
  draft: boolean;
  assets: { name: string; state: string }[];
};

async function readJson(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Update service returned HTTP ${response.status}`);
  return response.json();
}

/** Compare the signed APK identity with the installed binary, even after an OTA. */
export async function findAndroidUpdate(
  channel: 'preview' | 'production',
  packageName: string | null,
  build: string | null,
): Promise<AndroidUpdate | null> {
  const installed = Number(build);
  if (!packageName || !Number.isSafeInteger(installed) || installed < 1) {
    throw new Error('Installed Android build identity unavailable');
  }
  const tagPattern = channel === 'preview' ? /^v\d+\.\d+\.\d+-preview\.\d+$/ : /^v\d+\.\d+\.\d+$/;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    for (let page = 1; ; page++) {
      const releases: Release[] = await readJson(
        `https://api.github.com/repos/${repository}/releases?per_page=${pageSize}&page=${page}`,
        controller.signal,
      );
      for (const release of releases) {
        if (release.draft || !tagPattern.test(release.tag_name)) continue;
        const assets = release.assets.filter(asset => asset.state === 'uploaded').map(asset => asset.name);
        if (!assets.includes('app-release.apk') || !assets.includes('moodpixels-build-identity.json')) continue;
        const version = release.tag_name.slice(1);
        const base = `https://github.com/${repository}/releases/download/${release.tag_name}`;
        const identity = await readJson(`${base}/moodpixels-build-identity.json`, controller.signal);
        if (identity.schemaVersion !== 1 || identity.channel !== channel || identity.packageName !== packageName ||
            identity.versionName !== version || !Number.isSafeInteger(identity.versionCode) ||
            identity.versionCode < 1 || typeof identity.apkSha256 !== 'string' || !/^[a-f0-9]{64}$/.test(identity.apkSha256)) {
          throw new Error('Unexpected Android release identity');
        }
        return identity.versionCode > installed
          ? { version, url: `${base}/app-release.apk`, sha256: identity.apkSha256 }
          : null;
      }
      if (releases.length < pageSize) return null;
    }
  } finally {
    clearTimeout(timeout);
  }
}
