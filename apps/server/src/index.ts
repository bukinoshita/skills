import { join } from "node:path";
import { handleError } from "./handlers/handle-error";
import { handleSkillFile } from "./handlers/handle-skill-file";

const directory = process.env.SKILLS_DIR || join(import.meta.dir, "../skills");

const server = Bun.serve({
  fetch: (request) => handleSkillFile(request, directory),
  error: handleError,
});

console.info("[server] listening", { url: server.url.href, directory });
