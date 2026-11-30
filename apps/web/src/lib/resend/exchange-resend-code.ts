import type { ResendClient } from "./get-resend-client";
import { readResendToken, requestResendToken } from "./request-resend-token";
import type { ResendConnection } from "./resend-connection";

type Exchange = Readonly<{
  client: ResendClient;
  code: string;
  redirectUri: string;
  verifier: string;
}>;

export const exchangeResendCode = async ({
  client,
  code,
  redirectUri,
  verifier,
}: Exchange): Promise<ResendConnection> => {
  const response = await requestResendToken(client, {
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
    code_verifier: verifier,
  });

  if (!response.ok) {
    const detail = (await response.text()).slice(0, 200);

    throw new Error(`resend answered ${response.status}: ${detail}`);
  }

  return readResendToken(response);
};
