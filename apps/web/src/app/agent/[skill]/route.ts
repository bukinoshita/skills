import { describeAgentSetup } from "@/lib/agent-setup/describe-agent-setup";
import { getResendUrls } from "@/lib/resend/get-resend-urls";
import { readSetup } from "@/lib/skills/read-setup";
import { getSkillFileUrl } from "@/lib/skills/read-skill-file";

const unavailable =
  "This link has no setup for an agent. Do not guess the steps. Stop, and tell the person who sent you here that the link did not work.\n";

const unread =
  "The setup could not be read just now. Fetch this link again in a moment. If it keeps failing, do not guess the steps. Stop, and tell the person who sent you here.\n";

const respond = (body: string, status = 200): Response =>
  new Response(body, {
    status,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  });

export const GET = async (
  request: Request,
  { params }: RouteContext<"/agent/[skill]">,
): Promise<Response> => {
  const { skill } = await params;
  const reading = await readSetup(skill);

  if (reading.status !== "read") {
    return reading.status === "unavailable"
      ? respond(unavailable, 404)
      : respond(unread, 503);
  }

  return respond(
    describeAgentSetup({
      skill,
      setup: reading.setup,
      resend: getResendUrls(),
      setupUrl: new URL("/", request.url).href,
      getFileUrl: (file) => getSkillFileUrl(skill, file),
    }),
  );
};
