import { AES, CBC, Hex, HmacSHA256, PBKDF2, Pkcs7, SHA256Algo } from 'crypto-es';
import { encryptBackup, encryptBackupAsync, decryptBackup, decryptBackupAsync, type EncryptedBackup } from '../lib/backupCrypto';

const json = JSON.stringify({ note: 'Fictional café 🙂 नमस्ते', entries: [] });
const password = 'test🔒passphrase';
// These tests use the production PBKDF2 iteration count, including on busy CI runners.
jest.setTimeout(90_000);

it('writes an async v2 envelope readable by the existing synchronous reader', async () => {
  const envelope = await encryptBackupAsync(json, password);
  expect(envelope.iterations).toBe(100_000);
  expect(envelope.envelopeVersion).toBe(2);
  expect(decryptBackup(envelope, password)).toEqual({ ok: true, json });
});

it('reads an existing sync v2 envelope and rejects wrong passwords and changed headers', async () => {
  const envelope = encryptBackup(json, password);
  await expect(decryptBackupAsync(envelope, password)).resolves.toEqual({ ok: true, json });
  expect((await decryptBackupAsync(envelope, 'incorrect')).ok).toBe(false);
  expect((await decryptBackupAsync({ ...envelope, iv: '00'.repeat(16) }, password)).ok).toBe(false);
});

it('reads legacy v1 bytes generated independently of the async exporter', async () => {
  const salt = Hex.parse('00112233445566778899aabbccddeeff');
  const iv = Hex.parse('ffeeddccbbaa99887766554433221100');
  const key = PBKDF2(password, salt, { keySize: 8, iterations: 100_000, hasher: SHA256Algo });
  const ciphertext = AES.encrypt(json, key, { iv, mode: CBC, padding: Pkcs7 }).ciphertext!.toString(Hex);
  const envelope: EncryptedBackup = { encrypted: true, envelopeVersion: 1, iterations: 100_000, salt: salt.toString(Hex), iv: iv.toString(Hex), ciphertext, mac: HmacSHA256(ciphertext, key).toString(Hex) };
  await expect(decryptBackupAsync(envelope, password)).resolves.toEqual({ ok: true, json });
});

it('yields to timers while deriving the key', async () => {
  let ticks = 0;
  const timer = setInterval(() => ticks++, 1);
  try {
    await encryptBackupAsync(json, password);
    expect(ticks).toBeGreaterThan(0);
  } finally {
    clearInterval(timer);
  }
});

it('rejects invalid work factors and malformed envelopes before expensive work', async () => {
  await expect(encryptBackupAsync(json, password, 99_999)).rejects.toThrow('supported range');
  const malformed = { encrypted: true, envelopeVersion: 2, iterations: 100_000, ciphertext: 'zz' } as EncryptedBackup;
  expect((await decryptBackupAsync(malformed, password)).ok).toBe(false);
});
