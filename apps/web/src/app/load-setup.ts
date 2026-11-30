"use server";

import { parseSetup, type Setup } from "@skills/setup/parse-setup";
import { type Connections, getConnections } from "./get-connections";

export type SetupLoad =
  | Readonly<{ status: "loaded"; setup: Setup; connections: Connections }>
  | Readonly<{ status: "failed"; error: string }>;

type Reading = Readonly<{ status: number; body: string }>;

const skillsUrl = process.env.SKILLS_URL ?? "http://localhost:3000";

const skillName = /^(?=.{1,64}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;

const unavailable: SetupLoad = {
  status: "failed",
  error: "this skill can't be set up in one click yet.",
};

const unread: SetupLoad = {
  status: "failed",
  error: "the skill couldn't be read. try again.",
};

const read = async (skill: string): Promise<Reading | undefined> => {
  try {
    const response = await fetch(new URL(`/${skill}/setup.yaml`, skillsUrl), {
      signal: AbortSignal.timeout(5_000),
    });

    return { status: response.status, body: await response.text() };
  } catch (error) {
    console.error("[load-setup] failed to reach the skills server", {
      skill,
      skillsUrl,
      error: error instanceof Error ? error.message : error,
      cause: error instanceof Error ? error.cause : undefined,
    });

    return undefined;
  }
};

export const loadSetup = async (skill: string): Promise<SetupLoad> => {
  if (typeof skill !== "string" || !skillName.test(skill)) {
    console.warn("[load-setup] refused skill name", { skill });

    return unavailable;
  }

  const [reading, connections] = await Promise.all([
    read(skill),
    getConnections(),
  ]);

  if (!reading) {
    return unread;
  }

  if (reading.status === 404) {
    console.warn("[load-setup] skill has no setup", { skill });

    return unavailable;
  }

  if (reading.status !== 200) {
    console.error("[load-setup] failed to read setup", {
      skill,
      status: reading.status,
    });

    return unread;
  }

  try {
    return { status: "loaded", setup: parseSetup(reading.body), connections };
  } catch (error) {
    console.error("[load-setup] invalid setup", {
      skill,
      error: error instanceof Error ? error.message : error,
    });

    return unavailable;
  }
};
