import { z } from "zod";
import { chooseRepositoryFiles } from "./choose-repository-files";
import { fetchGithub } from "./fetch-github";

export type RepositoryReading = Readonly<{
  // every file in the repository, by path, up to a limit.
  paths: readonly string[];
  // the files worth reading, with their text.
  files: ReadonlyArray<Readonly<{ path: string; text: string }>>;
}>;

const maxPaths = 400;

const repositorySchema = z.object({ default_branch: z.string().min(1) });

const treeSchema = z.object({
  tree: z.array(
    z.object({
      path: z.string(),
      type: z.string(),
      size: z.number().optional(),
    }),
  ),
});

const contentSchema = z.object({ content: z.string(), encoding: z.string() });

const encodePath = (path: string) =>
  path.split("/").map(encodeURIComponent).join("/");

// Reads a repository the way a person skims one: the file list, and the few
// files that say what the product is. `repository` is owner/name and must
// already be checked. Returns nothing when github no longer accepts the token.
export const readGithubRepository = async (
  apiUrl: string,
  token: string,
  repository: string,
): Promise<RepositoryReading | undefined> => {
  const found = await fetchGithub({
    apiUrl,
    path: `/repos/${repository}`,
    token,
    schema: repositorySchema,
  });

  if (!found) {
    return undefined;
  }

  const branch = encodeURIComponent(found.default_branch);
  const listing = await fetchGithub({
    apiUrl,
    path: `/repos/${repository}/git/trees/${branch}?recursive=1`,
    token,
    schema: treeSchema,
  });

  if (!listing) {
    return undefined;
  }

  const blobs = listing.tree
    .filter(({ type }) => type === "blob")
    .map(({ path, size }) => ({ path, size: size ?? 0 }));

  const files = await Promise.all(
    chooseRepositoryFiles(blobs).map(async ({ path }) => {
      try {
        const file = await fetchGithub({
          apiUrl,
          path: `/repos/${repository}/contents/${encodePath(path)}?ref=${branch}`,
          token,
          schema: contentSchema,
        });

        return file?.encoding === "base64"
          ? [{ path, text: Buffer.from(file.content, "base64").toString("utf8") }]
          : [];
      } catch (error) {
        // one unreadable file should not cost the whole reading.
        console.error("[read-github-repository] failed to read a file", {
          repository,
          path,
          error: error instanceof Error ? error.message : error,
        });

        return [];
      }
    }),
  );

  return {
    paths: blobs.slice(0, maxPaths).map(({ path }) => path),
    files: files.flat(),
  };
};
