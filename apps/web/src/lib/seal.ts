import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const algorithm = "aes-256-gcm";
const ivLength = 12;
const tagLength = 16;

const getKey = (): Buffer => {
  const key = Buffer.from(process.env.SESSION_SECRET ?? "", "base64");

  if (key.length !== 32) {
    throw new Error("SESSION_SECRET must be 32 bytes encoded as base64");
  }

  return key;
};

export const seal = (purpose: string, value: unknown): string => {
  const iv = randomBytes(ivLength);
  const cipher = createCipheriv(algorithm, getKey(), iv);

  cipher.setAAD(Buffer.from(purpose));

  const sealed = Buffer.concat([
    cipher.update(JSON.stringify(value), "utf8"),
    cipher.final(),
  ]);

  return Buffer.concat([iv, cipher.getAuthTag(), sealed]).toString("base64url");
};

export const unseal = (purpose: string, text: string): unknown => {
  const bytes = Buffer.from(text, "base64url");

  try {
    const decipher = createDecipheriv(
      algorithm,
      getKey(),
      bytes.subarray(0, ivLength),
    );

    decipher.setAAD(Buffer.from(purpose));
    decipher.setAuthTag(bytes.subarray(ivLength, ivLength + tagLength));

    const opened = Buffer.concat([
      decipher.update(bytes.subarray(ivLength + tagLength)),
      decipher.final(),
    ]);

    return JSON.parse(opened.toString("utf8"));
  } catch {
    return undefined;
  }
};
