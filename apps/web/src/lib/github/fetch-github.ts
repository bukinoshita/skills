import type { z } from "zod";

type GithubRequest<Schema extends z.ZodType> = Readonly<{
  apiUrl: string;
  path: string;
  token: string;
  schema: Schema;
}>;

export const fetchGithub = async <Schema extends z.ZodType>({
  apiUrl,
  path,
  token,
  schema,
}: GithubRequest<Schema>): Promise<z.infer<Schema> | undefined> => {
  const response = await fetch(`${apiUrl}${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "User-Agent": "skills",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    signal: AbortSignal.timeout(10_000),
  });

  if (response.status === 401) {
    return undefined;
  }

  if (!response.ok) {
    throw new Error(`github answered ${response.status} to ${path}`);
  }

  return schema.parse(await response.json());
};
