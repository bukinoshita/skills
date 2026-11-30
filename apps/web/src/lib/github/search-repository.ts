import { z } from "zod";
import { type GithubAccess, requestGithub } from "./fetch-github";

export type RepositoryMatch = Readonly<{
  path: string;
  fragments: readonly string[];
}>;

const searchSchema = z.object({
  items: z.array(
    z.object({
      path: z.string(),
      text_matches: z.array(z.object({ fragment: z.string() })).optional(),
    }),
  ),
});

export const searchRepository = async (
  access: GithubAccess,
  repository: string,
  query: string,
): Promise<readonly RepositoryMatch[]> => {
  const terms = encodeURIComponent(`${query} repo:${repository}`);
  const { items } = await requestGithub({
    ...access,
    path: `/search/code?q=${terms}&per_page=20`,
    accept: "application/vnd.github.text-match+json",
    schema: searchSchema,
  });

  return items.map(({ path, text_matches: matches = [] }) => ({
    path,
    fragments: matches.map(({ fragment }) => fragment),
  }));
};
