import crypto from "crypto";

function getQrKey(): Buffer {
  const raw = process.env.QR_ENCRYPTION_KEY;
  if (raw && /^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }
  // Deterministic fallback derived from SESSION_SECRET so local dev always works cleanly
  const fallbackSeed = process.env.SESSION_SECRET ?? "hackops-local-fallback-key";
  return crypto.createHash("sha256").update(fallbackSeed).digest();
}

export function hashQrToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function encryptQrToken(token: string): string {
  const key = getQrKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("hex")}.${authTag.toString("hex")}.${encrypted.toString("hex")}`;
}

export function decryptQrToken(payload: string): string {
  const [ivHex, authTagHex, dataHex] = payload.split(".");
  if (!ivHex || !authTagHex || !dataHex) {
    throw new Error("Malformed encrypted QR payload");
  }
  const key = getQrKey();
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(authTagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function generateRegistrationPass() {
  const rawToken = `hkop_${crypto.randomBytes(24).toString("base64url")}`;
  const qrTokenHash = hashQrToken(rawToken);
  const qrTokenEncrypted = encryptQrToken(rawToken);
  const passCode = `HO-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  return { rawToken, qrTokenHash, qrTokenEncrypted, passCode };
}
