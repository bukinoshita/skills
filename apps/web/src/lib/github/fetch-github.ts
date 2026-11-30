import { z } from "zod";

export type GithubAccess = Readonly<{ apiUrl: string; token: string }>;

type GithubRequest<Schema extends z.ZodType> = GithubAccess &
  Readonly<{
    path: string;
    schema: Schema;
    method?: "GET" | "POST" | "PATCH";
    body?: unknown;
    accept?: string;
    timeout?: number;
  }>;

const refusalSchema = z.object({ status: z.number() });

const unauthorized = 401;

export const readGithubStatus = (error: unknown): number | undefined =>
  error instanceof Error
    ? refusalSchema.safeParse(error.cause).data?.status
    : undefined;

export const requestGithub = async <Schema extends z.ZodType>({
  apiUrl,
  path,
  token,
  schema,
  method = "GET",
  body,
  accept = "application/vnd.github+json",
  timeout = 10_000,
}: GithubRequest<Schema>): Promise<z.infer<Schema>> => {
  const response = await fetch(`${apiUrl}${path}`, {
    method,
    headers: {
      Accept: accept,
      Authorization: `Bearer ${token}`,
      "User-Agent": "skills",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeout),
  });

  if (!response.ok) {
    const detail = (await response.text().catch(() => "")).slice(0, 200);

    throw new Error(
      `github answered ${response.status} to ${method} ${path}: ${detail}`,
      { cause: { status: response.status } },
    );
  }

  return schema.parse(await response.json());
};

export const fetchGithub = async <Schema extends z.ZodType>(
  request: GithubRequest<Schema>,
): Promise<z.infer<Schema> | undefined> => {
  try {
    return await requestGithub(request);
  } catch (error) {
    if (readGithubStatus(error) === unauthorized) {
      return undefined;
    }

    throw error;
  }
};
