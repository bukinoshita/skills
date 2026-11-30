import { join } from "node:path";

export type SkillFile = {
  readonly path: string;
  readonly contentType: string;
};

const contentTypes = [
  [".md", "text/markdown; charset=utf-8"],
  [".yaml", "application/yaml"],
  [".html", "text/html; charset=utf-8"],
] as const;

const getContentType = (pathname: string): string | undefined =>
  contentTypes.find(([extension]) => pathname.endsWith(extension))?.[1];

const decode = (pathname: string): string | undefined => {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return undefined;
  }
};

const isSafeSegment = (segment: string): boolean =>
  segment !== "" &&
  !segment.startsWith(".") &&
  !segment.includes("\\") &&
  !segment.includes("\0");

export const resolveSkillFile = (
  directory: string,
  url: string,
): SkillFile | undefined => {
  const pathname = decode(URL.parse(url)?.pathname ?? "") ?? "";
  const contentType = getContentType(pathname);

  if (!contentType) {
    return undefined;
  }

  const segments = pathname.slice(1).split("/");

  return segments.every(isSafeSegment)
    ? { path: join(directory, ...segments), contentType }
    : undefined;
};
