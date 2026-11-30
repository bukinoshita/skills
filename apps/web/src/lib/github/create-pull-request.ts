import { z } from "zod";
import { type GithubAccess, requestGithub } from "./fetch-github";
import type { PullRequest } from "./find-pull-request";
import type { Repository } from "./read-repository";

type Opening = Readonly<{
  repository: Repository;
  branch: string;
  title: string;
  body: string;
}>;

const pullRequestSchema = z.object({
  html_url: z.string().min(1),
  number: z.number(),
});

export const createPullRequest = async (
  access: GithubAccess,
  { repository, branch, title, body }: Opening,
): Promise<PullRequest> => {
  const created = await requestGithub({
    ...access,
    method: "POST",
    path: `/repos/${repository.name}/pulls`,
    body: { title, head: branch, base: repository.defaultBranch, body },
    schema: pullRequestSchema,
  });

  return { url: created.html_url, number: created.number };
};
