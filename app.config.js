const appConfig = require('./app.json');

// EAS Build normally adds this native header from eas.json. Local and GitHub
// Actions builds use this config instead, so their OTA channel matches the
// branch they are built from.
const channel = process.env.APP_UPDATE_CHANNEL
  ?? (process.env.GITHUB_REF_NAME === 'main' ? 'production' : 'preview');

if (!['preview', 'production'].includes(channel)) {
  throw new Error(`APP_UPDATE_CHANNEL must be preview or production, received: ${channel}`);
}

module.exports = {
  ...appConfig,
  expo: {
    ...appConfig.expo,
    updates: {
      ...appConfig.expo.updates,
      requestHeaders: {
        ...appConfig.expo.updates.requestHeaders,
        'expo-channel-name': channel,
      },
    },
  },
};
