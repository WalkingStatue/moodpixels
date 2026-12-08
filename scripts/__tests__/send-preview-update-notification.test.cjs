const assert = require('node:assert/strict');
const { generateKeyPairSync } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { sendPreviewUpdateNotification } = require('../send-preview-update-notification');
const yaml = require('yaml');

test('sends the Android preview release to the opt-in Firebase topic', async (context) => {
  const project = 'moodpixels-test';
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64');
  const env = {
    FCM_SENDER_BASE64: encode({ project_id: project, client_email: 'sender@example.invalid', private_key: privateKey }),
    FIREBASE_ANDROID_CONFIG_BASE64: encode({ project_info: { project_id: project } }),
    RELEASE_TAG: 'v0.3.0-preview.1',
  };
  const fetch = context.mock.method(globalThis, 'fetch', async (url) => ({
    ok: true,
    json: async () => url.includes('oauth2.googleapis.com') ? { access_token: 'mock-token' } : { name: 'test-message' },
  }));

  await assert.rejects(sendPreviewUpdateNotification({ ...env, RELEASE_TAG: 'v0.3.0' }), /Expected a preview release/);
  assert.equal(fetch.mock.callCount(), 0);
  await sendPreviewUpdateNotification(env, true);
  const [url, options] = fetch.mock.calls[1].arguments;
  assert.equal(url, `https://fcm.googleapis.com/v1/projects/${project}/messages:send`);
  assert.equal(options.headers.authorization, 'Bearer mock-token');
  const { message, validate_only: validateOnly } = JSON.parse(options.body);
  assert.equal(validateOnly, true);
  assert.equal(message.topic, 'moodpixels-preview-releases');
  assert.equal(message.android.notification.channel_id, 'moodpixels-updates');
  assert.equal(message.data.type, 'moodpixels-preview-update');
});

test('notification job waits for preview delivery', () => {
  const workflow = yaml.parse(fs.readFileSync(path.join(__dirname, '../../.github/workflows/release.yml'), 'utf8'));
  const job = workflow.jobs.notify_preview_release;
  assert.deepEqual(job.needs, ['release', 'publish_android_artifacts']);
  assert.match(job.if, /needs.release.result == 'success'/);
  assert.match(job.if, /needs.release.outputs.channel == 'preview'/);
  assert.match(job.if, /needs.release.outputs.build_apk == 'false' \|\| needs.publish_android_artifacts.result == 'success'/);
});
