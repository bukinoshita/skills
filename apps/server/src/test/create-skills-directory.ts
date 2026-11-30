import { afterAll } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const createSkillsDirectory = async (
  files: Readonly<Record<string, string>>,
): Promise<string> => {
  const root = await mkdtemp(join(tmpdir(), "skills-"));
  const directory = join(root, "skills");

  afterAll(() => rm(root, { recursive: true, force: true }));

  await Promise.all(
    Object.entries(files).map(([path, content]) =>
      Bun.write(join(directory, path), content),
    ),
  );

  return directory;
};
