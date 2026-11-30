import { z } from "zod";
import type { ResendClient } from "./get-resend-client";
import type { ResendConnection } from "./resend-connection";

type Exchange = Readonly<{
  client: ResendClient;
  code: string;
  redirectUri: string;
  verifier: string;
}>;

const tokenSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  expires_in: z.number().positive(),
});

export const exchangeResendCode = async ({
  client,
  code,
  redirectUri,
  verifier,
}: Exchange): Promise<ResendConnection> => {
  const credentials = Buffer.from(`${client.id}:${client.secret}`);

  const response = await fetch(new URL("/oauth/token", client.apiUrl), {
    method: "POST",
    headers: { Authorization: `Basic ${credentials.toString("base64")}` },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const detail = (await response.text()).slice(0, 200);

    throw new Error(`resend answered ${response.status}: ${detail}`);
  }

  const token = tokenSchema.parse(await response.json());

  return {
    accessToken: token.access_token,
    refreshToken: token.refresh_token,
    expiresAt: Date.now() + token.expires_in * 1000,
  };
};
