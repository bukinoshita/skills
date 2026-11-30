import { z } from "zod";
import {
  deleteCookie,
  readSealedCookie,
  writeSealedCookie,
} from "@/lib/sealed-cookie";

const cookieName = "skills_resend";

const lifetime = 60 * 24 * 60 * 60;

const connectionSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  expiresAt: z.number(),
});

export type ResendConnection = z.infer<typeof connectionSchema>;

export const readResendConnection = (): Promise<ResendConnection | undefined> =>
  readSealedCookie(cookieName, connectionSchema);

export const saveResendConnection = (
  connection: ResendConnection,
): Promise<void> => writeSealedCookie(cookieName, connection, lifetime);

export const forgetResendConnection = (): Promise<void> =>
  deleteCookie(cookieName);
