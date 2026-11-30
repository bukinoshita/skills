import { completeOauthAttempt } from "@/lib/oauth-attempt";
import { renderClosePage } from "@/lib/render-close-page";
import { exchangeResendCode } from "@/lib/resend/exchange-resend-code";
import { getResendClient } from "@/lib/resend/get-resend-client";
import { saveResendConnection } from "@/lib/resend/resend-connection";

export const GET = async (request: Request): Promise<Response> => {
  const url = new URL(request.url);
  const client = getResendClient();
  const code = url.searchParams.get("code");
  const issuer = url.searchParams.get("iss");
  const verifier = await completeOauthAttempt(
    "resend",
    url.searchParams.get("state"),
  );

  if (!client || !verifier || !code || (issuer && issuer !== client.apiUrl)) {
    console.warn("[auth/resend/callback] refused callback", {
      error: url.searchParams.get("error"),
      description: url.searchParams.get("error_description"),
      issuer,
      hasCode: Boolean(code),
      hasAttempt: Boolean(verifier),
    });

    return renderClosePage({ provider: "resend", connected: false }, 400);
  }

  try {
    const connection = await exchangeResendCode({
      client,
      code,
      redirectUri: new URL(url.pathname, url).href,
      verifier,
    });

    await saveResendConnection(connection);

    console.info("[auth/resend/callback] resend connected");

    return renderClosePage({ provider: "resend", connected: true });
  } catch (error) {
    console.error("[auth/resend/callback] failed to exchange the code", {
      error: error instanceof Error ? error.message : error,
    });

    return renderClosePage({ provider: "resend", connected: false }, 502);
  }
};
