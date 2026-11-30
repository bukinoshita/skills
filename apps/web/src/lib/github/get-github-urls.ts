export type GithubUrls = Readonly<{ url: string; apiUrl: string }>;

export const getGithubUrls = (): GithubUrls => {
  const {
    GITHUB_URL: url = "https://github.com",
    GITHUB_API_URL: apiUrl = "https://api.github.com",
  } = process.env;

  return { url, apiUrl };
};
