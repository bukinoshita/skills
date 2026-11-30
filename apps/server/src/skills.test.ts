import { describe, expect, it } from "bun:test";
import { dirname, join } from "node:path";
import { findPlaceholders } from "@skills/setup/fill-placeholders";
import { parseSetup } from "@skills/setup/parse-setup";

const directory = join(import.meta.dir, "../skills");

const setups = [...new Bun.Glob("*/setup.yaml").scanSync(directory)];

const read = (path: string): Promise<string> =>
  Bun.file(join(directory, path)).text();

describe("skills", () => {
  it("finds the setup of a skill", () => {
    expect(setups).toContain("welcome-emails/setup.yaml");
  });

  it("builds the sign up of an app that has none, for welcome-emails", async () => {
    const { pr } = parseSetup(await read("welcome-emails/setup.yaml"));

    expect(pr).toBe(
      "fire user.signed_up where the app creates a user. if the app has no sign up, build it first.",
    );
  });

  it.each(setups)("%s can be read by one click setup", async (setup) => {
    const source = await read(setup);

    expect(() => parseSetup(source)).not.toThrow();
  });

  it.each(setups)(
    "%s has an answer for every placeholder in its emails",
    async (setup) => {
      const { questions, resend } = parseSetup(await read(setup));
      const ids = questions.map(({ id }) => id);
      const emails = resend.flatMap((entity) =>
        entity.kind === "template" ? [entity.html] : [],
      );
      const sources = await Promise.all(
        emails.map((email) => read(join(dirname(setup), email))),
      );
      const unanswered = sources
        .flatMap(findPlaceholders)
        .filter((id) => !ids.includes(id));

      expect(unanswered).toEqual([]);
    },
  );
});
