import {
  encryptBackup,
  decryptBackup,
  isEncryptedBackup,
  type EncryptedBackup,
} from '../lib/backupCrypto';
import { AES, CBC, Hex, HmacSHA256, PBKDF2, Pkcs7, SHA256Algo } from 'crypto-es';

const SAMPLE_JSON = JSON.stringify({
  version: 4,
  moods: [{ id: '1', label: 'Happy' }],
  entries: [],
  entryMoods: [],
});

describe('encrypted envelope structure', () => {
  const envelope = {
    encrypted: true as const, envelopeVersion: 2 as const, iterations: 100_000,
    salt: '00'.repeat(16), iv: '11'.repeat(16), ciphertext: '22'.repeat(16), mac: '33'.repeat(32),
  };
  it.each(['zz'.repeat(16), '22'.repeat(15), '22'.repeat(3 * 1024 * 1024)])('rejects invalid or excessive ciphertext before key derivation', (ciphertext) => {
    expect(isEncryptedBackup({ ...envelope, ciphertext })).toBe(false);
    expect(decryptBackup({ ...envelope, ciphertext }, 'passphrase').ok).toBe(false);
  });
  it('requires the authentication tag', () => {
    expect(isEncryptedBackup({ ...envelope, mac: undefined })).toBe(false);
  });
});

describe('encryptBackup / decryptBackup', () => {
  it('reads the legacy v1 algorithm without using the current exporter', () => {
    const salt = Hex.parse('00112233445566778899aabbccddeeff');
    const iv = Hex.parse('ffeeddccbbaa99887766554433221100');
    const passphrase = 'legacy-test-password';
    const key = PBKDF2(passphrase, salt, { keySize: 8, iterations: 100_000, hasher: SHA256Algo });
    const ciphertext = AES.encrypt(SAMPLE_JSON, key, { iv, mode: CBC, padding: Pkcs7 }).ciphertext!.toString(Hex);
    const legacy: EncryptedBackup = {
      encrypted: true, envelopeVersion: 1, iterations: 100_000,
      salt: salt.toString(Hex), iv: iv.toString(Hex), ciphertext,
      mac: HmacSHA256(ciphertext, key).toString(Hex),
    };
    expect(decryptBackup(legacy, passphrase)).toEqual({ ok: true, json: SAMPLE_JSON });
  });
  it('round-trips: encrypt then decrypt returns identical JSON', () => {
    const passphrase = 'test-passphrase-123!';
    const envelope = encryptBackup(SAMPLE_JSON, passphrase);

    expect(envelope.encrypted).toBe(true);
    expect(envelope.envelopeVersion).toBe(2);
    expect(typeof envelope.salt).toBe('string');
    expect(typeof envelope.iv).toBe('string');
    expect(typeof envelope.ciphertext).toBe('string');

    const result = decryptBackup(envelope, passphrase);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(JSON.parse(result.json)).toEqual(JSON.parse(SAMPLE_JSON));
    }
  });

  it('rejects a wrong passphrase with a meaningful error', () => {
    const envelope = encryptBackup(SAMPLE_JSON, 'correct-password');
    const result = decryptBackup(envelope, 'wrong-password');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/wrong passphrase/i);
    }
  });

  it('rejects tampered ciphertext', () => {
    const envelope = encryptBackup(SAMPLE_JSON, 'password');

    // Flip a byte in the ciphertext.
    const tampered: EncryptedBackup = {
      ...envelope,
      ciphertext: `${envelope.ciphertext.startsWith('00') ? 'ff' : '00'}${envelope.ciphertext.slice(2)}`,
    };

    const result = decryptBackup(tampered, 'password');
    expect(result.ok).toBe(false);
  });

  it('rejects a modified authenticated header', () => {
    const envelope = encryptBackup(SAMPLE_JSON, 'password');
    const tampered: EncryptedBackup = {
      ...envelope,
      iv: `${envelope.iv.startsWith('00') ? 'ff' : '00'}${envelope.iv.slice(2)}`,
    };
    expect(decryptBackup(tampered, 'password').ok).toBe(false);
  });

  it('uses different salt and IV for each call (not deterministic)', () => {
    const a = encryptBackup(SAMPLE_JSON, 'pw');
    const b = encryptBackup(SAMPLE_JSON, 'pw');

    // Salt and IV must differ; ciphertext is therefore also different.
    expect(a.salt).not.toBe(b.salt);
    expect(a.iv).not.toBe(b.iv);
    expect(a.ciphertext).not.toBe(b.ciphertext);
  });

  it('stores the iteration count in the envelope', () => {
    const envelope = encryptBackup(SAMPLE_JSON, 'pw');
    expect(envelope.iterations).toBeGreaterThanOrEqual(100_000);
  });
});

describe('isEncryptedBackup', () => {
  it('detects an encrypted envelope', () => {
    const envelope = encryptBackup(SAMPLE_JSON, 'pw');
    expect(isEncryptedBackup(envelope)).toBe(true);
  });

  it('rejects a plaintext backup', () => {
    expect(isEncryptedBackup(JSON.parse(SAMPLE_JSON))).toBe(false);
  });

  it('rejects non-objects', () => {
    expect(isEncryptedBackup(null)).toBe(false);
    expect(isEncryptedBackup('string')).toBe(false);
    expect(isEncryptedBackup(42)).toBe(false);
  });
});
