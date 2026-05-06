import { createHmac } from "node:crypto";
import type { RequestSigner, SignInput } from "./types.js";

/**
 * Default signer matching the observed `Authorization: GIT <sig>:<userId>.<token>` scheme.
 *
 * The exact pre-image string used by the Android app is hidden inside libdabang*.so.
 * Captures show <sig> = 64 hex chars (SHA-256 HMAC) and changes per request, so the
 * pre-image clearly mixes the timestamp, method, path-with-query, and body. The
 * implementation below uses the most common pattern for Indonesian apps in this family:
 *
 *   preimage = `${timestamp}|${METHOD}|${pathWithQuery}|${body}`
 *
 * If your APK uses a different layout (e.g. no separator, extra static prefix, lowercase
 * hex of body hash, etc.) edit `buildPreimage` below — that's the only thing you'll need
 * to change.
 */
export function createHmacSigner(secret: string): RequestSigner {
  if (secret.length === 0) return disabledSigner;
  return {
    enabled: true,
    sign(input: SignInput): string {
      const preimage = buildPreimage(input);
      return createHmac("sha256", input.secret || secret).update(preimage).digest("hex");
    },
  };
}

export function buildPreimage(input: SignInput): string {
  return [input.timestamp, input.method.toUpperCase(), input.pathWithQuery, input.body ?? ""].join("|");
}

export const disabledSigner: RequestSigner = {
  enabled: false,
  sign(): string {
    throw new Error(
      "RequestSigner is disabled. Set MAMIKOS_HMAC_SECRET in .env to call authenticated endpoints.",
    );
  },
};
