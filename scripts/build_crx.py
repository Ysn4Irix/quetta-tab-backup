#!/usr/bin/env python3
"""Build and verify a signed CRX3 package from the extension ZIP without external deps."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import struct
import subprocess
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "extension"
CRX_MAGIC = b"Cr24"
CRX_VERSION = 3
CRX_SIGNATURE_CONTEXT = b"CRX3 SignedData\x00"


def encode_varint(value: int) -> bytes:
    out = bytearray()
    while True:
        byte = value & 0x7F
        value >>= 7
        if value:
            out.append(byte | 0x80)
        else:
            out.append(byte)
            return bytes(out)


def encode_bytes_field(field_number: int, payload: bytes) -> bytes:
    return encode_varint((field_number << 3) | 2) + encode_varint(len(payload)) + payload


def find_openssl() -> str:
    found = shutil.which("openssl")
    if found:
        return found
    for candidate in (
        Path(r"C:\Program Files\Git\usr\bin\openssl.exe"),
        Path(r"C:\Program Files\OpenSSL-Win64\bin\openssl.exe"),
    ):
        if candidate.is_file():
            return str(candidate)
    raise FileNotFoundError("openssl binary not found on PATH or standard Windows locations.")


def resolve_key_material(args: argparse.Namespace) -> tuple[Path, bool]:
    """Return (pem_path, is_temp_file). Caller must unlink temp files."""
    if args.key:
        key_path = args.key.resolve()
        if not key_path.is_file():
            raise FileNotFoundError(f"Private key file not found: {key_path}")
        return key_path, False

    env_path = os.environ.get("CRX_PRIVATE_KEY_PATH", "").strip()
    if env_path:
        key_path = Path(env_path).resolve()
        if not key_path.is_file():
            raise FileNotFoundError(f"CRX_PRIVATE_KEY_PATH not found: {key_path}")
        return key_path, False

    env_pem = os.environ.get("CRX_PRIVATE_KEY_PEM", "").strip()
    if env_pem:
        fd, tmp_name = tempfile.mkstemp(prefix="crx-key-", suffix=".pem")
        try:
            os.chmod(tmp_name, 0o600)
        except OSError:
            pass
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as handle:
            handle.write(env_pem + "\n")
        return Path(tmp_name), True

    raise RuntimeError(
        "No signing key provided. Pass --key <path>, set CRX_PRIVATE_KEY_PATH, or set CRX_PRIVATE_KEY_PEM."
    )


def run_openssl(openssl: str, cmd_args: list[str], stdin_bytes: bytes | None = None) -> bytes:
    proc = subprocess.run(
        [openssl, *cmd_args],
        input=stdin_bytes,
        capture_output=True,
        check=False,
    )
    if proc.returncode != 0:
        err = proc.stderr.decode("utf-8", errors="replace").strip()
        raise RuntimeError(f"openssl {' '.join(cmd_args[:2])} failed: {err}")
    return proc.stdout


def detect_key_proof_field(openssl: str, key_path: Path) -> int:
    info = run_openssl(openssl, ["pkey", "-in", str(key_path), "-text", "-noout"]).decode(
        "utf-8", errors="replace"
    )
    if "EC Private-Key" in info or "ASN1 OID:" in info:
        return 3  # sha256_with_ecdsa
    return 2      # sha256_with_rsa


def format_extension_id(crx_id: bytes) -> str:
    return "".join(chr(ord("a") + (b >> 4)) + chr(ord("a") + (b & 0xF)) for b in crx_id)


def verify_crx(crx_path: Path, openssl: str, pub_pem_path: Path) -> str:
    raw = crx_path.read_bytes()
    if len(raw) < 12 or raw[:4] != CRX_MAGIC:
        raise RuntimeError("Invalid CRX magic header")
    version, header_len = struct.unpack("<II", raw[4:12])
    if version != CRX_VERSION:
        raise RuntimeError(f"Expected CRX3 (version 3), got {version}")
    header_bytes = raw[12 : 12 + header_len]
    zip_offset = 12 + header_len
    if len(header_bytes) != header_len:
        raise RuntimeError("Truncated CRX header")

    # Decode top-level CrxFileHeader fields we wrote to extract signature & signed_header_data.
    pos = 0
    proof_bytes = None
    signed_header_data = None
    while pos < len(header_bytes):
        tag, pos = decode_varint(header_bytes, pos)
        field_num = tag >> 3
        wire_type = tag & 0x7
        if wire_type != 2:
            raise RuntimeError(f"Unexpected protobuf wire type {wire_type}")
        length, pos = decode_varint(header_bytes, pos)
        val = header_bytes[pos : pos + length]
        pos += length
        if field_num in (2, 3):
            proof_bytes = val
        elif field_num == 10000:
            signed_header_data = val

    if not proof_bytes or not signed_header_data:
        raise RuntimeError("Missing proof or signed_header_data in CRX header")

    ppos = 0
    signature = None
    pub_der = None
    while ppos < len(proof_bytes):
        tag, ppos = decode_varint(proof_bytes, ppos)
        field_num = tag >> 3
        length, ppos = decode_varint(proof_bytes, ppos)
        val = proof_bytes[ppos : ppos + length]
        ppos += length
        if field_num == 1:
            pub_der = val
        elif field_num == 2:
            signature = val

    if not pub_der or not signature:
        raise RuntimeError("Missing public_key or signature in AsymmetricKeyProof")

    signed_input = (
        CRX_SIGNATURE_CONTEXT
        + struct.pack("<I", len(signed_header_data))
        + signed_header_data
        + raw[zip_offset:]
    )
    with tempfile.TemporaryDirectory(prefix="crx-verify-") as tmpdir:
        tmp = Path(tmpdir)
        sig_file = tmp / "sig.bin"
        in_file = tmp / "signed.bin"
        zip_file = tmp / "payload.zip"
        sig_file.write_bytes(signature)
        in_file.write_bytes(signed_input)
        zip_file.write_bytes(raw[zip_offset:])
        run_openssl(
            openssl,
            ["dgst", "-sha256", "-verify", str(pub_pem_path), "-signature", str(sig_file), str(in_file)],
        )
        with zipfile.ZipFile(zip_file) as zf:
            if zf.testzip() is not None or "manifest.json" not in zf.namelist():
                raise RuntimeError("Embedded ZIP payload invalid or missing manifest.json")

    crx_id = hashlib.sha256(pub_der).digest()[:16]
    return format_extension_id(crx_id)


def decode_varint(buf: bytes, pos: int) -> tuple[int, int]:
    result = 0
    shift = 0
    while True:
        byte = buf[pos]
        pos += 1
        result |= (byte & 0x7F) << shift
        if not (byte & 0x80):
            return result, pos
        shift += 7


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--zip", type=Path, help="Input extension ZIP path (defaults to dist/ build)")
    parser.add_argument("--key", type=Path, help="Path to RSA/ECDSA PEM private key")
    parser.add_argument("--output", type=Path, help="Override output CRX3 path")
    args = parser.parse_args()

    manifest = json.loads((SOURCE / "manifest.json").read_text(encoding="utf-8"))
    version = manifest["version"]
    zip_path = (args.zip or ROOT / "dist" / f"Quetta_Local_Tab_Backup_v{version}.zip").resolve()
    if not zip_path.is_file():
        raise FileNotFoundError(f"Input ZIP not found: {zip_path}. Run scripts/build.py first.")

    destination = (args.output or ROOT / "dist" / f"Quetta_Local_Tab_Backup_v{version}.crx").resolve()
    if destination.is_relative_to(SOURCE):
        parser.error("Output must not be inside extension/")
    destination.parent.mkdir(parents=True, exist_ok=True)

    openssl = find_openssl()
    key_path, is_temp_key = resolve_key_material(args)
    try:
        zip_bytes = zip_path.read_bytes()
        with zipfile.ZipFile(zip_path) as zf:
            if zf.testzip() is not None or "manifest.json" not in zf.namelist():
                raise RuntimeError("Invalid input extension ZIP")

        pub_der = run_openssl(openssl, ["pkey", "-in", str(key_path), "-pubout", "-outform", "DER"])
        proof_field = detect_key_proof_field(openssl, key_path)
        crx_id = hashlib.sha256(pub_der).digest()[:16]
        signed_header_data = encode_bytes_field(1, crx_id)

        signed_input = (
            CRX_SIGNATURE_CONTEXT
            + struct.pack("<I", len(signed_header_data))
            + signed_header_data
            + zip_bytes
        )
        signature = run_openssl(
            openssl,
            ["dgst", "-sha256", "-sign", str(key_path)],
            stdin_bytes=signed_input,
        )

        key_proof = encode_bytes_field(1, pub_der) + encode_bytes_field(2, signature)
        crx_header = encode_bytes_field(proof_field, key_proof) + encode_bytes_field(10000, signed_header_data)

        destination.write_bytes(
            CRX_MAGIC
            + struct.pack("<II", CRX_VERSION, len(crx_header))
            + crx_header
            + zip_bytes
        )

        with tempfile.TemporaryDirectory(prefix="crx-pub-") as tmpdir:
            pub_pem = Path(tmpdir) / "pub.pem"
            pub_pem.write_bytes(run_openssl(openssl, ["pkey", "-in", str(key_path), "-pubout"]))
            ext_id = verify_crx(destination, openssl, pub_pem)

        print(f"Built {destination}")
        print(f"Extension ID: {ext_id}")
        print(f"SHA-256: {hashlib.sha256(destination.read_bytes()).hexdigest()}")
    finally:
        if is_temp_key:
            try:
                key_path.unlink(missing_ok=True)
            except OSError:
                pass


if __name__ == "__main__":
    main()
