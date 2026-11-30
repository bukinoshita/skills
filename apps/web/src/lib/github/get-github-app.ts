import { type GithubUrls, getGithubUrls } from "./get-github-urls";

export type GithubApp = GithubUrls &
  Readonly<{
    slug: string;
    clientId: string;
    clientSecret: string;
  }>;

export const getGithubApp = (): GithubApp | undefined => {
  const {
    GITHUB_APP_SLUG: slug,
    GITHUB_APP_CLIENT_ID: clientId,
    GITHUB_APP_CLIENT_SECRET: clientSecret,
  } = process.env;

  return slug && clientId && clientSecret
    ? { slug, clientId, clientSecret, ...getGithubUrls() }
    : undefined;
};
