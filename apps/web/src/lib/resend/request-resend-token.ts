import { z } from "zod";
import type { ResendClient } from "./get-resend-client";
import type { ResendConnection } from "./resend-connection";

type Grant = Readonly<Record<string, string>>;

const tokenSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  expires_in: z.number().positive(),
});

export const requestResendToken = (
  client: ResendClient,
  grant: Grant,
): Promise<Response> => {
  const credentials = Buffer.from(`${client.id}:${client.secret}`);

  return fetch(new URL("/oauth/token", client.apiUrl), {
    method: "POST",
    headers: { Authorization: `Basic ${credentials.toString("base64")}` },
    body: new URLSearchParams(grant),
    signal: AbortSignal.timeout(10_000),
  });
};

export const readResendToken = async (
  response: Response,
): Promise<ResendConnection> => {
  const token = tokenSchema.parse(await response.json());

  return {
    accessToken: token.access_token,
    refreshToken: token.refresh_token,
    expiresAt: Date.now() + token.expires_in * 1000,
  };
};
