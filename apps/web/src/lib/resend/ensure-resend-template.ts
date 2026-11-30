import { z } from "zod";
import { fetchResend, findResend, type ResendAccess } from "./fetch-resend";

type Template = Readonly<{ name: string; subject: string; html: string }>;

export type Ensured = Readonly<{ id: string; isNew: boolean }>;

const templateSchema = z.object({
  id: z.string().min(1),
  status: z.string().optional(),
});

export const ensureResendTemplate = async (
  access: ResendAccess,
  { name, subject, html }: Template,
): Promise<Ensured> => {
  const found = await findResend({
    ...access,
    path: `/templates/${encodeURIComponent(name)}`,
    schema: templateSchema,
  });

  const template =
    found ??
    (await fetchResend({
      ...access,
      method: "POST",
      path: "/templates",
      body: { name, alias: name, subject, html },
      schema: templateSchema,
    }));

  if (template.status !== "published") {
    await fetchResend({
      ...access,
      method: "POST",
      path: `/templates/${template.id}/publish`,
      schema: templateSchema,
    });
  }

  return { id: template.id, isNew: !found };
};
