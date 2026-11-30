import type { Setup } from "@skills/setup/parse-setup";

export const needsRepository = ({ pr, questions }: Setup): boolean =>
  Boolean(pr) || questions.length > 0;
