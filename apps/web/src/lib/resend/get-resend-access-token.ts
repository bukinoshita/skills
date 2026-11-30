import type { ResendClient } from "./get-resend-client";
import { refreshResendToken } from "./refresh-resend-token";
import {
  forgetResendConnection,
  readResendConnection,
  saveResendConnection,
} from "./resend-connection";

const margin = 60 * 1000;

export const getResendAccessToken = async (
  client: ResendClient,
): Promise<string | undefined> => {
  const connection = await readResendConnection();

  if (!connection) {
    return undefined;
  }

  if (connection.expiresAt - Date.now() > margin) {
    return connection.accessToken;
  }

  const refreshed = await refreshResendToken(client, connection.refreshToken);

  if (!refreshed) {
    await forgetResendConnection();

    return undefined;
  }

  await saveResendConnection(refreshed);

  return refreshed.accessToken;
};
