import { z } from "zod";
import {
  type GithubAccess,
  readGithubStatus,
  requestGithub,
} from "./fetch-github";
import type { Repository } from "./read-repository";

export type CommittedFile = Readonly<{
  path: string;
  content: string;
  mode: string;
}>;

type Commit = Readonly<{
  repository: Repository;
  branch: string;
  message: string;
  files: readonly CommittedFile[];
}>;

const objectSchema = z.object({ sha: z.string().min(1) });

const referenceSchema = z.object({ ref: z.string().min(1) });

const alreadyThere = 422;

export const commitFiles = async (
  access: GithubAccess,
  { repository, branch, message, files }: Commit,
): Promise<void> => {
  const path = `/repos/${repository.name}/git`;
  const tree = await requestGithub({
    ...access,
    method: "POST",
    path: `${path}/trees`,
    body: {
      base_tree: repository.tree,
      tree: files.map(({ path: file, content, mode }) => ({
        path: file,
        mode,
        type: "blob",
        content,
      })),
    },
    schema: objectSchema,
  });
  const commit = await requestGithub({
    ...access,
    method: "POST",
    path: `${path}/commits`,
    body: { message, tree: tree.sha, parents: [repository.head] },
    schema: objectSchema,
  });

  try {
    await requestGithub({
      ...access,
      method: "POST",
      path: `${path}/refs`,
      body: { ref: `refs/heads/${branch}`, sha: commit.sha },
      schema: referenceSchema,
    });
  } catch (error) {
    if (readGithubStatus(error) !== alreadyThere) {
      throw error;
    }

    await requestGithub({
      ...access,
      method: "PATCH",
      path: `${path}/refs/heads/${branch}`,
      body: { sha: commit.sha, force: true },
      schema: referenceSchema,
    });
  }
};
