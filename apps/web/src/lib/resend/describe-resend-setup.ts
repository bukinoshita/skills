import type { Setup } from "@skills/setup/parse-setup";

export const eventSending = `How an application sends an event to Resend:
- With the resend package for Node.js, version 6.11.0 or later: await resend.events.send({ event: "<event>", email: "<the email of the user>" }). It returns { data, error } and does not throw. Older versions cannot send events: with one, send the HTTP request.
- With any language: POST https://api.resend.com/events/send with the headers "Authorization: Bearer <api key>", "Content-Type: application/json" and "User-Agent: <the name of the app>", and the JSON body { "event": "<event>", "email": "<the email of the user>" }. It answers 202.
- Resend creates the contact from the email when the automation runs.

When the project does not use Resend yet, set it up in the same change:
- Send the HTTP request, so that the change adds no package.
- Read the API key from RESEND_API_KEY, the way the project reads its other secrets. Never write a key in the code. When the variable is not set, the app must still work: it skips the event and logs that.
- Say in the pull request that RESEND_API_KEY has to be set where the app runs, to an API key of the Resend account that has the automation.

Rules for sending an event:
- Send it once, from the code path the task names, right after that code succeeds. Do not send it from other paths that touch the same data, such as sign in, profile updates, imports, seeds or tests.
- Send it from code that runs on a server. An API key must never be in code that runs in a browser or on a device. If the project has no code on a server, do not make the change, and say why.
- Sending it must never fail what the user was doing. Handle a failure the way the code around it handles a failure it can survive, and log it the way the project logs.
- Wait for the answer of Resend for a few seconds at most, so that a slow answer does not hold the user up.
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
