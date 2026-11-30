import { describe, expect, it } from "bun:test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fixtureAgents } from ".";
import { generatedFrom as welcomeEmails } from "./welcome-email";

// Every wizard generated from a skill, with the hash of the SKILL.md it was
// generated from.
const generated = [["welcome-emails", welcomeEmails]] as const;

const skills = join(import.meta.dir, "../../../../server/skills");

describe("generated wizards", () => {
  it.each(generated)(
    "%s was generated from the skill as it is now",
    async (skill, hash) => {
      const source = await readFile(join(skills, skill, "SKILL.md"));

      // A failure here means SKILL.md changed after its wizard was generated.
      // Run /generate-wizard for that skill.
      expect(createHash("sha256").update(source).digest("hex")).toBe(hash);
    },
  );

  it.each(generated)("%s is registered under its skill's name", (skill) => {
    expect(Object.hasOwn(fixtureAgents, skill)).toBe(true);
  });
});
