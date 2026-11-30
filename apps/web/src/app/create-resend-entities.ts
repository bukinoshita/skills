"use server";

import { checkAnswers } from "@/lib/check-answers";
import { getResendAccessToken } from "@/lib/resend/get-resend-access-token";
import { getResendClient } from "@/lib/resend/get-resend-client";
import { forgetResendConnection } from "@/lib/resend/resend-connection";
import { type ResendRun, runResendSetup } from "@/lib/resend/run-resend-setup";
import { readEmails } from "@/lib/skills/read-emails";
import { readSetup } from "@/lib/skills/read-setup";

export type ResendCreation = ResendRun;

const unread: ResendCreation = {
  status: "failed",
  error: "the skill couldn't be read. try again.",
};

const unreached: ResendCreation = {
  status: "failed",
  error: "resend couldn't be reached. try again.",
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
