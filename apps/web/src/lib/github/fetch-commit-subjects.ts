import { z } from "zod";
import { type GithubAccess, requestGithub } from "./fetch-github";

const commitsSchema = z.array(
  z.object({ commit: z.object({ message: z.string() }) }),
);

export const fetchCommitSubjects = async (
  access: GithubAccess,
  repository: string,
): Promise<readonly string[]> => {
  const commits = await requestGithub({
    ...access,
    path: `/repos/${repository}/commits?per_page=8`,
    schema: commitsSchema,
  });

  return commits.flatMap(({ commit }) => {
    const [subject = ""] = commit.message.split("\n");

    return subject ? [subject] : [];
  });
};
