import { z } from "zod";
import {
  buildResendAutomation,
  type ResendAutomation,
} from "./build-resend-automation";
import type { Ensured } from "./ensure-resend-template";
import { fetchResend, type ResendAccess } from "./fetch-resend";

const pageSize = 100;

const lastPage = 10;

const pageSchema = z.object({
  data: z.array(z.object({ id: z.string().min(1), name: z.string() })),
  has_more: z.boolean(),
});

const automationSchema = z.object({ id: z.string().min(1) });

const findAutomation = async (
  access: ResendAccess,
  name: string,
  after?: string,
  page = 1,
): Promise<string | undefined> => {
  const cursor = after ? `&after=${encodeURIComponent(after)}` : "";
  const { data, has_more: hasMore } = await fetchResend({
    ...access,
    path: `/automations?limit=${pageSize}${cursor}`,
    schema: pageSchema,
  });
  const found = data.find((automation) => automation.name === name);
  const last = data.at(-1);

  return found || !hasMore || !last || page === lastPage
    ? found?.id
    : findAutomation(access, name, last.id, page + 1);
};

export const ensureResendAutomation = async (
  access: ResendAccess,
  automation: ResendAutomation,
): Promise<Ensured> => {
  const found = await findAutomation(access, automation.name);

  if (found) {
    return { id: found, isNew: false };
  }

  const created = await fetchResend({
    ...access,
    method: "POST",
    path: "/automations",
    body: buildResendAutomation(automation),
    schema: automationSchema,
  });

  return { id: created.id, isNew: true };
};
