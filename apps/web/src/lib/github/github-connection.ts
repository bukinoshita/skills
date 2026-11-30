import { z } from "zod";
import {
  deleteCookie,
  readSealedCookie,
  writeSealedCookie,
} from "@/lib/sealed-cookie";

const cookieName = "skills_github";

const connectionSchema = z.object({
  accessToken: z.string(),
  login: z.string(),
});

export type GithubConnection = z.infer<typeof connectionSchema>;

export const readGithubConnection = (): Promise<GithubConnection | undefined> =>
  readSealedCookie(cookieName, connectionSchema);

export const saveGithubConnection = (
  connection: GithubConnection,
  lifetime: number,
): Promise<void> => writeSealedCookie(cookieName, connection, lifetime);

export const forgetGithubConnection = (): Promise<void> =>
  deleteCookie(cookieName);
