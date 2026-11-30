import { z } from "zod";
import { type GithubAccess, requestGithub } from "./fetch-github";

export type PullRequest = Readonly<{ url: string; number: number }>;

const pullRequestsSchema = z.array(
  z.object({ html_url: z.string().min(1), number: z.number() }),
);

export const findPullRequest = async (
  access: GithubAccess,
  repository: string,
  branch: string,
): Promise<PullRequest | undefined> => {
  const [owner] = repository.split("/");
  const head = encodeURIComponent(`${owner}:${branch}`);
  const [found] = await requestGithub({
    ...access,
    path: `/repos/${repository}/pulls?state=open&head=${head}&per_page=1`,
    schema: pullRequestsSchema,
  });

  return found ? { url: found.html_url, number: found.number } : undefined;
};
