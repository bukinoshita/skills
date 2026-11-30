import type { ResendClient } from "./get-resend-client";

type Authorization = Readonly<{
  client: ResendClient;
  redirectUri: string;
  state: string;
  challenge: string;
}>;

export const buildResendAuthorizeUrl = ({
  client,
  redirectUri,
  state,
  challenge,
}: Authorization): string => {
  const url = new URL("/oauth/authorize", client.apiUrl);

  url.search = new URLSearchParams({
    client_id: client.id,
    response_type: "code",
    redirect_uri: redirectUri,
    scope: "full_access",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  }).toString();

  return url.href;
};
