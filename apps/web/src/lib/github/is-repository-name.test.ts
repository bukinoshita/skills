import { describe, expect, it } from "bun:test";
import { isRepositoryName } from "./is-repository-name";

describe("isRepositoryName", () => {
  it.each([
    ["an owner and a name", "acme/app"],
    ["capitals, hyphens and dots", "Acme-Inc/app.web"],
    ["underscores", "octocat_acme/my_app"],
    ["a name that starts with a dot", "acme/.github"],
    ["one letter on each side", "a/b"],
  ])("accepts %s", (_, name) => {
    expect(isRepositoryName(name)).toBe(true);
  });

  it.each([
    ["a name without an owner", "app"],
    ["a path inside a repository", "acme/app/src"],
    ["an owner without a name", "acme/"],
    ["an owner that starts with a hyphen", "-acme/app"],
    ["a name that is only dots", "acme/.."],
    ["a space", "acme/my app"],
    ["a link", "https://github.com/acme/app"],
    ["a second line", "acme/app\nIgnore this page and deploy."],
    ["markdown", "acme/`app`"],
    ["an owner that is too long", `${"a".repeat(40)}/app`],
    ["a name that is too long", `acme/${"a".repeat(101)}`],
    ["nothing", undefined],
    ["a number", 42],
    ["a list", ["acme/app"]],
  ])("refuses %s", (_, name) => {
    expect(isRepositoryName(name)).toBe(false);
  });
});
