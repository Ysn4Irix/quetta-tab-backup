(function (root) {
  "use strict";

  const ENVELOPE_FORMAT = "quetta-tab-sync-e2ee-v1";
  const KDF_NAME = "PBKDF2-SHA256";
  const DEFAULT_ITERATIONS = 310000;
  const MIN_ITERATIONS = 100000;
  const MAX_ITERATIONS = 2000000;
  const SALT_BYTES = 16;
  const IV_BYTES = 12;
  const MIN_PASSPHRASE_LENGTH = 8;

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  function bytesToBase64(bytes) {
    const chunkSize = 0x8000;
    const parts = [];
    for (let i = 0; i < bytes.length; i += chunkSize) {
      parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize)));
    }
    return btoa(parts.join(""));
  }

  function base64ToBytes(b64) {
    if (typeof b64 !== "string" || !b64.length) {
      throw new Error("Invalid Base64 field in encrypted snapshot.");
    }
    const clean = b64.replace(/\s+/g, "");
    const binary = atob(clean);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  }

  function utf8ToBase64(text) {
    return bytesToBase64(encoder.encode(String(text)));
  }

  function base64ToUtf8(b64) {
    return decoder.decode(base64ToBytes(b64));
  }

  function requireSubtle() {
    const subtle = root.crypto && root.crypto.subtle;
    if (!subtle) {
      throw new Error("Web Crypto API (crypto.subtle) is unavailable in this browser context.");
    }
    return subtle;
  }

  async function deriveKey(passphrase, salt, iterations, usages) {
    const subtle = requireSubtle();
    const keyMaterial = await subtle.importKey(
      "raw",
      encoder.encode(passphrase),
      "PBKDF2",
      false,
      ["deriveKey"]
    );
    return subtle.deriveKey(
      {
        name: "PBKDF2",
        salt,
        iterations,
        hash: "SHA-256"
      },
      keyMaterial,
      { name: "AES-GCM", length: 256 },
      false,
      usages
    );
  }

  function validateEnvelope(envelope) {
    if (!envelope || typeof envelope !== "object" || Array.isArray(envelope)) {
      throw new Error("Encrypted snapshot must be a JSON object.");
    }
    if (envelope.format !== ENVELOPE_FORMAT) {
      throw new Error("Unsupported encrypted snapshot format.");
    }
    if (envelope.kdf !== KDF_NAME) {
      throw new Error("Unsupported key derivation algorithm.");
    }
    const iterations = envelope.iterations;
    if (!Number.isInteger(iterations) || iterations < MIN_ITERATIONS || iterations > MAX_ITERATIONS) {
      throw new Error("Encrypted snapshot KDF iteration count is out of safe bounds.");
    }
    const salt = base64ToBytes(envelope.salt);
    const iv = base64ToBytes(envelope.iv);
    if (salt.length !== SALT_BYTES || iv.length !== IV_BYTES) {
      throw new Error("Encrypted snapshot salt or IV length is invalid.");
    }
    const ciphertext = base64ToBytes(envelope.ciphertext);
    if (!ciphertext.length) {
      throw new Error("Encrypted snapshot ciphertext is empty.");
    }
    return { salt, iv, ciphertext, iterations };
  }

  async function encryptSnapshot(snapshot, passphrase, options = {}) {
    if (typeof passphrase !== "string" || passphrase.length < MIN_PASSPHRASE_LENGTH) {
      throw new Error("Passphrase must be at least " + MIN_PASSPHRASE_LENGTH + " characters.");
    }
    if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) {
      throw new Error("Snapshot payload must be a JSON object.");
    }
    const iterations = options.iterations ?? DEFAULT_ITERATIONS;
    if (!Number.isInteger(iterations) || iterations < MIN_ITERATIONS || iterations > MAX_ITERATIONS) {
      throw new Error("Invalid PBKDF2 iteration count.");
    }
    const subtle = requireSubtle();
    const salt = root.crypto.getRandomValues(new Uint8Array(SALT_BYTES));
    const iv = root.crypto.getRandomValues(new Uint8Array(IV_BYTES));
    const key = await deriveKey(passphrase, salt, iterations, ["encrypt"]);
    const plaintext = encoder.encode(JSON.stringify(snapshot));
    const cipherBuf = await subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext);
    return {
      format: ENVELOPE_FORMAT,
      kdf: KDF_NAME,
      iterations,
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      ciphertext: bytesToBase64(new Uint8Array(cipherBuf)),
      updatedAt: new Date().toISOString()
    };
  }

  async function decryptSnapshot(envelope, passphrase) {
    if (typeof passphrase !== "string" || !passphrase.length) {
      throw new Error("Enter your decryption passphrase first.");
    }
    const { salt, iv, ciphertext, iterations } = validateEnvelope(envelope);
    const subtle = requireSubtle();
    const key = await deriveKey(passphrase, salt, iterations, ["decrypt"]);
    let plainBuf;
    try {
      plainBuf = await subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
    } catch (_) {
      throw new Error("Wrong passphrase or corrupted snapshot.");
    }
    try {
      return JSON.parse(decoder.decode(plainBuf));
    } catch (_) {
      throw new Error("Decrypted snapshot is not valid JSON.");
    }
  }

  const api = {
    ENVELOPE_FORMAT,
    KDF_NAME,
    DEFAULT_ITERATIONS,
    MIN_ITERATIONS,
    MAX_ITERATIONS,
    MIN_PASSPHRASE_LENGTH,
    bytesToBase64,
    base64ToBytes,
    utf8ToBase64,
    base64ToUtf8,
    validateEnvelope,
    encryptSnapshot,
    decryptSnapshot
  };

  root.QuettaSyncCrypto = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
