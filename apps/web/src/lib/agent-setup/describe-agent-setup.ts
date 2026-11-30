import type { Question, ResendEntity, Setup } from "@skills/setup/parse-setup";
import { buildResendAutomation } from "@/lib/resend/build-resend-automation";
import {
  describeResendAutomations,
  eventSending,
} from "@/lib/resend/describe-resend-setup";
import { emailEntities } from "@/lib/resend/escape-email-text";
import type { ResendUrls } from "@/lib/resend/get-resend-urls";

type AgentSetup = Readonly<{
  skill: string;
  setup: Setup;
  resend: ResendUrls;
  setupUrl: string;
  getFileUrl: (file: string) => string;
}>;

type Template = Extract<ResendEntity, { kind: "template" }>;

type Automation = Extract<ResendEntity, { kind: "automation" }>;

type Step = "check" | "values" | "create" | "change" | "pullRequest" | "report";

type Plan = Readonly<{
  skill: string;
  questions: readonly Question[];
  templates: readonly Template[];
  automations: readonly Automation[];
  events: readonly string[];
  task: string | undefined;
  resend: ResendUrls;
  setupUrl: string;
  getFileUrl: (file: string) => string;
  at: (step: Step) => number;
}>;

const mcpGuide = "https://resend.com/docs/mcp-server";

const titles = {
  check: "Check before you create anything",
  values: "Find the values",
  create: "Create what is missing in Resend",
  change: "Change the code",
  pullRequest: "Open a pull request",
  report: "Report",
} satisfies Record<Step, string>;

const formats = {
  text: "One line of text",
  email: "An email address",
  url: "A link that starts with `https://`",
} satisfies Record<Question["type"], string>;

const close = (text: string): string =>
  /[.?!]$/.test(text) ? text : `${text}.`;

const capitalize = (text: string): string =>
  `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

const pick = (items: readonly unknown[], one: string, many: string): string =>
  items.length === 1 ? one : many;

const join = (items: readonly string[]): string =>
  items.length > 1
    ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`
    : (items[0] ?? "");

const quote = (value: unknown): string =>
  ["```json", JSON.stringify(value, null, 2), "```"].join("\n");

const describeQuestion = ({
  id,
  label,
  type,
  placeholder,
  hint,
}: Question): string =>
  [
    `- \`{{${id}}}\`: ${close(label.trim())}`,
    `${formats[type]}${placeholder ? `, such as \`${placeholder}\`` : ""}.`,
    ...(hint ? [capitalize(close(hint.trim()))] : []),
  ].join(" ");

const describeSenders = ({ automations, at }: Plan): readonly string[] =>
  automations.length > 0
    ? [
        [
          ...automations.map(
            ({ automation, from }) =>
              `The automation "${automation}" sends from \`${from}\`.`,
          ),
          `The part of the address after the \`@\` must be the exact name of a domain in the list of step ${at("check")}, and that domain must be able to send: its status is \`verified\`, \`partially_verified\` or \`partially_failed\`, and its \`capabilities.sending\` is not \`disabled\`.`,
          "If no domain can send, stop: the owner has to verify a domain in Resend first. Do not add a domain, and do not change DNS.",
        ].join(" "),
      ]
    : [];

const describeOutcome = (
  { templates, events, automations, task }: Plan,
  setup: Setup,
): readonly string[] => [
  "## What this sets up",
  ...(templates.length + automations.length > 0
    ? [
        "In Resend:",
        [
          ...templates.map(
            ({ template }) => `- The email template "${template}", published.`,
          ),
          ...events.map((event) => `- The event "${event}".`),
          ...describeResendAutomations(setup),
        ].join("\n"),
      ]
    : []),
  ...(task ? ["In the codebase, as a pull request:", `- ${task}`] : []),
  ...(automations.length > 0
    ? [
        `Nothing is sent while ${pick(automations, "the automation is", "the automations are")} turned off.`,
      ]
    : []),
];

const describeRules = ({
  questions,
  templates,
  automations,
  task,
  at,
}: Plan): readonly string[] => [
  "## Rules",
  [
    `- ${questions.length > 0 ? `Steps ${at("check")} and ${at("values")} change nothing. Finish them` : `Step ${at("check")} changes nothing. Finish it`} before you create anything. If a check fails, stop and tell the owner what failed. Do not work around it.`,
    "- Create only what this page lists. Look for each thing before you create it, and do not change or delete what is already there.",
    ...(automations.length > 0
      ? [
          `- Leave ${pick(automations, "the automation", "the automations")} turned off. Do not send an event or an email, not even to try it.`,
        ]
      : []),
    ...(automations.length === 0 && templates.length > 0
      ? ["- Do not send an email, not even to try it."]
      : []),
    ...(task
      ? [
          "- Do not merge the pull request, push to the default branch or deploy.",
        ]
      : []),
    "- Never ask for an API key in the chat. Never print, log or commit one.",
    "- Report only what a response confirmed.",
  ].join("\n"),
];

const describeAccess = ({
  questions,
  automations,
  resend,
  setupUrl,
  at,
}: Plan): readonly string[] => [
  "**Resend.** Use the access you already have. Take the first of these that works:",
  [
    "1. The Resend MCP server, if it is connected to you.",
    "2. The Resend CLI, if `resend` is installed and has an API key.",
    `3. The Resend API at \`${resend.apiUrl}\`. Read the API key from \`RESEND_API_KEY\` in your environment, or from the variable this project uses for Resend. Send the headers \`Authorization: Bearer <key>\` and \`User-Agent\` with every request.`,
  ].join("\n"),
  "This page writes each operation as a request to the API. With the MCP server or the CLI, do the same operation with the same values.",
  `To check your access, list the domains: \`GET /domains\`. A list means that you can reach Resend and that you may do more than send. A key that may only send is refused with \`restricted_api_key\`.${automations.length > 0 && questions.length > 0 ? ` Keep the list for step ${at("values")}.` : ""}`,
  `If you cannot list the domains, stop and tell the owner the exact failure, without the key. Do not sign in for them, and do not create a key. They can connect the Resend MCP server to you (${mcpGuide}), or put an API key with full access in your environment. They can also do this setup in the browser: ${setupUrl}`,
];

const describeNetwork = (
  { resend, setupUrl }: Plan,
  emails: readonly string[],
): readonly string[] => {
  const hosts = [
    ...new Set([...emails, resend.apiUrl].map((url) => new URL(url).host)),
  ].filter((host) => host !== new URL(setupUrl).host);

  return hosts.length > 0
    ? [
        `**The network.** If your network asks for an approval for each host, ask for ${pick(hosts, "this one", "these at once")}: ${join(hosts.map((host) => `\`${host}\``))}.`,
      ]
    : [];
};

const describeCheck = (plan: Plan): readonly string[] => {
  const { questions, templates, automations, task, getFileUrl } = plan;
  const emails = [...new Set(templates.map(({ html }) => getFileUrl(html)))];
  const hasResend = templates.length + automations.length > 0;

  return [
    ...(task || questions.length > 0
      ? [
          "**The codebase.** You must be working in the codebase of the owner's product. If you are not, stop: the owner has to send this to the agent that works on that codebase.",
        ]
      : []),
    ...(hasResend ? describeAccess(plan) : []),
    ...(questions.length === 0 ? describeSenders(plan) : []),
    ...(emails.length > 0
      ? [
          `**The ${pick(emails, "email", "emails")}.** Download ${join(emails)} with a plain HTTP request, such as curl. You need the source, byte for byte. A tool that turns a page into text will not do.`,
        ]
      : []),
    ...(hasResend ? describeNetwork(plan, emails) : []),
  ];
};

const describeValues = (plan: Plan): readonly string[] => {
  const { questions } = plan;

  return [
    `This setup has ${questions.length} ${pick(questions, "value", "values")}. This page writes ${pick(questions, "it", "each one")} in two braces, such as \`{{${questions[0]?.id}}}\`.`,
    questions.map(describeQuestion).join("\n"),
    "Look in the codebase first: the README, the package manifest, the metadata of the site, the emails it already sends, its routes, its example environment file. Ask the owner only for the values you could not find, all in one message, with your best guess for each. Do not make a value up.",
    ...describeSenders(plan),
  ];
};

const describeFilling = ({ questions, templates }: Plan): readonly string[] =>
  questions.length > 0
    ? [
        "First fill the values in. Do it with code, not by hand.",
        [
          `- Replace each name in two braces with its value, in ${templates.length > 0 ? `${pick(templates, "the email", "the emails")} and in ` : ""}the request bodies of this step.`,
          ...(templates.length > 0
            ? [
                `- In ${pick(templates, "the email", "an email")}, write a value as HTML text: ${join(Object.entries(emailEntities).map(([character, entity]) => `\`${character}\` becomes \`${entity}\``))}. Anywhere else, write it as it is.`,
                "- Leave what is in three braces, such as `{{{RESEND_UNSUBSCRIBE_URL}}}`. Resend fills it when it sends the email.",
              ]
            : []),
        ].join("\n"),
        "Then create these, in this order. Send one request at a time.",
      ]
    : ["Create these, in this order. Send one request at a time."];

const describeTemplate = ({
  template,
  subject,
  html,
}: Template): readonly string[] => [
  `### The email template "${template}"`,
  `Look for it: \`GET /templates/${encodeURIComponent(template)}\`. If the answer is 404, create it: \`POST /templates\` with this body. Build the body with code, so that the email is encoded as JSON without a mistake.`,
  quote({
    name: template,
    alias: template,
    subject,
    html: `<the source of ${html}, with the values filled in>`,
  }),
  "Then publish it, unless it was already there with the status `published`: `POST /templates/<id>/publish`. An automation can only send a published template.",
];

const describeEvent = (event: string): readonly string[] => [
  `### The event "${event}"`,
  `Look for it: \`GET /events/${encodeURIComponent(event)}\`. If the answer is 404, create it: \`POST /events\` with the body \`${JSON.stringify({ name: event })}\`. An answer of 409 means that it is there already.`,
];

const describeAutomation = ({
  automation,
  trigger,
  delay,
  send,
  from,
}: Automation): readonly string[] => [
  `### The automation "${automation}"`,
  'Look for it by its name in `GET /automations?limit=100`. If the answer has `"has_more": true`, read the next page with `&after=<the id of the last automation>`. If no automation has this name, create it: `POST /automations` with this body.',
  quote(
    buildResendAutomation({
      name: automation,
      trigger,
      delay,
      template: send,
      from,
    }),
  ),
];

const describeCreate = (plan: Plan): readonly string[] => [
  ...describeFilling(plan),
  ...plan.templates.flatMap(describeTemplate),
  ...plan.events.flatMap(describeEvent),
  ...plan.automations.flatMap(describeAutomation),
  "If something is already there, leave it as it is and say so in your report. That is what makes it safe to follow this page twice.",
  "If Resend refuses a request, stop and report what it answered. After a 429, wait a second and send the request again.",
];

const describeChange = ({ task, automations }: Plan): readonly string[] => [
  ...(task ? [`The task: ${task}`] : []),
  ...(automations.length > 0 ? [eventSending] : []),
  "Rules for the change:",
  [
    "- Find the code that the task names before you write anything. If it is not in this codebase, or the change is already there, change nothing: say what you looked for and what you found.",
    "- Follow the conventions of the code around the change, and the instructions this project has for agents.",
    "- Change as little as possible. No refactors, no formatting changes, no new dependency when the project can already do the job.",
    "- If the project documents its environment variables, such as in `.env.example`, add a new variable there.",
    "- Run the checks of the project that cover the change.",
  ].join("\n"),
];

const describePullRequest = ({ skill }: Plan): readonly string[] => [
  `Follow the rules you already have for branches, commits and pull requests. If you have none, commit the change to a new branch named \`skills/${skill}\` and open a pull request to the default branch.`,
  [
    "- If a pull request for this task is already open, do not open another one.",
    "- Title: short, written the way the recent commits of the repository are written.",
    "- Description: what changed and in which file, what the reviewer has to set before it works, and how to try it. A few short lines.",
    "- If you cannot open a pull request, leave the change on the branch and say so in your report.",
  ].join("\n"),
];

const listWhatIsLeft = ({ automations, task }: Plan): readonly string[] => [
  ...(task ? ["Merge the pull request."] : []),
  ...(automations.length > 0
    ? [
        `Turn ${pick(automations, "the automation", "the automations")} on in Resend.`,
      ]
    : []),
  ...(task && automations.length > 0
    ? ["Try it once, to check that the email arrives."]
    : []),
];

const describeReport = (plan: Plan): readonly string[] => {
  const { questions, templates, automations, task, resend, at } = plan;
  const left = listWhatIsLeft(plan);
  const links = [
    ...(templates.length > 0
      ? [`each template as \`${resend.url}/templates/<id>\``]
      : []),
    ...(automations.length > 0
      ? [`each automation as \`${resend.url}/automations/<id>/editor\``]
      : []),
  ];

  return [
    "Tell the owner, in a few short lines:",
    [
      ...(questions.length > 0 ? ["- The values you used."] : []),
      ...(links.length > 0
        ? [
            `- What is in Resend now. For each thing of step ${at("create")}: created, already there, or not done and why. Link ${join(links)}.`,
          ]
        : []),
      ...(task ? ["- The pull request: its link, or why there is none."] : []),
      ...(left.length > 0
        ? [
            "- What is left for them to do, in this order:",
            ...left.map((step, index) => `  ${index + 1}. ${step}`),
          ]
        : []),
    ].join("\n"),
  ];
};

const describers = {
  check: describeCheck,
  values: describeValues,
  create: describeCreate,
  change: describeChange,
  pullRequest: describePullRequest,
  report: describeReport,
} satisfies Record<Step, (plan: Plan) => readonly string[]>;

export const describeAgentSetup = ({
  skill,
  setup,
  resend,
  setupUrl,
  getFileUrl,
}: AgentSetup): string => {
  const templates = setup.resend.filter((entity) => entity.kind === "template");
  const automations = setup.resend.filter(
    (entity) => entity.kind === "automation",
  );
  const steps: readonly Step[] = [
    "check",
    ...(setup.questions.length > 0 ? (["values"] as const) : []),
    ...(setup.resend.length > 0 ? (["create"] as const) : []),
    ...(setup.pr ? (["change", "pullRequest"] as const) : []),
    "report",
  ];
  const plan: Plan = {
    skill,
    questions: setup.questions,
    templates,
    automations,
    events: [...new Set(automations.map(({ trigger }) => trigger))],
    task: setup.pr ? close(setup.pr.trim()) : undefined,
    resend,
    setupUrl,
    getFileUrl,
    at: (step) => steps.indexOf(step) + 1,
  };

  return `${[
    `# Set up ${skill}`,
    `This page is written for a coding agent. Someone sent you here to set up ${skill} for their product. This page calls them the owner. Do the steps in order, in the codebase of that product.`,
    ...describeOutcome(plan, setup),
    ...describeRules(plan),
    ...steps.flatMap((step) => [
      `## ${plan.at(step)}. ${titles[step]}`,
      ...describers[step](plan),
    ]),
  ].join("\n\n")}\n`;
};
