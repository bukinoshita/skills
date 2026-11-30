import type { GithubApp } from "./get-github-app";

type Authorization = Readonly<{
  app: GithubApp;
  redirectUri: string;
  state: string;
  challenge: string;
}>;

export const buildGithubAuthorizeUrl = ({
  app,
  redirectUri,
  state,
  challenge,
}: Authorization): string => {
  const url = new URL("/login/oauth/authorize", app.url);

  url.search = new URLSearchParams({
    client_id: app.clientId,
    redirect_uri: redirectUri,
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  }).toString();

  return url.href;
};
