import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import type { Provider } from "./connect-channel";
import {
  deleteCookie,
  readSealedCookie,
  writeSealedCookie,
} from "./sealed-cookie";

type OauthAttempt = Readonly<{ state: string; challenge: string }>;

const attemptSchema = z.object({ state: z.string(), verifier: z.string() });

const lifetime = 10 * 60;

const cookieName = (provider: Provider): string => `skills_${provider}_oauth`;

export const beginOauthAttempt = async (
  provider: Provider,
): Promise<OauthAttempt> => {
  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(64).toString("base64url");

  await writeSealedCookie(cookieName(provider), { state, verifier }, lifetime);

  return {
    state,
    challenge: createHash("sha256").update(verifier).digest("base64url"),
  };
};

export const completeOauthAttempt = async (
  provider: Provider,
  state: string | null,
): Promise<string | undefined> => {
  const attempt = await readSealedCookie(cookieName(provider), attemptSchema);

  await deleteCookie(cookieName(provider));

  return attempt && attempt.state === state ? attempt.verifier : undefined;
};
