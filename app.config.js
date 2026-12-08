const { existsSync } = require('node:fs');
const { join } = require('node:path');

module.exports = ({ config }) => {
  const variant = process.env.APP_VARIANT ?? 'development';
  const channel = process.env.APP_UPDATE_CHANNEL
    ?? (variant === 'development' ? 'development' : process.env.GITHUB_REF_NAME === 'main' ? 'production' : 'preview');
  if (!['development', 'preview', 'staging', 'production'].includes(channel)) {
    throw new Error(`Unsupported APP_UPDATE_CHANNEL: ${channel}`);
  }

  const previewPushEnabled = channel === 'preview' && existsSync(join(__dirname, 'google-services.json'));
  const isDevelopment = variant === 'development';
  const packageName = isDevelopment
    ? 'com.walkingstatuesteam.moodpixels.dev'
    : 'com.walkingstatuesteam.moodpixels';
  const rawVersionCode = process.env.ANDROID_VERSION_CODE;
  const versionCode = isDevelopment ? 1 : Number(rawVersionCode);
  if (!Number.isSafeInteger(versionCode) || versionCode < 1 || versionCode > 2_100_000_000) {
    throw new Error('A valid ANDROID_VERSION_CODE is required for preview, staging, and production builds.');
  }

  return {
    ...config,
    name: isDevelopment ? 'MoodPixels Dev' : config.name,
    icon: isDevelopment ? './assets/images/icon-dark.png' : config.icon,
    scheme: isDevelopment ? 'moodpixels-dev' : config.scheme,
    extra: { ...config.extra, ...(previewPushEnabled ? { previewPushEnabled: true } : {}) },
    android: {
      ...config.android,
      package: packageName,
      versionCode,
      ...(previewPushEnabled ? { googleServicesFile: './google-services.json' } : {}),
      ...(channel === 'preview' ? {
        permissions: [...(config.android?.permissions ?? []), 'android.permission.REQUEST_INSTALL_PACKAGES'],
      } : {}),
      adaptiveIcon: {
        ...config.android?.adaptiveIcon,
        backgroundColor: isDevelopment ? '#291D36' : config.android?.adaptiveIcon?.backgroundColor,
      },
    },
    updates: {
      ...config.updates,
      requestHeaders: {
        ...config.updates?.requestHeaders,
        'expo-channel-name': channel,
      },
    },
  };
};
