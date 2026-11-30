"use server";

import type { Setup } from "@skills/setup/parse-setup";
import { checkAnswers } from "@/lib/check-answers";
import { getResendAccessToken } from "@/lib/resend/get-resend-access-token";
import { getResendClient } from "@/lib/resend/get-resend-client";
import { forgetResendConnection } from "@/lib/resend/resend-connection";
import { type ResendRun, runResendSetup } from "@/lib/resend/run-resend-setup";
import { readSetup } from "@/lib/skills/read-setup";
import { readSkillFile } from "@/lib/skills/read-skill-file";

type Emails = Readonly<Record<string, string>>;

export type ResendCreation = ResendRun;

const unread: ResendCreation = {
  status: "failed",
  error: "the skill couldn't be read. try again.",
};

const unreached: ResendCreation = {
  status: "failed",
  error: "resend couldn't be reached. try again.",
};

const readEmails = async (
  skill: string,
  { resend }: Setup,
): Promise<Emails | undefined> => {
  const files = [
    ...new Set(
      resend.flatMap((entity) =>
        entity.kind === "template" ? [entity.html] : [],
      ),
    ),
  ];
  const readings = await Promise.all(
    files.map((file) => readSkillFile(skill, file)),
  );
  const emails = readings.flatMap((reading, index) =>
    reading?.status === 200 ? [[files[index], reading.body] as const] : [],
  );

  if (emails.length !== files.length) {
    console.error("[create-resend-entities] failed to read the emails", {
      skill,
      files,
      statuses: readings.map((reading) => reading?.status),
    });

    return undefined;
  }

  return Object.fromEntries(emails);
};

export const createResendEntities = async (
  skill: string,
  given: unknown,
): Promise<ResendCreation> => {
  const client = getResendClient();

  if (!client) {
    console.error(
      "[create-resend-entities] the resend oauth client is not set",
    );

    return { status: "failed", error: "resend isn't set up." };
  }

  const reading = await readSetup(skill);

  if (reading.status !== "read") {
    return unread;
  }

  const { setup } = reading;
  const check = checkAnswers(setup.questions, given);

  if (!check.answers) {
    console.warn("[create-resend-entities] refused answers", {
      skill,
      problem: check.problem,
    });

    return { status: "refused", problem: check.problem };
  }

  try {
    const token = await getResendAccessToken(client);

    if (!token) {
      return { status: "disconnected" };
    }

    const emails = await readEmails(skill, setup);

    if (!emails) {
      return unread;
    }

    const run = await runResendSetup({
      client,
      token,
      setup,
      answers: check.answers,
      emails,
    });

    if (run.status === "disconnected") {
      await forgetResendConnection();
    }

    if (run.status === "created") {
      console.info("[create-resend-entities] created", {
        skill,
        entities: run.entities.map(
          ({ kind, name, isNew }) =>
            `${kind} ${name}${isNew ? "" : " (already there)"}`,
        ),
      });
    }

    return run;
  } catch (error) {
    console.error("[create-resend-entities] failed to reach resend", {
      skill,
      error: error instanceof Error ? error.message : error,
    });

    return unreached;
  }
};
