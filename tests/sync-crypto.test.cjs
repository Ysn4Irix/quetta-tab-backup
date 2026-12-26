const assert = require("node:assert/strict");
const cryptoMod = require("../companion/shared/crypto.js");

(async () => {
  const sample = {
    schemaVersion: 1,
    snapshotId: "snap-1",
    deviceLabel: "Quetta Android",
    createdAt: "2026-12-26T20:55:00.000Z",
    trigger: "manual",
    returnedTabs: 2,
    missingUrlCount: 0,
    tabs: [
      { url: "https://example.com/path?a=1&b=2", title: "Example — Unicode Café 日本語", active: true, pinned: false, windowId: 1 },
      { url: "https://example.org/", title: "Org", active: false, pinned: true, windowId: 1 }
    ]
  };

  // Large UTF-8 round-trip ensures chunked Base64 never overflows call stack.
  const large = {
    ...sample,
    tabs: Array.from({ length: 600 }, (_, i) => ({
      url: `https://example.com/item/${i}?q=${"x".repeat(40)}`,
      title: `Item ${i} Café`,
      active: i === 0,
      pinned: false,
      windowId: 1
    }))
  };

  const env = await cryptoMod.encryptSnapshot(sample, "correct-horse-battery", { iterations: 100000 });
  assert.equal(env.format, cryptoMod.ENVELOPE_FORMAT);
  assert.equal(env.kdf, "PBKDF2-SHA256");
  assert.ok(!JSON.stringify(env).includes("example.com"), "Ciphertext must not leak plaintext URLs");

  const decrypted = await cryptoMod.decryptSnapshot(env, "correct-horse-battery");
  assert.deepEqual(decrypted, sample);

  const largeEnv = await cryptoMod.encryptSnapshot(large, "another-strong-passphrase", { iterations: 100000 });
  const largeOut = await cryptoMod.decryptSnapshot(largeEnv, "another-strong-passphrase");
  assert.equal(largeOut.tabs.length, 600);
  assert.equal(largeOut.tabs[599].title, "Item 599 Café");

  // Wrong passphrase fails cleanly.
  await assert.rejects(
    () => cryptoMod.decryptSnapshot(env, "wrong-passphrase-123"),
    /Wrong passphrase or corrupted snapshot/
  );

  // Tampered ciphertext fails AES-GCM authentication.
  const tamperedBytes = cryptoMod.base64ToBytes(env.ciphertext);
  tamperedBytes[0] ^= 0xff;
  await assert.rejects(
    () => cryptoMod.decryptSnapshot({ ...env, ciphertext: cryptoMod.bytesToBase64(tamperedBytes) }, "correct-horse-battery"),
    /Wrong passphrase or corrupted snapshot/
  );

  // Weak passphrase rejected.
  await assert.rejects(() => cryptoMod.encryptSnapshot(sample, "short"), /at least 8 characters/);

  // Iteration downgrade / DoS bound rejected.
  assert.throws(() => cryptoMod.validateEnvelope({ ...env, iterations: 10 }), /out of safe bounds/);
  assert.throws(() => cryptoMod.validateEnvelope({ ...env, iterations: 99999999 }), /out of safe bounds/);
  assert.throws(() => cryptoMod.validateEnvelope({ ...env, format: "other" }), /Unsupported encrypted snapshot format/);
  assert.throws(() => cryptoMod.validateEnvelope({ ...env, iv: cryptoMod.bytesToBase64(new Uint8Array(8)) }), /invalid/);

  console.log("PASS: E2EE round-trip, large UTF-8 payload, no plaintext leakage, wrong-key/tamper/bounds guards.");
})().catch(e => { console.error(e); process.exit(1); });
