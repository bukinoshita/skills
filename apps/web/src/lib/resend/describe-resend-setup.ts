import type { Setup } from "@skills/setup/parse-setup";

export const eventSending = `How an application sends an event to Resend:
- With the resend package for Node.js, version 6.11.0 or later: await resend.events.send({ event: "<event>", email: "<the email of the user>" }). It returns { data, error } and does not throw. Older versions cannot send events.
- With any language: POST https://api.resend.com/events/send with the header "Authorization: Bearer <api key>" and the JSON body { "event": "<event>", "email": "<the email of the user>" }. It answers 202.
- Resend creates the contact from the email when the automation runs.

Rules for sending an event:
- Send it once, from the code path the task names, right after that code succeeds. Do not send it from other paths that touch the same data, such as sign in, profile updates, imports, seeds or tests.
- Sending it must never fail what the user was doing. Handle a failure the way the code around it handles a failure it can survive, and log it the way the project logs.
- Read the API key from the environment variable the project already uses for Resend, or from RESEND_API_KEY when it has none.`;

const describeTiming = (delay: string | undefined): string =>
  delay ? `${delay} after` : "when";

export const describeResendAutomations = ({
  resend,
}: Setup): readonly string[] =>
  resend.flatMap((entity) =>
    entity.kind === "automation"
      ? [
          `- The automation "${entity.automation}" sends the email template "${entity.send}" ${describeTiming(entity.delay)} the event "${entity.trigger}" is sent. It stays turned off until the owner turns it on.`,
        ]
      : [],
  );

export const describeResendSetup = (setup: Setup): string => {
  const automations = describeResendAutomations(setup);

  return automations.length > 0
    ? `This is already set up in Resend. Do not create or change it:\n${automations.join("\n")}\n\n${eventSending}`
    : "Nothing is set up in Resend.";
};
