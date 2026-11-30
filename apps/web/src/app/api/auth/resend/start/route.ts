import { NextResponse } from "next/server";
import { beginOauthAttempt } from "@/lib/oauth-attempt";
import { renderClosePage } from "@/lib/render-close-page";
import { buildResendAuthorizeUrl } from "@/lib/resend/build-resend-authorize-url";
import { getResendClient } from "@/lib/resend/get-resend-client";

export const GET = async (request: Request): Promise<Response> => {
  const client = getResendClient();

  if (!client) {
    console.error("[auth/resend/start] the resend oauth client is not set");

    return renderClosePage({ provider: "resend", connected: false }, 500);
  }

  const { state, challenge } = await beginOauthAttempt("resend");
  const redirectUri = new URL("/api/auth/resend/callback", request.url).href;

  return NextResponse.redirect(
    buildResendAuthorizeUrl({ client, redirectUri, state, challenge }),
  );
};
