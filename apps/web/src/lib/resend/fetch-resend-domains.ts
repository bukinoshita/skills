import { z } from "zod";
import { fetchResend, type ResendAccess } from "./fetch-resend";
import type { ResendDomain } from "./find-sender-problem";

const domainsSchema = z.object({
  data: z.array(
    z.object({
      name: z.string(),
      status: z.string(),
      capabilities: z.object({ sending: z.string().optional() }).optional(),
    }),
  ),
});

export const fetchResendDomains = async (
  access: ResendAccess,
): Promise<readonly ResendDomain[]> => {
  const { data } = await fetchResend({
    ...access,
    path: "/domains",
    schema: domainsSchema,
  });

  return data;
};
