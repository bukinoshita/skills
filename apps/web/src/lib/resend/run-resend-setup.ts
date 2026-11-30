import { fillPlaceholders } from "@skills/setup/fill-placeholders";
import type { ResendEntity, Setup } from "@skills/setup/parse-setup";
import { ensureResendAutomation } from "./ensure-resend-automation";
import { ensureResendEvent } from "./ensure-resend-event";
import { type Ensured, ensureResendTemplate } from "./ensure-resend-template";
import { escapeEmailText } from "./escape-email-text";
import { type ResendAccess, readResendRefusal } from "./fetch-resend";
import { fetchResendDomains } from "./fetch-resend-domains";
import { findSenderProblem } from "./find-sender-problem";
import type { ResendClient } from "./get-resend-client";

type Answers = Readonly<Record<string, string>>;

type Emails = Readonly<Record<string, string>>;

type Run = Readonly<{
  client: ResendClient;
  token: string;
  setup: Setup;
  answers: Answers;
  emails: Emails;
}>;

type Kind = ResendEntity["kind"];

type Template = Readonly<{ name: string; subject: string; html: string }>;

type Automation = Readonly<{
  name: string;
  trigger: string;
  delay?: string;
  send: string;
  from: string;
}>;

type Filled = Readonly<{
  templates: readonly Template[];
  automations: readonly Automation[];
}>;

type Failure = Readonly<{ subject: string; error: unknown }>;

export type CreatedEntity = Readonly<{
  kind: Kind;
  name: string;
  url: string;
  isNew: boolean;
}>;

export type ResendRun =
  | Readonly<{ status: "created"; entities: readonly CreatedEntity[] }>
  | Readonly<{ status: "refused"; problem: string }>
  | Readonly<{ status: "disconnected" }>
  | Readonly<{ status: "failed"; error: string }>;

const unauthorized = 401;

const isFailure = (made: CreatedEntity | Failure): made is Failure =>
  "error" in made;

const isCreated = (made: CreatedEntity | Failure): made is CreatedEntity =>
  !isFailure(made);

const fill = ({ resend }: Setup, answers: Answers, emails: Emails): Filled => ({
  templates: resend.flatMap((entity) => {
    if (entity.kind !== "template") {
      return [];
    }

    const email = emails[entity.html];

    if (email === undefined) {
      throw new Error(`the email ${entity.html} was not read`);
    }

    return [
      {
        name: entity.template,
        subject: fillPlaceholders(entity.subject, answers),
        html: fillPlaceholders(email, answers, escapeEmailText),
      },
    ];
  }),
  automations: resend.flatMap((entity) =>
    entity.kind === "automation"
      ? [
          {
            name: entity.automation,
            trigger: entity.trigger,
            delay: entity.delay,
            send: entity.send,
            from: fillPlaceholders(entity.from, answers),
          },
        ]
      : [],
  ),
});

const fail = ({ subject, error }: Failure): ResendRun => {
  const refusal = readResendRefusal(error);

  console.error("[run-resend-setup] failed", {
    subject,
    status: refusal?.status,
    detail: refusal?.detail,
    error: error instanceof Error ? error.message : error,
  });

  if (refusal?.status === unauthorized) {
    return { status: "disconnected" };
  }

  const reason =
    refusal?.detail && refusal.status < 500
      ? `resend said: ${refusal.detail}`
      : "try again.";

  return { status: "failed", error: `${subject} ${reason}` };
};

const create = async (
  kind: Kind,
  name: string,
  getUrl: (id: string) => string,
  ensure: () => Promise<Ensured>,
): Promise<CreatedEntity | Failure> => {
  try {
    const { id, isNew } = await ensure();

    return { kind, name, url: getUrl(id), isNew };
  } catch (error) {
    return { subject: `the ${kind} ${name} couldn't be created.`, error };
  }
};

const findProblem = async (
  access: ResendAccess,
  automations: readonly Automation[],
): Promise<string | undefined> => {
  if (automations.length === 0) {
    return undefined;
  }

  const domains = await fetchResendDomains(access);

  return automations
    .map(({ from }) => findSenderProblem(from, domains))
    .find(Boolean);
};

const sort = (
  { resend }: Setup,
  created: readonly CreatedEntity[],
): readonly CreatedEntity[] =>
  resend.flatMap((entity) => {
    const name =
      entity.kind === "template" ? entity.template : entity.automation;

    return created.filter(
      (each) => each.kind === entity.kind && each.name === name,
    );
  });

const createEntities = async (
  { url }: ResendClient,
  access: ResendAccess,
  { templates, automations }: Filled,
): Promise<readonly (CreatedEntity | Failure)[]> => {
  const madeTemplates = await Promise.all(
    templates.map((template) =>
      create(
        "template",
        template.name,
        (id) => `${url}/templates/${id}`,
        () => ensureResendTemplate(access, template),
      ),
    ),
  );

  if (madeTemplates.some(isFailure)) {
    return madeTemplates;
  }

  const madeAutomations = await Promise.all(
    automations.map(({ name, trigger, delay, send, from }) =>
      create(
        "automation",
        name,
        (id) => `${url}/automations/${id}/editor`,
        async () => {
          await ensureResendEvent(access, trigger);

          return ensureResendAutomation(access, {
            name,
            trigger,
            delay,
            template: send,
            from,
          });
        },
      ),
    ),
  );

  return [...madeTemplates, ...madeAutomations];
};

export const runResendSetup = async ({
  client,
  token,
  setup,
  answers,
  emails,
}: Run): Promise<ResendRun> => {
  const access = { apiUrl: client.apiUrl, token };

  try {
    const filled = fill(setup, answers, emails);
    const problem = await findProblem(access, filled.automations);

    if (problem) {
      return { status: "refused", problem };
    }

    const made = await createEntities(client, access, filled);
    const failure = made.find(isFailure);

    return failure
      ? fail(failure)
      : { status: "created", entities: sort(setup, made.filter(isCreated)) };
  } catch (error) {
    return fail({ subject: "the setup couldn't start.", error });
  }
};
