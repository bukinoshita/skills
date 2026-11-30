import { resolveSkillFile } from "../lib/resolve-skill-file";

const notFound = (): Response =>
  Response.json({ error: "not_found" }, { status: 404 });

export const handleSkillFile = async (
  request: Pick<Request, "method" | "url">,
  directory: string,
): Promise<Response> => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return Response.json(
      { error: "method_not_allowed" },
      { status: 405, headers: { Allow: "GET, HEAD" } },
    );
  }

  const skillFile = resolveSkillFile(directory, request.url);

  if (!skillFile) {
    return notFound();
  }

  const file = Bun.file(skillFile.path);

  if (!(await file.exists())) {
    return notFound();
  }

  return new Response(await file.bytes(), {
    headers: { "Content-Type": skillFile.contentType },
  });
};
