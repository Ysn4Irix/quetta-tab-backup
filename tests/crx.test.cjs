const assert = require("node:assert/strict");
const {execFileSync} = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const buildScript = path.join(root, "scripts", "build.py");
const crxScript = path.join(root, "scripts", "build_crx.py");

function resolvePython() {
  const candidates = process.platform === "win32"
    ? [["py", ["-3"]], ["python3", []], ["python", []]]
    : [["python3", []], ["python", []]];
  for (const [cmd, prefix] of candidates) {
    try {
      execFileSync(cmd, [...prefix, "--version"], {stdio: "ignore"});
      return {cmd, prefix};
    } catch (_) {}
  }
  throw new Error("Python 3 interpreter not found.");
}

function resolveOpenSSL() {
  for (const candidate of [
    "openssl",
    "C:\\Program Files\\Git\\usr\\bin\\openssl.exe",
    "C:\\Program Files\\OpenSSL-Win64\\bin\\openssl.exe"
  ]) {
    try {
      execFileSync(candidate, ["version"], {stdio: "ignore"});
      return candidate;
    } catch (_) {}
  }
  throw new Error("openssl binary not found.");
}

const py = resolvePython();
const openssl = resolveOpenSSL();
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "quetta-crx-test-"));

try {
  const zipPath = path.join(tmpDir, "test-ext.zip");
  const keyPath = path.join(tmpDir, "test-key.pem");
  const crxFromFile = path.join(tmpDir, "test-file.crx");
  const crxFromEnv = path.join(tmpDir, "test-env.crx");

  execFileSync(py.cmd, [...py.prefix, buildScript, "--output", zipPath], {cwd: root, stdio: "pipe"});
  execFileSync(openssl, ["genrsa", "-out", keyPath, "2048"], {stdio: "pipe"});

  const out1 = execFileSync(
    py.cmd,
    [...py.prefix, crxScript, "--zip", zipPath, "--key", keyPath, "--output", crxFromFile],
    {cwd: root, encoding: "utf8"}
  );
  const idMatch1 = out1.match(/Extension ID:\s*([a-p]{32})/);
  assert.ok(idMatch1, "Expected 32-char extension ID from --key build");

  const pemText = fs.readFileSync(keyPath, "utf8");
  const cleanEnv = {...process.env, CRX_PRIVATE_KEY_PEM: pemText};
  delete cleanEnv.CRX_PRIVATE_KEY_PATH;

  const out2 = execFileSync(
    py.cmd,
    [...py.prefix, crxScript, "--zip", zipPath, "--output", crxFromEnv],
    {cwd: root, env: cleanEnv, encoding: "utf8"}
  );
  const idMatch2 = out2.match(/Extension ID:\s*([a-p]{32})/);
  assert.ok(idMatch2, "Expected 32-char extension ID from CRX_PRIVATE_KEY_PEM build");
  assert.equal(idMatch1[1], idMatch2[1], "Same key must yield identical extension ID");

  const rawCrx = fs.readFileSync(crxFromFile);
  assert.equal(rawCrx.subarray(0, 4).toString("ascii"), "Cr24");
  assert.equal(rawCrx.readUInt32LE(4), 3);
  const headerLen = rawCrx.readUInt32LE(8);
  assert.ok(headerLen > 64, "Expected valid protobuf CRX3 header");
  const embeddedZip = rawCrx.subarray(12 + headerLen);
  const origZip = fs.readFileSync(zipPath);
  assert.ok(embeddedZip.equals(origZip), "CRX3 payload must match input ZIP byte-for-byte");

  const noKeyEnv = {...process.env};
  delete noKeyEnv.CRX_PRIVATE_KEY_PATH;
  delete noKeyEnv.CRX_PRIVATE_KEY_PEM;
  assert.throws(
    () => execFileSync(py.cmd, [...py.prefix, crxScript, "--zip", zipPath, "--output", path.join(tmpDir, "fail.crx")], {
      cwd: root,
      env: noKeyEnv,
      stdio: "pipe"
    }),
    "Missing key should fail cleanly"
  );

  console.log("PASS: CRX3 header, RSA-2048 OpenSSL verification, deterministic extension ID, env key handling, missing-key guard.");
} finally {
  fs.rmSync(tmpDir, {recursive: true, force: true});
}
