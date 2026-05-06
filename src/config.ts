import { config as dotenv } from "dotenv";
import { createAesCipher, passthroughCipher } from "./crypto.js";
import { createHmacSigner, disabledSigner } from "./signer.js";
import type { BodyCipher, ClientOptions, RequestSigner, SessionState } from "./types.js";

dotenv();

function env(name: string, fallback = ""): string {
  return process.env[name] ?? fallback;
}

function buildCipher(): BodyCipher {
  const key = env("MAMIKOS_AES_KEY", "dad1b6d8341d782e77c781b2c296e3ac");
  const iv = env("MAMIKOS_AES_IV", "4d70ebb03f4a1409");
  if (!key) return passthroughCipher;
  const mode = (env("MAMIKOS_AES_MODE", "aes-256-cbc") as Parameters<typeof createAesCipher>[0]["mode"]) ?? "aes-256-cbc";
  return createAesCipher({
    key,
    keyEncoding: (env("MAMIKOS_AES_KEY_ENC", "utf8") as "utf8" | "hex" | "base64"),
    iv,
    ivEncoding: (env("MAMIKOS_AES_IV_ENC", "utf8") as "utf8" | "hex" | "base64"),
    mode,
    autoPadding: env("MAMIKOS_AES_AUTOPAD", "false") === "true",
  });
}

function buildSigner(): RequestSigner {
  const secret = env("MAMIKOS_HMAC_SECRET", "596870d89f4daf33406f69fd1aa200030d7d859341b0c32b2977e0333d0200ec");
  if (!secret) return disabledSigner;
  return createHmacSigner(secret);
}

export function buildClientOptions(): ClientOptions {
  const session: SessionState = {
    userId: env("MAMIKOS_USER_ID") || null,
    token: env("MAMIKOS_SESSION_TOKEN") || null,
  };
  return {
    baseUrl: env("MAMIKOS_BASE_URL", "https://kay.mamikos.com"),
    userAgent: env(
      "MAMIKOS_USER_AGENT",
      "mamikos/com.git.dabang/26.18.0/1226180011 Dalvik/2.1.0 (Linux; U; Android 9; BVL-AN16 Build/PQ3A.190605.03171033)",
    ),
    appVersionCode: env("MAMIKOS_APP_VERSION_CODE", "1226180011"),
    appPlatform: env("MAMIKOS_APP_PLATFORM", "app"),
    cipher: buildCipher(),
    signer: buildSigner(),
    session,
  };
}
