export type RepositoryFile = Readonly<{ path: string; size: number }>;

const maxFiles = 14;
const maxFileSize = 24_000;
const maxTotalSize = 90_000;

const readable =
  /\.(?:tsx?|jsx?|mjs|css|scss|mdx?|json|toml|ya?ml|html|vue|svelte|py|rb|go|php|erb)$/i;

// Never worth reading, and some of it must never leave the repository.
const skipped = [
  /(?:^|\/)(?:node_modules|dist|build|out|vendor|coverage|\.next|\.git)\//,
  /(?:^|\/)\.env/,
  /(?:^|\/)(?:id_rsa|id_ed25519)/,
  /\.(?:pem|key|p12|pfx|keystore)$/i,
  /(?:secret|credential|password|token)/i,
  /(?:^|\/)(?:package-lock\.json|bun\.lock|yarn\.lock|pnpm-lock\.yaml)$/,
  /\.min\.(?:js|css)$/,
  /\.(?:test|spec)\.[jt]sx?$/,
];

// What tells you about a product, its voice, its brand, and where a user is
// created. The first rule that matches a path decides its score.
const rules: ReadonlyArray<readonly [RegExp, number]> = [
  [/^readme(?:\.[a-z]+)?$/i, 100],
  [/^(?:package\.json|pyproject\.toml|gemfile|go\.mod|composer\.json)$/i, 90],
  [/(?:^|\/)(?:src\/)?(?:app|pages)\/(?:page|index)\.[a-z]+$/i, 85],
  [/e?mails?\//i, 75],
  [/(?:globals?\.css|tailwind\.config\.|theme\.|tokens|colors)/i, 70],
  [/(?:sign-?up|register|create-?user|onboard)/i, 65],
  [/(?:landing|marketing|hero|pricing|home)/i, 60],
  [/(?:^|\/)layout\.[jt]sx?$/, 50],
  [/auth/i, 40],
  [/^[^/]+\.mdx?$/i, 20],
];

const scoreOf = (path: string) =>
  rules.find(([pattern]) => pattern.test(path))?.[1] ?? 0;

// ponytail: a fixed ranking by path. Let the model pick from the file list
// when repositories turn up that this misreads.
export const chooseRepositoryFiles = (
  files: readonly RepositoryFile[],
): RepositoryFile[] => {
  const ranked = files
    .filter(
      ({ path, size }) =>
        size > 0 &&
        size <= maxFileSize &&
        readable.test(path) &&
        !skipped.some((pattern) => pattern.test(path)) &&
        scoreOf(path) > 0,
    )
    .toSorted(
      (a, b) =>
        scoreOf(b.path) - scoreOf(a.path) ||
        a.path.split("/").length - b.path.split("/").length ||
        a.path.localeCompare(b.path),
    );

  const chosen: RepositoryFile[] = [];
  let total = 0;

  for (const file of ranked) {
    if (chosen.length < maxFiles && total + file.size <= maxTotalSize) {
      chosen.push(file);
      total += file.size;
    }
  }

  return chosen;
};
