import { describe, expect, it } from "bun:test";
import { join } from "node:path";
import { parseSetup } from "@skills/setup/parse-setup";

const directory = join(import.meta.dir, "../skills");

const setups = [...new Bun.Glob("*/setup.yaml").scanSync(directory)];

describe("skills", () => {
  it("finds the setup of a skill", () => {
    expect(setups).toContain("welcome-emails/setup.yaml");
  });

  it.each(setups)("%s can be read by one click setup", async (setup) => {
    const source = await Bun.file(join(directory, setup)).text();

    expect(() => parseSetup(source)).not.toThrow();
  });
});
