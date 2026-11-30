import { describe, expect, it } from "bun:test";
import { createSkillsDirectory } from "../test/create-skills-directory";
import { handleSkillFile } from "./handle-skill-file";

const directory = await createSkillsDirectory({
  "resend/SKILL.md": "# resend\n\nsend email ✉️\n",
  "resend/setup.yaml": "pr: send email\n",
  "resend/welcome.html": "<p>welcome to {{product_name}}</p>\n",
  "resend/references/sending.md": "# sending\n",
  "resend/notes.txt": "notes\n",
  "resend/.draft.md": "# draft\n",
  "archive.md/SKILL.md": "# archive\n",
  "../secret.md": "# secret\n",
});

const request = (path: string, method = "GET") =>
  handleSkillFile(
    new Request(`http://skills.test${path}`, { method }),
    directory,
  );

describe("handleSkillFile", () => {
  it("responds with the content of a skill file", async () => {
    const response = await request("/resend/SKILL.md");

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("# resend\n\nsend email ✉️\n");
  });

  it("serves a skill file as utf-8 markdown", async () => {
    const response = await request("/resend/SKILL.md");

    expect(response.headers.get("Content-Type")).toBe(
      "text/markdown; charset=utf-8",
    );
  });

  it("serves a setup file as yaml", async () => {
    const response = await request("/resend/setup.yaml");

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/yaml");
    expect(await response.text()).toBe("pr: send email\n");
  });

  it("serves an email as utf-8 html", async () => {
    const response = await request("/resend/welcome.html");

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(
      "text/html; charset=utf-8",
    );
    expect(await response.text()).toBe("<p>welcome to {{product_name}}</p>\n");
  });

  it("responds with the content of a nested file", async () => {
    const response = await request("/resend/references/sending.md");

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("# sending\n");
  });

  it("responds to HEAD with 200", async () => {
    const response = await request("/resend/SKILL.md", "HEAD");

    expect(response.status).toBe(200);
  });

  it.each([
    ["a file that does not exist", "/resend/missing.md"],
    ["a file that is not markdown, yaml or html", "/resend/notes.txt"],
    ["a hidden file", "/resend/.draft.md"],
    ["a directory named like a markdown file", "/archive.md"],
    ["a file outside the directory", "/..%2fsecret.md"],
  ])("responds with a structured 404 for %s", async (_, path) => {
    const response = await request(path);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "not_found" });
  });

  it("responds with 404 for a url that cannot be parsed", async () => {
    const response = await handleSkillFile(
      { method: "GET", url: "http://not a host/resend/SKILL.md" },
      directory,
    );

    expect(response.status).toBe(404);
  });

  it("responds with a structured 405 for other methods", async () => {
    const response = await request("/resend/SKILL.md", "POST");

    expect(response.status).toBe(405);
    expect(await response.json()).toEqual({ error: "method_not_allowed" });
  });

  it("lists the allowed methods on a 405", async () => {
    const response = await request("/resend/SKILL.md", "POST");

    expect(response.headers.get("Allow")).toBe("GET, HEAD");
  });
});
