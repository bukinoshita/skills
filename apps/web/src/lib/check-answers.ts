import type { Question } from "@skills/setup/parse-setup";
import { validateAnswer } from "@skills/setup/validate-answer";
import { z } from "zod";

type Answers = Readonly<Record<string, string>>;

export type AnswersCheck =
  | Readonly<{ answers: Answers; problem?: undefined }>
  | Readonly<{ answers?: undefined; problem: string }>;

const givenSchema = z.record(z.string(), z.unknown()).catch({});

export const checkAnswers = (
  questions: readonly Question[],
  given: unknown,
): AnswersCheck => {
  const record = givenSchema.parse(given);
  const read = (id: string): string => {
    const answer = Object.hasOwn(record, id) ? record[id] : undefined;

    return typeof answer === "string" ? answer : "";
  };
  const refusal = questions
    .map((question) => ({
      label: question.label,
      problem: validateAnswer(question, read(question.id)),
    }))
    .find(({ problem }) => problem);

  return refusal?.problem
    ? { problem: `${refusal.label}: ${refusal.problem}` }
    : {
        answers: Object.fromEntries(
          questions.map(({ id }) => [id, read(id).trim()]),
        ),
      };
};
