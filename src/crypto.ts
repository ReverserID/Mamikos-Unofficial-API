import { createCipheriv, createDecipheriv } from "node:crypto";
import type { BodyCipher } from "./types.js";

export interface AesCipherOptions {
  key: string;
  keyEncoding?: "utf8" | "hex" | "base64";
  iv?: string;
  ivEncoding?: "utf8" | "hex" | "base64";
  mode?: "aes-128-cbc" | "aes-192-cbc" | "aes-256-cbc" | "aes-128-ecb" | "aes-256-ecb";
  autoPadding?: boolean;
}

function decodeBytes(s: string, enc: "utf8" | "hex" | "base64"): Buffer {
  return Buffer.from(s, enc);
}

export function createAesCipher(opts: AesCipherOptions): BodyCipher {
  const mode = opts.mode ?? "aes-256-cbc";
  const key = decodeBytes(opts.key, opts.keyEncoding ?? "utf8");
  const iv = opts.iv ? decodeBytes(opts.iv, opts.ivEncoding ?? "utf8") : Buffer.alloc(0);
  const usesIv = !mode.endsWith("-ecb");
  const autoPadding = opts.autoPadding ?? false;

  if (key.length === 0) throw new Error("createAesCipher: empty key");
  if (usesIv && iv.length !== 16) {
    throw new Error(`createAesCipher: IV must be 16 bytes for ${mode} (got ${iv.length})`);
  }

  return {
    enabled: true,
    encrypt(plaintext: string): string {
      const cipher = createCipheriv(mode, key, usesIv ? iv : null);
      cipher.setAutoPadding(autoPadding);
      let pt = Buffer.from(plaintext, "utf8");
      if (!autoPadding) {
        const blockSize = 16;
        const remainder = pt.length % blockSize;
        if (remainder !== 0) {
          pt = Buffer.concat([pt, Buffer.alloc(blockSize - remainder, 0)]);
        }
      }
      const buf = Buffer.concat([cipher.update(pt), cipher.final()]);
      return buf.toString("base64");
    },
    decrypt(ciphertextB64: string): string {
      const decipher = createDecipheriv(mode, key, usesIv ? iv : null);
      decipher.setAutoPadding(autoPadding);
      const buf = Buffer.concat([
        decipher.update(Buffer.from(ciphertextB64, "base64")),
        decipher.final(),
      ]);
      let out = buf.toString("utf8");
      if (!autoPadding) {
        const lastBrace = Math.max(out.lastIndexOf("}"), out.lastIndexOf("]"));
        if (lastBrace >= 0) out = out.slice(0, lastBrace + 1);
      }
      return out;
    },
  };
}

export const passthroughCipher: BodyCipher = {
  enabled: false,
  encrypt(plaintext: string): string {
    return plaintext;
  },
  decrypt(ciphertext: string): string {
    return ciphertext;
  },
};

export function wrap(envCipher: BodyCipher, payload: object): string {
  const json = JSON.stringify(payload);
  if (!envCipher.enabled) return json;
  return JSON.stringify({ data: envCipher.encrypt(json) });
}

export function unwrap<T = unknown>(envCipher: BodyCipher, raw: string): T {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return undefined as T;
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return raw as unknown as T;
  }
  if (
    parsed &&
    typeof parsed === "object" &&
    "data" in (parsed as Record<string, unknown>) &&
    typeof (parsed as Record<string, unknown>).data === "string"
  ) {
    if (!envCipher.enabled) return parsed as T;
    const inner = envCipher.decrypt((parsed as { data: string }).data);
    try {
      return JSON.parse(inner) as T;
    } catch {
      return inner as unknown as T;
    }
  }
  return parsed as T;
}
