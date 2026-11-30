import { z } from "zod";
import { type GithubAccess, requestGithub } from "./fetch-github";

export type RepositoryFile = Readonly<{
  path: string;
  sha: string;
  mode: string;
  size: number;
}>;

export type Repository = Readonly<{
  name: string;
  defaultBranch: string;
  head: string;
  tree: string;
  files: readonly RepositoryFile[];
  isPartial: boolean;
}>;

const repositorySchema = z.object({ default_branch: z.string().min(1) });

const branchSchema = z.object({
  commit: z.object({
    sha: z.string().min(1),
    commit: z.object({ tree: z.object({ sha: z.string().min(1) }) }),
  }),
});

const treeSchema = z.object({
  truncated: z.boolean().optional(),
  tree: z.array(
    z.object({
      path: z.string(),
      type: z.string(),
      mode: z.string(),
      sha: z.string(),
      size: z.number().optional(),
    }),
  ),
});

export const readRepository = async (
  access: GithubAccess,
  name: string,
): Promise<Repository> => {
  const { default_branch: defaultBranch } = await requestGithub({
    ...access,
    path: `/repos/${name}`,
    schema: repositorySchema,
  });
  const { commit } = await requestGithub({
    ...access,
    path: `/repos/${name}/branches/${encodeURIComponent(defaultBranch)}`,
    schema: branchSchema,
  });
  const { tree, truncated } = await requestGithub({
    ...access,
    path: `/repos/${name}/git/trees/${commit.commit.tree.sha}?recursive=1`,
    schema: treeSchema,
    timeout: 30_000,
  });

  return {
    name,
    defaultBranch,
    head: commit.sha,
    tree: commit.commit.tree.sha,
    files: tree.flatMap(({ path, type, mode, sha, size = 0 }) =>
      type === "blob" ? [{ path, sha, mode, size }] : [],
    ),
    isPartial: truncated === true,
  };
};
