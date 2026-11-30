import { exchangeGithubCode } from "@/lib/github/exchange-github-code";
import { fetchGithubLogin } from "@/lib/github/fetch-github-login";
import { getGithubApp } from "@/lib/github/get-github-app";
import { saveGithubConnection } from "@/lib/github/github-connection";
import { completeOauthAttempt } from "@/lib/oauth-attempt";
import { renderClosePage } from "@/lib/render-close-page";

export const GET = async (request: Request): Promise<Response> => {
  const url = new URL(request.url);
  const app = getGithubApp();
  const code = url.searchParams.get("code");
  const verifier = await completeOauthAttempt(
    "github",
    url.searchParams.get("state"),
  );

  if (!app || !verifier || !code) {
    console.warn("[auth/github/callback] refused callback", {
      error: url.searchParams.get("error"),
      description: url.searchParams.get("error_description"),
      hasCode: Boolean(code),
      hasAttempt: Boolean(verifier),
    });

    return renderClosePage({ provider: "github", connected: false }, 400);
  }

  try {
    const { accessToken, lifetime } = await exchangeGithubCode({
      app,
      code,
      redirectUri: new URL(url.pathname, url).href,
      verifier,
    });
    const login = await fetchGithubLogin(app.apiUrl, accessToken);

    if (!login) {
      throw new Error("github rejected the new token");
    }

    await saveGithubConnection({ accessToken, login }, lifetime);

    console.info("[auth/github/callback] github connected", { login });

    return renderClosePage({ provider: "github", connected: true });
  } catch (error) {
    console.error("[auth/github/callback] failed to connect", {
      error: error instanceof Error ? error.message : error,
    });

    return renderClosePage({ provider: "github", connected: false }, 502);
  }
};
