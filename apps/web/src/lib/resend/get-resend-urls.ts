export type ResendUrls = Readonly<{ url: string; apiUrl: string }>;

export const getResendUrls = (): ResendUrls => {
  const {
    RESEND_URL: url = "https://resend.com",
    RESEND_API_URL: apiUrl = "https://api.resend.com",
  } = process.env;

  return { url, apiUrl };
};
