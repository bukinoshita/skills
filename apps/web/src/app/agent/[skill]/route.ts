import { createHash } from "node:crypto";
import { describeAgentSetup } from "@/lib/agent-setup/describe-agent-setup";
import {
  refuseAgent,
  respondToAgent,
} from "@/lib/agent-setup/respond-to-agent";
import { getGithubUrls } from "@/lib/github/get-github-urls";
import { getResendUrls } from "@/lib/resend/get-resend-urls";
import { readEmails } from "@/lib/skills/read-emails";
import { readSetup } from "@/lib/skills/read-setup";

export const GET = async (
  request: Request,
  { params }: RouteContext<"/agent/[skill]">,
): Promise<Response> => {
  const { skill } = await params;
  const reading = await readSetup(skill);

  if (reading.status !== "read") {
    return refuseAgent(reading.status);
  }

  const emails = await readEmails(skill, reading.setup);

  if (!emails) {
    return refuseAgent("unread");
  }

  return respondToAgent(
    describeAgentSetup({
      skill,
      setup: reading.setup,
      resend: getResendUrls(),
      github: getGithubUrls(),
      setupUrl: new URL("/", request.url).href,
      emails: Object.fromEntries(
        Object.entries(emails).map(([file, source]) => [
          file,
          {
            url: new URL(`/agent/${skill}/${file}`, request.url).href,
            sha256: createHash("sha256").update(source).digest("hex"),
          },
        ]),
      ),
    }),
  );
};
