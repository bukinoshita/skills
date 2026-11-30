import { parse } from "yaml";
import { z } from "zod";

const kinds = ["template", "automation"] as const;

const questionSchema = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9_]*$/),
  label: z.string().min(1),
  type: z.enum(["text", "email", "url"]),
  placeholder: z.string().optional(),
  hint: z.string().optional(),
});

const templateSchema = z.strictObject({
  kind: z.literal("template"),
  template: z.string().min(1),
});

const automationSchema = z.strictObject({
  kind: z.literal("automation"),
  automation: z.string().min(1),
  trigger: z.string().min(1),
  send: z.string().min(1),
});

const withKind = (entity: unknown): unknown => {
  if (typeof entity !== "object" || entity === null) {
    return entity;
  }

  const kind = kinds.find((candidate) => candidate in entity);

  return kind ? { ...entity, kind } : entity;
};

const entitySchema = z.preprocess(
  withKind,
  z.discriminatedUnion("kind", [templateSchema, automationSchema], {
    error: `expected one of ${kinds.join(", ")}`,
  }),
);

const setupSchema = z
  .strictObject({
    questions: z.array(questionSchema).default([]),
    resend: z.array(entitySchema).default([]),
    pr: z.string().min(1).optional(),
  })
  .superRefine(({ questions, resend, pr }, context) => {
    const ids = questions.map(({ id }) => id);
    const templates = resend.flatMap((entity) =>
      entity.kind === "template" ? [entity.template] : [],
    );

    questions.forEach(({ id }, index) => {
      if (ids.indexOf(id) !== index) {
        context.addIssue({
          code: "custom",
          message: `another question already uses the id "${id}"`,
          path: ["questions", index, "id"],
        });
      }
    });

    resend.forEach((entity, index) => {
      if (entity.kind === "automation" && !templates.includes(entity.send)) {
        context.addIssue({
          code: "custom",
          message: `no template named "${entity.send}" is created`,
          path: ["resend", index, "send"],
        });
      }
    });

    if (resend.length === 0 && !pr) {
      context.addIssue({
        code: "custom",
        message: "nothing to create: add a resend entity or a pr",
      });
    }
  });

export type Setup = z.infer<typeof setupSchema>;

export type Question = Setup["questions"][number];

export type ResendEntity = Setup["resend"][number];

export const parseSetup = (source: string): Setup => {
  const result = setupSchema.safeParse(parse(source));

  if (!result.success) {
    throw new Error(z.prettifyError(result.error));
  }

  return result.data;
};
