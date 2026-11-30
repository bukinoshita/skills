import type { ResendClient } from "./get-resend-client";
import { readResendToken, requestResendToken } from "./request-resend-token";
import type { ResendConnection } from "./resend-connection";

export const refreshResendToken = async (
  client: ResendClient,
  refreshToken: string,
): Promise<ResendConnection | undefined> => {
  const response = await requestResendToken(client, {
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });

  if (response.ok) {
    return readResendToken(response);
  }

  const detail = (await response.text()).slice(0, 200);

  if (response.status === 400) {
    console.warn("[refresh-resend-token] resend refused the refresh token", {
      detail,
    });

    return undefined;
  }

  throw new Error(`resend answered ${response.status}: ${detail}`);
};
