import type { Setup } from "@skills/setup/parse-setup";

// The repository is read for the values, and changed for the pull request.
export const needsGithub = ({ pr, questions }: Setup): boolean =>
  Boolean(pr) || questions.length > 0;
