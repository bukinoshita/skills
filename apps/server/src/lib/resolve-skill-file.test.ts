import { describe, expect, it } from "bun:test";
import { resolveSkillFile } from "./resolve-skill-file";

const resolve = (path: string) =>
  resolveSkillFile("/srv/skills", `http://skills.test${path}`);

describe("resolveSkillFile", () => {
  it("maps a markdown url to the same path in the directory", () => {
    expect(resolve("/resend/SKILL.md")).toEqual({
      path: "/srv/skills/resend/SKILL.md",
      contentType: "text/markdown; charset=utf-8",
    });
  });

  it("maps a yaml url to the same path in the directory", () => {
    expect(resolve("/resend/setup.yaml")).toEqual({
      path: "/srv/skills/resend/setup.yaml",
      contentType: "application/yaml",
    });
  });

  it("maps an html url to the same path in the directory", () => {
    expect(resolve("/resend/welcome.html")).toEqual({
      path: "/srv/skills/resend/welcome.html",
      contentType: "text/html; charset=utf-8",
    });
  });

  it("maps a nested markdown url", () => {
    expect(resolve("/resend/references/sending.md")?.path).toBe(
      "/srv/skills/resend/references/sending.md",
    );
  });

  it("ignores the query string", () => {
    expect(resolve("/resend/SKILL.md?token=secret")?.path).toBe(
      "/srv/skills/resend/SKILL.md",
    );
  });

  it("decodes percent-encoded characters", () => {
    expect(resolve("/caf%C3%A9/SKILL.md")?.path).toBe(
      "/srv/skills/café/SKILL.md",
    );
  });

  it("keeps dot segments inside the directory", () => {
    expect(resolve("/resend/../../secret.md")?.path).toBe(
      "/srv/skills/secret.md",
    );
  });

  it.each([
    ["the root", "/"],
    ["a path without an extension", "/resend"],
    ["a file that is not markdown, yaml or html", "/resend/notes.txt"],
    ["a trailing slash", "/resend/SKILL.md/"],
    ["an empty segment", "/resend//SKILL.md"],
    ["a hidden directory", "/.drafts/SKILL.md"],
    ["a hidden file", "/resend/.draft.md"],
    ["an encoded parent segment", "/%2e%2e%2fsecret.md"],
    ["an encoded slash after a parent segment", "/resend/..%2f..%2fsecret.md"],
    ["an encoded backslash", "/resend%5c..%5c..%5csecret.md"],
    ["an encoded null byte", "/resend%00.md"],
    ["a malformed encoding", "/%E0%A4%A.md"],
  ])("does not resolve %s", (_, path) => {
    expect(resolve(path)).toBeUndefined();
  });

  it("does not resolve a url that cannot be parsed", () => {
    expect(
      resolveSkillFile("/srv/skills", "http://not a host/resend/SKILL.md"),
    ).toBeUndefined();
  });

  it("does not resolve a url without an origin", () => {
    expect(resolveSkillFile("/srv/skills", "/resend/SKILL.md")).toBeUndefined();
  });
});
