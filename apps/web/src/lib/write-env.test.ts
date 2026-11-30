import { afterAll, describe, expect, it } from "bun:test";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeEnv } from "./write-env";

const directory = await mkdtemp(join(tmpdir(), "skills-env-"));

afterAll(() => rm(directory, { recursive: true, force: true }));

const createFile = async (name: string, content?: string): Promise<string> => {
  const path = join(directory, name);

  if (content !== undefined) {
    await writeFile(path, content);
  }

  return path;
};

describe("writeEnv", () => {
  it("creates the file when it does not exist", async () => {
    const path = await createFile("new");

    await writeEnv(path, { GITHUB_APP_SLUG: "skills" });

    expect(await readFile(path, "utf8")).toBe('GITHUB_APP_SLUG="skills"\n');
  });

  it("creates the file readable by its owner only", async () => {
    const path = await createFile("private");

    await writeEnv(path, { GITHUB_APP_SLUG: "skills" });

    expect((await stat(path)).mode & 0o777).toBe(0o600);
  });

  it("keeps the entries that were already there", async () => {
    const path = await createFile("kept", "# resend\nSESSION_SECRET=abc=\n");

    await writeEnv(path, { GITHUB_APP_SLUG: "skills" });

    expect(await readFile(path, "utf8")).toBe(
      '# resend\nSESSION_SECRET=abc=\nGITHUB_APP_SLUG="skills"\n',
    );
  });

  it("replaces an entry that is written again", async () => {
    const path = await createFile(
      "replaced",
      'GITHUB_APP_SLUG="old"\nGITHUB_APP_SLUG_EXTRA=1\n',
    );

    await writeEnv(path, { GITHUB_APP_SLUG: "new" });

    expect(await readFile(path, "utf8")).toBe(
      'GITHUB_APP_SLUG_EXTRA=1\nGITHUB_APP_SLUG="new"\n',
    );
  });

  it("writes a value with several lines on one line", async () => {
    const path = await createFile("pem");
    const pem = "-----BEGIN KEY-----\nabc+/=\n-----END KEY-----\n";

    await writeEnv(path, { GITHUB_APP_PRIVATE_KEY: pem });

    const [line, rest] = (await readFile(path, "utf8")).split("\n");

    expect(rest).toBe("");
    expect(JSON.parse(line?.replace("GITHUB_APP_PRIVATE_KEY=", "") ?? "")).toBe(
      pem,
    );
  });
});
