import { createHash } from "node:crypto";
import {
  type AgentGithubApp,
  describeAgentSetup,
} from "@/lib/agent-setup/describe-agent-setup";
import { needsGithub } from "@/lib/agent-setup/needs-github";
import {
  refuseAgent,
  respondToAgent,
} from "@/lib/agent-setup/respond-to-agent";
import { getGithubApp } from "@/lib/github/get-github-app";
import { getResendUrls } from "@/lib/resend/get-resend-urls";
import { readEmails } from "@/lib/skills/read-emails";
import { readSetup } from "@/lib/skills/read-setup";

const readGithubApp = (): AgentGithubApp | undefined => {
  const app = getGithubApp();

  return app
    ? {
        url: app.url,
        apiUrl: app.apiUrl,
        slug: app.slug,
        clientId: app.clientId,
      }
    : undefined;
};

export const GET = async (
  request: Request,
  { params }: RouteContext<"/agent/[skill]">,
): Promise<Response> => {
  const { skill } = await params;
  const reading = await readSetup(skill);

  if (reading.status !== "read") {
    return refuseAgent(reading.status);
  }

  const github = readGithubApp();

  if (needsGithub(reading.setup) && !github) {
    console.error("[agent] the github app is not set", { skill });

    return refuseAgent("unconnected");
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
      github,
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
