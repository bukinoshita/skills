import { parseSetup, type Setup } from "@skills/setup/parse-setup";
import { isSkillName, readSkillFile } from "./read-skill-file";

export type SetupReading =
  | Readonly<{ status: "read"; setup: Setup }>
  | Readonly<{ status: "unavailable" | "unread" }>;

export const readSetup = async (skill: unknown): Promise<SetupReading> => {
  if (!isSkillName(skill)) {
    console.warn("[read-setup] refused skill name", { skill });

    return { status: "unavailable" };
  }

  const reading = await readSkillFile(skill, "setup.yaml");

  if (!reading) {
    return { status: "unread" };
  }

  if (reading.status === 404) {
    console.warn("[read-setup] skill has no setup", { skill });

    return { status: "unavailable" };
  }

  if (reading.status !== 200) {
    console.error("[read-setup] failed to read setup", {
      skill,
      status: reading.status,
    });

    return { status: "unread" };
  }

  try {
    return { status: "read", setup: parseSetup(reading.body) };
  } catch (error) {
    console.error("[read-setup] invalid setup", {
      skill,
      error: error instanceof Error ? error.message : error,
    });

    return { status: "unavailable" };
  }
};
