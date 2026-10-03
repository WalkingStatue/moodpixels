/**
 * Passphrase-based backup encryption.
 *
 * Uses `crypto-es` (pure JS, no native code, OTA-safe) for both PBKDF2 key
 * derivation and AES-256 encryption. The backup file stores the salt and IV
 * alongside the ciphertext so it can be decrypted on any device — the
 * passphrase is the only secret.
 *
 * The passphrase is NEVER persisted. If the user forgets it, the backup is
 * unrecoverable — and the export screen says so.
 */

import {
  AES,
  CBC,
  CipherParams,
  Hex,
  HmacSHA256,
  PBKDF2,
  Pkcs7,
  SHA256Algo,
  Utf8,
  WordArray,
} from 'crypto-es';

/**
 * OWASP recommendation for PBKDF2-SHA256. In pure-JS environments without native
 * crypto bindings, 100,000 iterations provides solid brute-force resistance while
 * completing in ~1-2s. The value is stored in the envelope so that any change to
 * the default will not break older backups.
 */
export const DEFAULT_PBKDF2_ITERATIONS = 100_000;

/** Key length in bits. AES-256 needs exactly this. */
const KEY_BITS = 256;

/** Salt length in bytes. 16 is the NIST minimum for PBKDF2. */
const SALT_BYTES = 16;

/** IV length in bytes. AES-CBC uses a 16-byte IV. */
const IV_BYTES = 16;

export type EncryptedBackupV1 = {
  /** Marks the file as encrypted so import can distinguish it. */
  encrypted: true;
  /**
   * Format version of the encrypted envelope. The plaintext inside has its
   * own `version` field (see lib/backup.ts).
   */
  envelopeVersion: 1;
  /** PBKDF2 iteration count used for this file. */
  iterations: number;
  /** Hex-encoded random salt. */
  salt: string;
  /** Hex-encoded random IV. */
  iv: string;
  /** Hex-encoded AES-256-CBC ciphertext. */
  ciphertext: string;
  /** Hex-encoded HMAC-SHA256 authentication tag over the ciphertext. */
  mac: string;
};

/**
 * Version 2 binds every decrypt-relevant header to the authentication tag and
 * derives independent encryption and authentication keys. CBC is retained so
 * no native dependency is needed; encrypt-then-MAC makes it authenticated.
 */
export type EncryptedBackupV2 = Omit<EncryptedBackupV1, 'envelopeVersion'> & {
  envelopeVersion: 2;
};

export type EncryptedBackup = EncryptedBackupV1 | EncryptedBackupV2;

/**
 * Derive a 256-bit AES key from a passphrase using PBKDF2-SHA256.
 */
function deriveKey(
  passphrase: string,
  salt: WordArray,
  iterations: number,
): WordArray {
  return PBKDF2(passphrase, salt, {
    keySize: KEY_BITS / 32, // crypto-es measures key size in 32-bit words
    iterations,
    hasher: SHA256Algo,
  });
}

function deriveKeys(passphrase: string, salt: WordArray, iterations: number) {
  const material = PBKDF2(passphrase, salt, {
    keySize: (KEY_BITS * 2) / 32,
    iterations,
    hasher: SHA256Algo,
  });
  return {
    encryptionKey: WordArray.create(material.words.slice(0, KEY_BITS / 32), KEY_BITS / 8),
    authenticationKey: WordArray.create(material.words.slice(KEY_BITS / 32, (KEY_BITS * 2) / 32), KEY_BITS / 8),
  };
}

function authenticatedHeader(envelope: Pick<EncryptedBackup, 'envelopeVersion' | 'iterations' | 'salt' | 'iv'>): string {
  return `${envelope.envelopeVersion}|${envelope.iterations}|${envelope.salt}|${envelope.iv}`;
}

/** Generate a random WordArray of the given byte length. */
function randomBytes(n: number): WordArray {
  return WordArray.random(n);
}

/**
 * Encrypt a JSON-serialised backup with a user-provided passphrase.
 *
 * @returns A self-describing envelope that `decryptBackup` can reverse.
 */
export function encryptBackup(
  json: string,
  passphrase: string,
  iterations: number = DEFAULT_PBKDF2_ITERATIONS,
): EncryptedBackup {
  const salt = randomBytes(SALT_BYTES);
  const iv = randomBytes(IV_BYTES);
  if (!Number.isInteger(iterations) || iterations < DEFAULT_PBKDF2_ITERATIONS || iterations > 1_000_000) {
    throw new Error('Backup encryption iteration count is outside the supported range.');
  }
  const { encryptionKey, authenticationKey } = deriveKeys(passphrase, salt, iterations);

  const encrypted = AES.encrypt(json, encryptionKey, {
    iv,
    mode: CBC,
    padding: Pkcs7,
  });

  const ciphertextHex = (encrypted.ciphertext ?? WordArray.create()).toString(Hex);
  const header = { envelopeVersion: 2 as const, iterations, salt: salt.toString(Hex), iv: iv.toString(Hex) };
  const mac = HmacSHA256(`${authenticatedHeader(header)}|${ciphertextHex}`, authenticationKey).toString(Hex);

  return {
    encrypted: true,
    ...header,
    ciphertext: ciphertextHex,
    mac,
  };
}

export type DecryptResult =
  | { ok: true; json: string }
  | { ok: false; error: string };

/**
 * Detect whether a parsed JSON object is an encrypted backup envelope.
 */
export function isEncryptedBackup(raw: unknown): raw is EncryptedBackup {
  if (typeof raw !== 'object' || raw === null) return false;
  const value = raw as Record<string, unknown>;
  const hex = (candidate: unknown, bytes: number) =>
    typeof candidate === 'string' && new RegExp(`^[a-fA-F0-9]{${bytes * 2}}$`).test(candidate);
  return value.encrypted === true
    && (value.envelopeVersion === 1 || value.envelopeVersion === 2)
    && Number.isInteger(value.iterations)
    && typeof value.ciphertext === 'string' && value.ciphertext.length > 0
    && value.ciphertext.length <= 5 * 1024 * 1024 && value.ciphertext.length % 32 === 0
    && /^[a-fA-F0-9]+$/.test(value.ciphertext)
    && typeof value.mac === 'string' && /^[a-fA-F0-9]{64}$/.test(value.mac)
    && hex(value.salt, SALT_BYTES)
    && hex(value.iv, IV_BYTES);
}

/**
 * Decrypt an encrypted backup with the given passphrase.
 *
 * Returns the plaintext JSON string on success, or a human-readable error.
 * Uses HMAC-SHA256 authentication tag to reject wrong passphrases or tampered
 * ciphertexts immediately without exposing raw gibberish.
 */
export function decryptBackup(envelope: EncryptedBackup, passphrase: string): DecryptResult {
  try {
    if (!isEncryptedBackup(envelope)) return { ok: false, error: 'That encrypted backup is incomplete or damaged.' };
    const salt = Hex.parse(envelope.salt);
    const iv = Hex.parse(envelope.iv);
    const iterations = envelope.iterations;
    if (iterations < DEFAULT_PBKDF2_ITERATIONS || iterations > 1_000_000) {
      return { ok: false, error: 'That encrypted backup uses an unsupported security setting.' };
    }
    const keys = envelope.envelopeVersion === 1
      ? { encryptionKey: deriveKey(passphrase, salt, iterations), authenticationKey: deriveKey(passphrase, salt, iterations) }
      : deriveKeys(passphrase, salt, iterations);

    // Authentication is mandatory; v1 authenticates ciphertext only for compatibility.
    const protectedValue = envelope.envelopeVersion === 1
      ? envelope.ciphertext
      : `${authenticatedHeader(envelope)}|${envelope.ciphertext}`;
    const expectedMac = HmacSHA256(protectedValue, keys.authenticationKey).toString(Hex);
    if (envelope.mac !== expectedMac) {
      return { ok: false, error: 'Wrong passphrase or damaged backup — could not decrypt the backup.' };
    }

    const ciphertext = Hex.parse(envelope.ciphertext);
    const cipherParams = CipherParams.create({ ciphertext });

    const decrypted = AES.decrypt(cipherParams, keys.encryptionKey, {
      iv,
      mode: CBC,
      padding: Pkcs7,
    });

    const json = decrypted.toString(Utf8);
    if (!json) {
      return { ok: false, error: 'Wrong passphrase — could not decrypt the backup.' };
    }

    // Validate it is actually parseable JSON.
    try {
      JSON.parse(json);
    } catch {
      return { ok: false, error: 'Wrong passphrase — could not decrypt the backup.' };
    }

    return { ok: true, json };
  } catch {
    return { ok: false, error: 'Wrong passphrase — could not decrypt the backup.' };
  }
}
