import { randomBytes } from "node:crypto";
import { z } from "zod";
import {
  deleteCookie,
  readSealedCookie,
  writeSealedCookie,
} from "@/lib/sealed-cookie";

const cookieName = "skills_github_setup";

const lifetime = 60 * 60;

const attemptSchema = z.object({ state: z.string() });

export const beginGithubSetup = async (): Promise<string> => {
  const state = randomBytes(24).toString("base64url");

  await writeSealedCookie(cookieName, { state }, lifetime);

  return state;
};

export const completeGithubSetup = async (
  state: string | null,
): Promise<boolean> => {
  const attempt = await readSealedCookie(cookieName, attemptSchema);

  await deleteCookie(cookieName);

  return attempt?.state === state;
};
