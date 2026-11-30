import {
  refuseAgent,
  respondToAgent,
} from "@/lib/agent-setup/respond-to-agent";
import { listEmails } from "@/lib/skills/read-emails";
import { readSetup } from "@/lib/skills/read-setup";
import { readSkillFile } from "@/lib/skills/read-skill-file";

export const GET = async (
  _request: Request,
  { params }: RouteContext<"/agent/[skill]/[file]">,
): Promise<Response> => {
  const { skill, file } = await params;
  const reading = await readSetup(skill);

  if (reading.status !== "read") {
    return refuseAgent(reading.status);
  }

  if (!listEmails(reading.setup).includes(file)) {
    return refuseAgent("unavailable");
  }

  const email = await readSkillFile(skill, file);

  return email?.status === 200
    ? respondToAgent(email.body, "text/plain")
    : refuseAgent("unread");
};
