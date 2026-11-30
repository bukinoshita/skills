import { getResendUrls, type ResendUrls } from "./get-resend-urls";

export type ResendClient = ResendUrls &
  Readonly<{ id: string; secret: string }>;

export const getResendClient = (): ResendClient | undefined => {
  const { RESEND_OAUTH_CLIENT_ID: id, RESEND_OAUTH_CLIENT_SECRET: secret } =
    process.env;

  return id && secret ? { id, secret, ...getResendUrls() } : undefined;
};
