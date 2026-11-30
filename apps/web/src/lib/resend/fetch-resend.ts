import { z } from "zod";

export type ResendAccess = Readonly<{ apiUrl: string; token: string }>;

export type ResendRefusal = Readonly<{ status: number; detail?: string }>;

type ResendRequest<Schema extends z.ZodType> = ResendAccess &
  Readonly<{
    path: string;
    schema: Schema;
    method?: "GET" | "POST";
    body?: unknown;
  }>;

const refusalSchema = z.object({
  status: z.number(),
  detail: z.string().optional(),
});

const answerSchema = z.object({ message: z.string() });

const lastAttempt = 2;

const longestWait = 2;

const wait = (seconds: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, seconds * 1000));

const send = async (
  url: string,
  init: RequestInit,
  attempt = 0,
): Promise<Response> => {
  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(10_000),
  });

  if (response.status !== 429 || attempt === lastAttempt) {
    return response;
  }

  await wait(
    Math.min(Number(response.headers.get("retry-after")) || 1, longestWait),
  );

  return send(url, init, attempt + 1);
};

const readDetail = async (response: Response): Promise<string | undefined> => {
  const text = await response.text().catch(() => "");

  try {
    return answerSchema.safeParse(JSON.parse(text)).data?.message;
  } catch {
    return undefined;
  }
};

export const readResendRefusal = (error: unknown): ResendRefusal | undefined =>
  error instanceof Error
    ? refusalSchema.safeParse(error.cause).data
    : undefined;

export const fetchResend = async <Schema extends z.ZodType>({
  apiUrl,
  token,
  path,
  schema,
  method = "GET",
  body,
}: ResendRequest<Schema>): Promise<z.infer<Schema>> => {
  const response = await send(`${apiUrl}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "User-Agent": "skills",
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!response.ok) {
    const refusal: ResendRefusal = {
      status: response.status,
      detail: await readDetail(response),
    };

    throw new Error(`resend answered ${response.status} to ${method} ${path}`, {
      cause: refusal,
    });
  }

  return schema.parse(await response.json());
};

export const findResend = async <Schema extends z.ZodType>(
  request: ResendRequest<Schema>,
): Promise<z.infer<Schema> | undefined> => {
  try {
    return await fetchResend(request);
  } catch (error) {
    if (readResendRefusal(error)?.status === 404) {
      return undefined;
    }

    throw error;
  }
};
