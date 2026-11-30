import { z } from "zod";
import {
  fetchResend,
  findResend,
  type ResendAccess,
  readResendRefusal,
} from "./fetch-resend";

const eventSchema = z.object({ id: z.string().min(1) });

const alreadyThere = 409;

export const ensureResendEvent = async (
  access: ResendAccess,
  name: string,
): Promise<void> => {
  const found = await findResend({
    ...access,
    path: `/events/${encodeURIComponent(name)}`,
    schema: eventSchema,
  });

  if (found) {
    return;
  }

  try {
    await fetchResend({
      ...access,
      method: "POST",
      path: "/events",
      body: { name },
      schema: eventSchema,
    });
  } catch (error) {
    if (readResendRefusal(error)?.status !== alreadyThere) {
      throw error;
    }
  }
};
