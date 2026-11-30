import type { Setup } from "@skills/setup/parse-setup";
import { readSkillFile } from "./read-skill-file";

export type Emails = Readonly<Record<string, string>>;

export const listEmails = ({ resend }: Setup): readonly string[] => [
  ...new Set(
    resend.flatMap((entity) =>
      entity.kind === "template" ? [entity.html] : [],
    ),
  ),
];

export const readEmails = async (
  skill: string,
  setup: Setup,
): Promise<Emails | undefined> => {
  const files = listEmails(setup);
  const readings = await Promise.all(
    files.map((file) => readSkillFile(skill, file)),
  );
  const emails = readings.flatMap((reading, index) =>
    reading?.status === 200 ? [[files[index], reading.body] as const] : [],
  );

  if (emails.length !== files.length) {
    console.error("[read-emails] failed to read the emails", {
      skill,
      files,
      statuses: readings.map((reading) => reading?.status),
    });

    return undefined;
  }

  return Object.fromEntries(emails);
};
