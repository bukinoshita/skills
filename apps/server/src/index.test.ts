import { afterAll, describe, expect, it } from "bun:test";
import { connect } from "node:net";
import { join } from "node:path";
import { createSkillsDirectory } from "./test/create-skills-directory";

const entrypoint = join(import.meta.dir, "index.ts");

const skill = "# resend\n\nsend email ✉️\n";

const setup = "pr: send email\n";

const startServer = async (directory: string): Promise<string> => {
  const server = Bun.spawn([process.execPath, entrypoint], {
    env: { ...process.env, PORT: "0", SKILLS_DIR: directory },
    stdout: "pipe",
    stderr: "inherit",
  });
  const decoder = new TextDecoder();
  let output = "";

  afterAll(() => {
    server.kill();
  });

  for await (const chunk of server.stdout) {
    output += decoder.decode(chunk, { stream: true });

    const [, url] = output.match(/"(http:\/\/[^"]+)"/) ?? [];

    if (url) {
      return url;
    }
  }

  throw new Error(`server exited before listening: ${output}`);
};

const baseUrl = await startServer(
  await createSkillsDirectory({
    "resend/SKILL.md": skill,
    "resend/setup.yaml": setup,
    "../secret.md": "# secret\n",
  }),
);

const requestRaw = (target: string): Promise<string> =>
  new Promise((resolve, reject) => {
    const socket = connect(Number(new URL(baseUrl).port), "127.0.0.1", () => {
      socket.write(`GET ${target} HTTP/1.1\r\nHost: skills.test\r\n\r\n`);
    });

    socket.once("data", (response) => {
      socket.destroy();
      resolve(response.toString());
    });
    socket.once("error", reject);
  });

describe("server", () => {
  it("serves a skill file on GET", async () => {
    const response = await fetch(new URL("/resend/SKILL.md", baseUrl));

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(
      "text/markdown; charset=utf-8",
    );
    expect(await response.text()).toBe(skill);
  });

  it("serves a setup file on GET", async () => {
    const response = await fetch(new URL("/resend/setup.yaml", baseUrl));

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/yaml");
    expect(await response.text()).toBe(setup);
  });

  it("responds to HEAD with the headers and no body", async () => {
    const response = await fetch(new URL("/resend/SKILL.md", baseUrl), {
      method: "HEAD",
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Length")).toBe(
      Buffer.byteLength(skill).toString(),
    );
    expect(await response.text()).toBe("");
  });

  it("responds with a structured 404 for a file that does not exist", async () => {
    const response = await fetch(new URL("/resend/missing.md", baseUrl));

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "not_found" });
  });

  it("responds with a structured 405 for other methods", async () => {
    const response = await fetch(new URL("/resend/SKILL.md", baseUrl), {
      method: "POST",
    });

    expect(response.status).toBe(405);
    expect(await response.json()).toEqual({ error: "method_not_allowed" });
  });

  it.each(["/../secret.md", "/%2e%2e/secret.md", "/..%2fsecret.md"])(
    "does not serve a file outside the directory for %s",
    async (target) => {
      const response = await requestRaw(target);

      expect(response).toStartWith("HTTP/1.1 404");
      expect(response).not.toContain("# secret");
    },
  );
});
