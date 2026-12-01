import { join } from "node:path";
import { convertGithubManifest } from "@/lib/github/convert-github-manifest";
import { getGithubUrls } from "@/lib/github/get-github-urls";
import { completeGithubSetup } from "@/lib/github/github-setup-attempt";
import { escapeHtml, renderDocument } from "@/lib/render-document";
import { writeEnv } from "@/lib/write-env";

export const GET = async (request: Request): Promise<Response> => {
  if (process.env.NODE_ENV !== "development") {
    return new Response(null, { status: 404 });
  }

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const isExpected = await completeGithubSetup(url.searchParams.get("state"));

  if (!isExpected || !code) {
    console.warn("[setup/github/callback] refused callback", {
      hasCode: Boolean(code),
      isExpected,
    });

    return renderDocument(
      `<p>the github app couldn't be created. try again.</p>
    <a href="/setup/github">back</a>`,
      400,
    );
  }

  try {
    const { url: githubUrl, apiUrl } = getGithubUrls();
    const app = await convertGithubManifest(apiUrl, code);
    const entries = {
      GITHUB_APP_ID: String(app.id),
      GITHUB_APP_SLUG: app.slug,
      GITHUB_APP_CLIENT_ID: app.client_id,
      GITHUB_APP_CLIENT_SECRET: app.client_secret,
      GITHUB_APP_PRIVATE_KEY: app.pem,
      ...(app.webhook_secret
        ? { GITHUB_APP_WEBHOOK_SECRET: app.webhook_secret }
        : {}),
    };

    await writeEnv(join(process.cwd(), ".env.local"), entries);

    Object.assign(process.env, entries);

    console.info("[setup/github/callback] github app created", {
      slug: app.slug,
    });

    return renderDocument(
      `<p>the github app ${escapeHtml(app.slug)} is ready.</p>
    <p>an agent signs in with it, once "enable device flow" is turned on in <a href="${escapeHtml(`${githubUrl}/settings/apps/${app.slug}`)}">its settings on github</a>.</p>
    <a href="/">back to skills</a>`,
    );
  } catch (error) {
    console.error("[setup/github/callback] failed to create the github app", {
      error: error instanceof Error ? error.message : error,
    });

    return renderDocument(
      `<p>the github app couldn't be created. try again.</p>
    <a href="/setup/github">back</a>`,
      502,
    );
  }
};
