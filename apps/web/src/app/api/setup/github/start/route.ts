import { randomBytes } from "node:crypto";
import { buildGithubManifest } from "@/lib/github/build-github-manifest";
import { getGithubUrls } from "@/lib/github/get-github-urls";
import { beginGithubSetup } from "@/lib/github/github-setup-attempt";
import { escapeHtml, renderDocument } from "@/lib/render-document";

const toOrigin = (address: string): string | undefined =>
  URL.canParse(address) && new URL(address).protocol === "https:"
    ? new URL(address).origin
    : undefined;

export const GET = async (request: Request): Promise<Response> => {
  if (process.env.NODE_ENV !== "development") {
    return new Response(null, { status: 404 });
  }

  const url = new URL(request.url);
  const production = url.searchParams.get("production")?.trim() ?? "";
  const productionOrigin = toOrigin(production);

  if (production && !productionOrigin) {
    return renderDocument(
      `<p>enter a production url that starts with https://</p>
    <a href="/setup/github">back</a>`,
      400,
    );
  }

  const state = await beginGithubSetup();
  const action = `${getGithubUrls().url}/settings/apps/new?state=${state}`;
  const manifest = buildGithubManifest({
    name: `skills-${randomBytes(3).toString("hex")}`,
    origin: url.origin,
    productionOrigin,
  });

  return renderDocument(
    `<form method="post" action="${escapeHtml(action)}">
      <input type="hidden" name="manifest" value="${escapeHtml(JSON.stringify(manifest))}" />
      <button type="submit">continue to github</button>
    </form>
    <script>document.forms[0].submit();</script>`,
  );
};
