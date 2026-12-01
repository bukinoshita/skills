import { describe, expect, it } from "bun:test";
import { parseSetup } from "@skills/setup/parse-setup";
import { needsGithub } from "./needs-github";

const template = "{ template: welcome, subject: hello, html: welcome.html }";

const question = "{ id: product_name, label: product name, type: text }";

describe("needsGithub", () => {
  it.each([
    ["a setup that opens a pull request", "pr: fix the readme."],
    [
      "a setup that finds values in the code",
      `questions:\n  - ${question}\nresend:\n  - ${template}`,
    ],
  ])("is true for %s", (_description, setup) => {
    expect(needsGithub(parseSetup(setup))).toBe(true);
  });

  it("is false for a setup that only creates in resend", () => {
    expect(needsGithub(parseSetup(`resend:\n  - ${template}`))).toBe(false);
  });
});
