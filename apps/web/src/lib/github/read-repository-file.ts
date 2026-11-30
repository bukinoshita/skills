import { z } from "zod";
import { type GithubAccess, requestGithub } from "./fetch-github";

const blobSchema = z.object({ content: z.string(), encoding: z.string() });

export const readRepositoryFile = async (
  access: GithubAccess,
  repository: string,
  sha: string,
): Promise<string | undefined> => {
  const { content, encoding } = await requestGithub({
    ...access,
    path: `/repos/${repository}/git/blobs/${sha}`,
    schema: blobSchema,
  });
  const bytes = Buffer.from(content, encoding === "base64" ? "base64" : "utf8");

  return bytes.includes(0) ? undefined : bytes.toString("utf8");
};
