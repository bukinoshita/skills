import { NextResponse } from "next/server";
import { buildGithubAuthorizeUrl } from "@/lib/github/build-github-authorize-url";
import { getGithubApp } from "@/lib/github/get-github-app";
import { beginOauthAttempt } from "@/lib/oauth-attempt";
import { renderClosePage } from "@/lib/render-close-page";

export const GET = async (request: Request): Promise<Response> => {
  const app = getGithubApp();

  if (!app) {
    console.error("[auth/github/start] the github app is not set");

    return renderClosePage({ provider: "github", connected: false }, 500);
  }

  const { state, challenge } = await beginOauthAttempt("github");
  const redirectUri = new URL("/api/auth/github/callback", request.url).href;

  return NextResponse.redirect(
    buildGithubAuthorizeUrl({ app, redirectUri, state, challenge }),
  );
};
