import { z } from "zod";
import type { GithubApp } from "./get-github-app";

type Exchange = Readonly<{
  app: GithubApp;
  code: string;
  redirectUri: string;
  verifier: string;
}>;

type GithubToken = Readonly<{ accessToken: string; lifetime: number }>;

const tokenSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z
    .number()
    .positive()
    .default(8 * 60 * 60),
});

export const exchangeGithubCode = async ({
  app,
  code,
  redirectUri,
  verifier,
}: Exchange): Promise<GithubToken> => {
  const response = await fetch(new URL("/login/oauth/access_token", app.url), {
    method: "POST",
    headers: { Accept: "application/json", "User-Agent": "skills" },
    body: new URLSearchParams({
      client_id: app.clientId,
      client_secret: app.clientSecret,
      code,
      redirect_uri: redirectUri,
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  const answer = await response.text();
  const token = tokenSchema.safeParse(response.ok ? JSON.parse(answer) : {});

  if (!token.success) {
    throw new Error(
      `github answered ${response.status}: ${answer.slice(0, 200)}`,
    );
  }

  return {
    accessToken: token.data.access_token,
    lifetime: token.data.expires_in,
  };
};
