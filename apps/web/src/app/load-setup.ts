"use server";

import type { Setup } from "@skills/setup/parse-setup";
import { readSetup } from "@/lib/skills/read-setup";
import { type Connections, getConnections } from "./get-connections";

export type SetupLoad =
  | Readonly<{ status: "loaded"; setup: Setup; connections: Connections }>
  | Readonly<{ status: "failed"; error: string }>;

const unavailable: SetupLoad = {
  status: "failed",
  error: "this skill can't be set up in one click yet.",
};

const unread: SetupLoad = {
  status: "failed",
  error: "the skill couldn't be read. try again.",
};

export const loadSetup = async (skill: string): Promise<SetupLoad> => {
  const [reading, connections] = await Promise.all([
    readSetup(skill),
    getConnections(),
  ]);

  if (reading.status !== "read") {
    return reading.status === "unavailable" ? unavailable : unread;
  }

  return { status: "loaded", setup: reading.setup, connections };
};
