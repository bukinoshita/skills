import { z } from "zod";
import type { Question } from "./parse-setup";

const line = z
  .string()
  .trim()
  .regex(/^\P{Cc}*$/u, "enter a single line.");

const answerSchemas = {
  text: line.min(1, "enter an answer."),
  email: line.pipe(z.email("enter a valid email address.")),
  url: line.pipe(
    z.url({
      protocol: /^https?$/,
      error: "enter a link that starts with https://",
    }),
  ),
} satisfies Record<Question["type"], z.ZodType<string>>;

export const validateAnswer = (
  question: Pick<Question, "type">,
  answer: string,
): string | undefined =>
  answerSchemas[question.type].safeParse(answer).error?.issues[0]?.message;
