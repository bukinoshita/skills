export type ResendClient = Readonly<{
  id: string;
  secret: string;
  url: string;
  apiUrl: string;
}>;

export const getResendClient = (): ResendClient | undefined => {
  const {
    RESEND_OAUTH_CLIENT_ID: id,
    RESEND_OAUTH_CLIENT_SECRET: secret,
    RESEND_URL: url = "https://resend.com",
    RESEND_API_URL: apiUrl = "https://api.resend.com",
  } = process.env;

  return id && secret ? { id, secret, url, apiUrl } : undefined;
};
