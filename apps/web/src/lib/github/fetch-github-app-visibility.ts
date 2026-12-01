export type GithubAppVisibility = "public" | "private" | "unknown";

const hidden = 404;

// Asked without a token, GitHub shows a public app and answers 404 for a
// private one: what an account that does not own the app gets.
export const fetchGithubAppVisibility = async (
  apiUrl: string,
  slug: string,
): Promise<GithubAppVisibility> => {
  try {
    const response = await fetch(`${apiUrl}/apps/${encodeURIComponent(slug)}`, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "skills",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });

    if (response.ok) {
      return "public";
    }

    return response.status === hidden ? "private" : "unknown";
  } catch (error) {
    console.error("[fetch-github-app-visibility] failed to reach github", {
      slug,
      error: error instanceof Error ? error.message : error,
    });

    return "unknown";
  }
};
