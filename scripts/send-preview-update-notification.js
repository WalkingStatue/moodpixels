const { sign } = require('node:crypto');

const tokenEndpoint = 'https://oauth2.googleapis.com/token';

async function post(url, headers, body) {
  const response = await fetch(url, { method: 'POST', headers, body, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) {
    throw new Error(`Request to ${new URL(url).hostname} failed (HTTP ${response.status})`);
  }
  return response.json();
}

async function sendPreviewUpdateNotification(env, validateOnly = false) {
  const { FCM_SENDER_BASE64, FIREBASE_ANDROID_CONFIG_BASE64, RELEASE_TAG } = env;
  if (!FCM_SENDER_BASE64 || !FIREBASE_ANDROID_CONFIG_BASE64) {
    console.log('Preview notification credentials are unavailable.');
    return;
  }
  if (!/^v\d+\.\d+\.\d+-preview\.\d+$/.test(RELEASE_TAG ?? '')) {
    throw new Error('Expected a preview release tag');
  }

  let sender;
  let config;
  try {
    sender = JSON.parse(Buffer.from(FCM_SENDER_BASE64, 'base64').toString('utf8'));
    config = JSON.parse(Buffer.from(FIREBASE_ANDROID_CONFIG_BASE64, 'base64').toString('utf8'));
  } catch {
    throw new Error('Invalid Firebase credential JSON');
  }
  const project = config.project_info?.project_id;
  if (typeof project !== 'string' || !/^[a-z][a-z0-9-]{4,29}$/.test(project) || sender.project_id !== project) {
    throw new Error('Firebase Android config and sender must name the same project');
  }

  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const claims = encode({
    iss: sender.client_email,
    aud: tokenEndpoint,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    iat: now,
    exp: now + 300,
  });
  const input = `${encode({ alg: 'RS256', typ: 'JWT' })}.${claims}`;
  const assertion = `${input}.${sign('RSA-SHA256', Buffer.from(input), sender.private_key).toString('base64url')}`;
  const token = await post(tokenEndpoint, { 'content-type': 'application/x-www-form-urlencoded' },
    new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }));

  const result = await post(`https://fcm.googleapis.com/v1/projects/${project}/messages:send`,
    { authorization: `Bearer ${token.access_token}`, 'content-type': 'application/json' },
    JSON.stringify({
      validate_only: validateOnly,
      message: {
        topic: 'moodpixels-preview-releases',
        notification: {
          title: 'MoodPixels update available',
          body: `Preview ${RELEASE_TAG.slice(1)} is ready. Open MoodPixels to check for updates.`,
        },
        data: { type: 'moodpixels-preview-update', version: RELEASE_TAG },
        android: { notification: { channel_id: 'moodpixels-updates', tag: 'moodpixels-preview-release' } },
      },
    }));
  console.log(`Firebase accepted the ${validateOnly ? 'validation request' : 'preview update notification'} ${result.name ?? ''}.`);
}

if (require.main === module) {
  sendPreviewUpdateNotification(process.env, process.argv.includes('--validate-only')).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { sendPreviewUpdateNotification };
