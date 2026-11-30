import { z } from "zod";

const conversionSchema = z.object({
  id: z.number(),
  slug: z.string().min(1),
  client_id: z.string().min(1),
  client_secret: z.string().min(1),
  webhook_secret: z.string().nullish(),
  pem: z.string().min(1),
});

export type GithubAppCredentials = z.infer<typeof conversionSchema>;

export const convertGithubManifest = async (
  apiUrl: string,
  code: string,
): Promise<GithubAppCredentials> => {
  const response = await fetch(
    `${apiUrl}/app-manifests/${encodeURIComponent(code)}/conversions`,
    {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "skills",
      },
      signal: AbortSignal.timeout(10_000),
    },
  );

  if (!response.ok) {
    const detail = (await response.text()).slice(0, 200);

    throw new Error(`github answered ${response.status}: ${detail}`);
  }

  return conversionSchema.parse(await response.json());
};
