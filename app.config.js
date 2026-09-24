module.exports = ({ config }) => {
  const channel = process.env.APP_UPDATE_CHANNEL
    ?? (process.env.GITHUB_REF_NAME === 'main' ? 'production' : 'preview');
  if (!['preview', 'production'].includes(channel)) {
    throw new Error(`Unsupported APP_UPDATE_CHANNEL: ${channel}`);
  }

  return {
    ...config,
    updates: {
      ...config.updates,
      requestHeaders: {
        ...config.updates?.requestHeaders,
        'expo-channel-name': channel,
      },
    },
  };
};
