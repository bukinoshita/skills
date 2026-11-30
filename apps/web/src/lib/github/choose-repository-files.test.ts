import { describe, expect, it } from "bun:test";
import { chooseRepositoryFiles } from "./choose-repository-files";

const file = (path: string, size = 1_000) => ({ path, size });

const paths = (files: ReturnType<typeof file>[]) =>
  chooseRepositoryFiles(files).map(({ path }) => path);

describe("chooseRepositoryFiles", () => {
  it("reads what describes the product first", () => {
    expect(
      paths([
        file("src/lib/format-date.ts"),
        file("src/app/layout.tsx"),
        file("src/app/globals.css"),
        file("src/server/create-user.ts"),
        file("emails/receipt.tsx"),
        file("src/app/page.tsx"),
        file("package.json"),
        file("README.md"),
      ]),
    ).toEqual([
      "README.md",
      "package.json",
      "src/app/page.tsx",
      "emails/receipt.tsx",
      "src/app/globals.css",
      "src/server/create-user.ts",
      "src/app/layout.tsx",
    ]);
  });

  it.each([
    ["an env file", ".env"],
    ["a local env file", "apps/web/.env.local"],
    ["a private key", "deploy/id_rsa"],
    ["a certificate key", "certs/server.pem"],
    ["a file named for secrets", "src/app/secrets/page.tsx"],
    ["a credentials file", "config/credentials.json"],
    ["a dependency", "node_modules/react/README.md"],
    ["a lockfile", "package-lock.json"],
    ["an image", "public/hero.png"],
  ])("never reads %s", (_, path) => {
    expect(paths([file(path)])).toEqual([]);
  });

  it("skips a file that is too large instead of cutting it", () => {
    expect(paths([file("README.md", 500_000), file("package.json")])).toEqual([
      "package.json",
    ]);
  });

  it("stops before the total is too much to send", () => {
    const pages = Array.from({ length: 30 }, (_, index) =>
      file(`docs/emails/${index}.md`, 20_000),
    );

    expect(chooseRepositoryFiles(pages)).toHaveLength(4);
  });
});
