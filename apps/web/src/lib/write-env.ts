import { readFile, writeFile } from "node:fs/promises";

export const writeEnv = async (
  path: string,
  entries: Readonly<Record<string, string>>,
): Promise<void> => {
  const current = await readFile(path, "utf8").catch(() => "");
  const replaced = Object.keys(entries).map((key) => `${key}=`);
  const kept = current
    .split("\n")
    .filter(
      (line) =>
        line !== "" && !replaced.some((prefix) => line.startsWith(prefix)),
    );
  const added = Object.entries(entries).map(
    ([key, value]) => `${key}=${JSON.stringify(value)}`,
  );

  await writeFile(path, `${[...kept, ...added].join("\n")}\n`, { mode: 0o600 });
};
