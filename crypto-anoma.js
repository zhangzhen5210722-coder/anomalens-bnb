/**
 * AnomaLens Pure-Browser Cryptographic Primitives
 * - Exact Base58 codec matching bs58 used in @anomaorg/anoma-app-sdk v2.0.1 (src/keys/payAddress.ts)
 * - Exact IEEE CRC-32 (unsigned big-endian 4-byte checksum)
 * - Exact 135-byte AnomaPay PayAddress encoder, decoder & checksum validator
 * - Exact Keccak-256 (Ethereum / BSC ABI 4-byte selectors & Permit2/labelRef hashes)
 */

window.AnomaCrypto = (() => {
  // 1. Base58 (Bitcoin / bs58 alphabet)
  const B58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  const B58_MAP = new Uint8Array(256).fill(255);
  for (let i = 0; i < B58_ALPHABET.length; i++) B58_MAP[B58_ALPHABET.charCodeAt(i)] = i;

  function base58Encode(bytes) {
    if (!bytes.length) return "";
    let zeros = 0;
    while (zeros < bytes.length && bytes[zeros] === 0) zeros++;
    const digits = [0];
    for (let i = zeros; i < bytes.length; i++) {
      let carry = bytes[i];
      for (let j = 0; j < digits.length; j++) {
        carry += digits[j] << 8;
        digits[j] = carry % 58;
        carry = (carry / 58) | 0;
      }
      while (carry > 0) {
        digits.push(carry % 58);
        carry = (carry / 58) | 0;
      }
    }
    let out = "1".repeat(zeros);
    for (let i = digits.length - 1; i >= 0; i--) out += B58_ALPHABET[digits[i]];
    return out;
  }

  function base58Decode(str) {
    const clean = String(str || "").trim();
    if (!clean) throw new Error("Empty Base58 string");
    let zeros = 0;
    while (zeros < clean.length && clean[zeros] === "1") zeros++;
    const bytes = [0];
    for (let i = zeros; i < clean.length; i++) {
      const code = clean.charCodeAt(i);
      const val = code < 256 ? B58_MAP[code] : 255;
      if (val === 255) throw new Error(`Invalid Base58 character '${clean[i]}' at index ${i}`);
      let carry = val;
      for (let j = 0; j < bytes.length; j++) {
        carry += bytes[j] * 58;
        bytes[j] = carry & 0xff;
        carry >>= 8;
      }
      while (carry > 0) {
        bytes.push(carry & 0xff);
        carry >>= 8;
      }
    }
    const res = new Uint8Array(zeros + bytes.length);
    for (let i = 0; i < bytes.length; i++) res[zeros + i] = bytes[bytes.length - 1 - i];
    return res;
  }

  // 2. IEEE CRC-32 (matches crc-32 npm package CRC32.buf(bytes) >>> 0)
  const CRC_TABLE = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    CRC_TABLE[n] = c >>> 0;
  }

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function toHex(bytes) {
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }

  function hexToBytes(hex) {
    const clean = hex.replace(/^0x/i, "");
    const out = new Uint8Array(clean.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    return out;
  }

  // 3. Exact 135-byte AnomaPay v2.0.1 PayAddress codec
  // Layout: authorityPk(33) + discoveryPk(33) + encryptionPk(33) + nullifierKeyCommitment(32) + crc32BE(4) = 135 bytes
  function generateDemoPayAddress(seedTag = "") {
    const raw = new Uint8Array(135);
    crypto.getRandomValues(raw.subarray(0, 131));
    // Enforce compressed secp256k1 prefixes (0x02 or 0x03) on the 3 public keys
    raw[0] = (raw[0] & 1) ? 0x03 : 0x02;
    raw[33] = (raw[33] & 1) ? 0x03 : 0x02;
    raw[66] = (raw[66] & 1) ? 0x03 : 0x02;
    const sum = crc32(raw.subarray(0, 131));
    raw[131] = (sum >>> 24) & 0xff;
    raw[132] = (sum >>> 16) & 0xff;
    raw[133] = (sum >>> 8) & 0xff;
    raw[134] = sum & 0xff;
    return {
      address: base58Encode(raw),
      seedTag,
      ...decodePayAddress(base58Encode(raw)),
    };
  }

  function decodePayAddress(addr) {
    try {
      const bytes = base58Decode(addr);
      if (bytes.length !== 135) {
        return {
          valid: false,
          byteLength: bytes.length,
          error: `Expected 135 bytes per @anomaorg/anoma-app-sdk v2.0.1 spec, got ${bytes.length} bytes.`,
        };
      }
      const keyBytes = bytes.subarray(0, 131);
      const expectedCrc = crc32(keyBytes);
      const embeddedCrc =
        (((bytes[131] << 24) | (bytes[132] << 16) | (bytes[133] << 8) | bytes[134]) >>> 0);
      const checksumValid = expectedCrc === embeddedCrc;

      const authorityPk = bytes.subarray(0, 33);
      const discoveryPk = bytes.subarray(33, 66);
      const encryptionPk = bytes.subarray(66, 99);
      const nullifierCommitment = bytes.subarray(99, 131);

      const prefixValid =
        (authorityPk[0] === 0x02 || authorityPk[0] === 0x03) &&
        (discoveryPk[0] === 0x02 || discoveryPk[0] === 0x03) &&
        (encryptionPk[0] === 0x02 || encryptionPk[0] === 0x03);

      return {
        valid: checksumValid && prefixValid,
        checksumValid,
        prefixValid,
        byteLength: 135,
        authorityPublicKey: "0x" + toHex(authorityPk),
        discoveryPublicKey: "0x" + toHex(discoveryPk),
        encryptionPublicKey: "0x" + toHex(encryptionPk),
        nullifierKeyCommitment: "0x" + toHex(nullifierCommitment),
        embeddedCrcHex: "0x" + embeddedCrc.toString(16).padStart(8, "0"),
        computedCrcHex: "0x" + expectedCrc.toString(16).padStart(8, "0"),
        error: !checksumValid
          ? `CRC-32 mismatch! Embedded 0x${embeddedCrc.toString(16).padStart(8, "0")} != Computed 0x${expectedCrc.toString(16).padStart(8, "0")} (typo or corrupted address).`
          : !prefixValid
          ? "One or more 33-byte public keys lack compressed secp256k1 0x02/0x03 prefix."
          : null,
      };
    } catch (err) {
      return {
        valid: false,
        byteLength: 0,
        error: err.message || "Invalid Base58 encoding",
      };
    }
  }

  // 4. Exact Ethereum Keccak-256 (BigInt 64-bit sponge — zero external deps)
  const RC = [
    0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
    0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
    0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
    0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
    0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
    0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
  ];
  const ROTC = [1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 2, 14, 27, 41, 56, 8, 25, 43, 62, 18, 39, 61, 20, 44];
  const PILN = [10, 7, 11, 17, 18, 3, 5, 16, 8, 21, 24, 4, 15, 23, 19, 13, 12, 2, 20, 14, 22, 9, 6, 1];
  const MASK64 = 0xffffffffffffffffn;

  function rotl64(x, n) {
    const s = BigInt(n);
    return ((x << s) | (x >> (64n - s))) & MASK64;
  }

  function keccakF1600(st) {
    const bc = new Array(5);
    for (let r = 0; r < 24; r++) {
      for (let i = 0; i < 5; i++) bc[i] = st[i] ^ st[i + 5] ^ st[i + 10] ^ st[i + 15] ^ st[i + 20];
      for (let i = 0; i < 5; i++) {
        const t = bc[(i + 4) % 5] ^ rotl64(bc[(i + 1) % 5], 1);
        for (let j = 0; j < 25; j += 5) st[j + i] ^= t;
      }
      let t = st[1];
      for (let i = 0; i < 24; i++) {
        const j = PILN[i];
        bc[0] = st[j];
        st[j] = rotl64(t, ROTC[i]);
        t = bc[0];
      }
      for (let j = 0; j < 25; j += 5) {
        for (let i = 0; i < 5; i++) bc[i] = st[j + i];
        for (let i = 0; i < 5; i++) st[j + i] ^= (~bc[(i + 1) % 5] & MASK64) & bc[(i + 2) % 5];
      }
      st[0] ^= RC[r];
    }
  }

  function keccak256Bytes(inputBytes) {
    const rate = 136; // 1088 bits
    const st = new Array(25).fill(0n);
    const totalLen = inputBytes.length;
    const padLen = rate - (totalLen % rate);
    const padded = new Uint8Array(totalLen + padLen);
    padded.set(inputBytes);
    padded[totalLen] = 0x01; // Original Keccak domain separator (Ethereum)
    padded[padded.length - 1] |= 0x80;

    for (let offset = 0; offset < padded.length; offset += rate) {
      for (let i = 0; i < rate / 8; i++) {
        let lane = 0n;
        for (let b = 0; b < 8; b++) {
          lane |= BigInt(padded[offset + i * 8 + b]) << BigInt(b * 8);
        }
        st[i] ^= lane;
      }
      keccakF1600(st);
    }

    const out = new Uint8Array(32);
    for (let i = 0; i < 4; i++) {
      let lane = st[i];
      for (let b = 0; b < 8; b++) {
        out[i * 8 + b] = Number((lane >> BigInt(b * 8)) & 0xffn);
      }
    }
    return out;
  }

  function keccak256Text(text) {
    return "0x" + toHex(keccak256Bytes(new TextEncoder().encode(text)));
  }

  function keccak256Hex(hexStr) {
    return "0x" + toHex(keccak256Bytes(hexToBytes(hexStr)));
  }

  function selector(sig) {
    return keccak256Text(sig).slice(0, 10);
  }

  return {
    base58Encode,
    base58Decode,
    crc32,
    toHex,
    hexToBytes,
    generateDemoPayAddress,
    decodePayAddress,
    keccak256Text,
    keccak256Hex,
    selector,
  };
})();
