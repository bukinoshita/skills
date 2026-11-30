import { createHash } from "node:crypto";
import {
  type AgentRepository,
  describeAgentSetup,
} from "@/lib/agent-setup/describe-agent-setup";
import { needsRepository } from "@/lib/agent-setup/needs-repository";
import {
  refuseAgent,
  refuseUnconnected,
  respondToAgent,
} from "@/lib/agent-setup/respond-to-agent";
import { getGithubUrls } from "@/lib/github/get-github-urls";
import { isRepositoryName } from "@/lib/github/is-repository-name";
import { getResendUrls } from "@/lib/resend/get-resend-urls";
import { readEmails } from "@/lib/skills/read-emails";
import { readSetup } from "@/lib/skills/read-setup";

const readRepository = (request: Request): AgentRepository | undefined => {
  const name = new URL(request.url).searchParams.get("repository");

  return isRepositoryName(name)
    ? { name, url: `${getGithubUrls().url}/${name}` }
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

  const setupUrl = new URL("/", request.url).href;
  const repository = readRepository(request);

  if (needsRepository(reading.setup) && !repository) {
    return refuseUnconnected(setupUrl);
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
      setupUrl,
      emails: Object.fromEntries(
        Object.entries(emails).map(([file, source]) => [
          file,
          {
            url: new URL(`/agent/${skill}/${file}`, request.url).href,
            sha256: createHash("sha256").update(source).digest("hex"),
          },
        ]),
      ),
      repository,
    }),
  );
};
