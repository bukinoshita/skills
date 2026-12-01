import type { Question, ResendEntity, Setup } from "@skills/setup/parse-setup";
import { buildRules, libraryCode } from "@/lib/agent/missing-code";
import type { GithubApp } from "@/lib/github/get-github-app";
import { buildResendAutomation } from "@/lib/resend/build-resend-automation";
import {
  describeResendAutomations,
  eventSending,
} from "@/lib/resend/describe-resend-setup";
import { emailEntities } from "@/lib/resend/escape-email-text";
import { sendingStatuses } from "@/lib/resend/find-sender-problem";
import type { ResendUrls } from "@/lib/resend/get-resend-urls";
import { listEmails } from "@/lib/skills/read-emails";
import { needsGithub } from "./needs-github";

export type AgentEmail = Readonly<{ url: string; sha256: string }>;

// What an agent may know of the GitHub app: never its secret.
export type AgentGithubApp = Pick<
  GithubApp,
  "url" | "apiUrl" | "slug" | "clientId"
>;

type AgentSetup = Readonly<{
  skill: string;
  setup: Setup;
  resend: ResendUrls;
  github?: AgentGithubApp;
  setupUrl: string;
  emails: Readonly<Record<string, AgentEmail>>;
}>;

type Template = Extract<ResendEntity, { kind: "template" }>;

type Automation = Extract<ResendEntity, { kind: "automation" }>;

type Step =
  | "connect"
  | "check"
  | "values"
  | "create"
  | "change"
  | "pullRequest"
  | "report";

type Plan = Readonly<{
  skill: string;
  questions: readonly Question[];
  templates: readonly Template[];
  automations: readonly Automation[];
  events: readonly string[];
  emails: readonly AgentEmail[];
  task: string | undefined;
  usesResend: boolean;
  usesGithub: boolean;
  resend: ResendUrls;
  github: AgentGithubApp | undefined;
  setupUrl: string;
  at: (step: Step) => number;
}>;

type Uses = Pick<Plan, "usesResend" | "usesGithub">;

const mcpGuide = "https://resend.com/docs/mcp-server";

const mcpServer = "https://mcp.resend.com/mcp";

const deviceGrant = "urn:ietf:params:oauth:grant-type:device_code";

const titles = {
  check: "Check before you create anything",
  values: "Find the values",
  create: "Create what is missing in Resend",
  change: "Change the code",
  pullRequest: "Open a pull request",
  report: "Report",
} satisfies Record<Exclude<Step, "connect">, string>;

const formats = {
  text: "One line of text",
  email: "An email address",
  url: "A link that starts with `https://`",
} satisfies Record<Question["type"], string>;

const close = (text: string): string =>
  /[.?!]$/.test(text) ? text : `${text}.`;

const pick = (items: readonly unknown[], one: string, many: string): string =>
  items.length === 1 ? one : many;

const join = (items: readonly string[], word = "and"): string =>
  items.length > 1
    ? `${items.slice(0, -1).join(", ")} ${word} ${items.at(-1)}`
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
    ...(hint
      ? [`In the browser, the owner is told: "${close(hint.trim())}"`]
      : []),
  ].join(" ");

const describeSenders = ({
  questions,
  automations,
  at,
}: Plan): readonly string[] =>
  automations.length > 0
    ? [
        [
          ...automations.map(
            ({ automation, from }) =>
              `The automation "${automation}" sends from \`${from}\`.`,
          ),
          `The part of ${pick(automations, "its address", "each address")} after the \`@\` must be the exact name of a domain that can send${questions.length > 0 ? ` (step ${at("check")})` : ""}.`,
          `If ${questions.length > 0 ? "the address this codebase sends from is on another domain" : "it is not"}, stop and tell the owner. The access you have may be for another Resend account than theirs: say so.`,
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
  ...(task
    ? ["In the code of their app, on GitHub, as a pull request:", `- ${task}`]
    : []),
  ...(automations.length > 0
    ? [
        `No email is sent while ${pick(automations, "the automation is turned off: it ignores the event", "the automations are turned off: they ignore the event")}.`,
      ]
    : []),
];

const describeQuiet = ({ usesResend, usesGithub }: Uses): string =>
  join([
    ...(usesResend ? ["create nothing in Resend"] : []),
    ...(usesGithub ? ["change nothing in the repository"] : []),
  ]);

const describeRules = ({
  questions,
  templates,
  automations,
  task,
  usesResend,
  usesGithub,
  at,
}: Plan): readonly string[] => [
  "## Rules",
  [
    `- Steps ${at("connect")} ${questions.length > 0 ? `to ${at("values")}` : `and ${at("check")}`} ${describeQuiet({ usesResend, usesGithub })}. Finish them first. If a check fails, stop right there: do not go on to the next check or step, and do not work around it.`,
    `- Create only what this page lists. Look for each thing before you create it. Do not change or delete what is already there${templates.length > 0 ? `, with one exception: step ${at("create")} publishes a template that was left as a draft` : ""}.`,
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
    "- Never ask for an API key, a token or a password in the chat. Never print, log or commit one.",
    "- Report only what a response confirmed.",
  ].join("\n"),
];

const describeGithub = ({
  task,
  github,
  setupUrl,
  at,
}: Plan): readonly string[] => {
  if (!github) {
    return [];
  }

  const { url, apiUrl, slug, clientId } = github;

  return [
    `**GitHub.** The code of the owner's app is in a repository on GitHub. You reach it through \`${slug}\`, the GitHub app of this setup. The owner signs in to it and chooses the repository, and the app lets you ${task ? "read that repository, push a branch to it and open a pull request in it" : `read that repository: the values of step ${at("values")} come from it`}. Use no other access to GitHub for this setup, even when you have one.`,
    "First sign the owner in. You start it, and they approve it:",
    [
      `1. \`POST ${url}/login/device/code\` with the form field \`client_id=${clientId}\` and the header \`Accept: application/json\`. The answer has a \`device_code\`, a \`user_code\`, a \`verification_uri\`, an \`interval\` and \`expires_in\`. Keep the \`device_code\` to yourself.`,
      `2. Ask the owner to open the \`verification_uri\` and to enter the \`user_code\` there. GitHub then asks them to authorize \`${slug}\`. The code is not a secret, and it is good for \`expires_in\` seconds.`,
      `3. \`POST ${url}/login/oauth/access_token\` with the form fields \`client_id=${clientId}\`, \`device_code=<the device_code>\` and \`grant_type=${deviceGrant}\`, and the same header. Send it when the owner says that it is done, or every \`interval\` seconds while you wait for them. The answer has the \`access_token\` of the owner for the app. Write that answer to a file that only you can read, without showing it.`,
    ].join("\n"),
    "An `error` in an answer says what happened:",
    [
      "- `authorization_pending`: the owner has not entered the code yet. Ask them.",
      "- `slow_down`: you asked too soon. Wait 5 seconds more between two requests.",
      "- `expired_token`: the code is too old. Start again at 1.",
      "- `access_denied`: the owner refused. Stop.",
      `- \`device_flow_disabled\`: the app does not let an agent sign in yet. Stop, and tell the owner: the people who run ${setupUrl} have to turn on "Enable Device Flow" in the settings of the GitHub app.`,
      "- Any other one: stop, and tell the owner the error as GitHub wrote it.",
    ].join("\n"),
    "The token is a secret, and so is the rest of that file. Keep the file outside the repository, and delete it when the setup is done or when you stop. Never show the token, and never write it in the chat, in a commit, in a log or in the address of a git remote. It stops working after some hours: if GitHub answers 401 by then, sign in again.",
    "Read the token inside the commands that use it:",
    [
      "- The API of GitHub takes it in the header `Authorization: Bearer <token>`.",
      "- Git takes it from a credential helper, as the password of the user `x-access-token`. Git may already have another helper, such as the one of `gh`, and that one would answer first. Set an empty `credential.helper` before yours in the same command: it drops the others.",
    ].join("\n"),
    "Then list the repositories that the owner gave the app:",
    [
      `- \`GET ${apiUrl}/user/installations\` lists the accounts where the app is installed.`,
      `- For each one, \`GET ${apiUrl}/user/installations/<id>/repositories?per_page=100\` lists its repositories. Read the next page while a page is full.`,
    ].join("\n"),
    `If the list is empty, or the owner says that their repository is not in it, the app is not installed on that repository. Ask the owner to add it at ${url}/apps/${slug}/installations/new, wait for them, then list again.`,
    "Then ask the owner which repository to use, and show them the list. If you have a reason to think that it is one of them, say which. Do not choose for them, not even when the list has one repository or when you are in a checkout of one, and do not go on before they answer. Only when they already named a repository of the list is it that one.",
    "Then get to the code:",
    [
      "- If you are in a checkout of the repository that the owner chose, work there.",
      `- If you are not, clone it from \`${url}/<owner>/<name>.git\` and work in the clone. Put the clone in a new folder that the owner can find again: beside the project you are in, or inside the folder you are in when it is not a project. Never put it inside another project or in a temporary folder. If a checkout of the repository is already in that place, work in it and do not clone again. Cloning changes nothing on GitHub.`,
    ].join("\n"),
    "The folder you were started in is not the codebase, unless it is a checkout of that repository. When it is not, its files stay as they are, whatever they hold: do not use them for this setup, and do not change them.",
    `If GitHub refuses the sign-in or the repository, even with the owner, stop. Tell them the exact failure, without the token. Do not work in another codebase instead. They can also do the whole setup in the browser, without you: ${setupUrl}`,
  ];
};

const describeAccess = ({
  usesResend,
  usesGithub,
  resend,
  setupUrl,
}: Plan): readonly string[] => {
  if (!usesResend) {
    return [];
  }

  const { host } = new URL(resend.apiUrl);
  const project = usesGithub
    ? "your checkout of the repository"
    : "the project";
  const envFile = `${project}, such as \`.env.local\`.${usesGithub ? " Do not take a key from another project, even the one you were started in: it may be for another Resend account." : ""}`;

  return [
    "**Resend.** Use the access you already have to the Resend account of the owner. Take the first of these that you have:",
    [
      "1. The Resend MCP server, if it is connected to you.",
      "2. The Resend CLI, if `resend` is installed and has an API key.",
      `3. The Resend API at \`${resend.apiUrl}\`, with an API key. Look for \`RESEND_API_KEY\` in your environment, then in the local env file of ${envFile} Read the key inside the command that sends a request, so that it is never shown and does not stay in your shell. Do not open the file and do not print the key: it would end up in the chat.`,
    ].join("\n"),
    `If you have none of them, connect the Resend MCP server yourself. It is at \`${mcpServer}\`, and ${mcpGuide} says how to add it where you run. It signs in in the browser of the owner, without a key: ask them to approve it. If the place you run in cannot add an MCP server, ask the owner for an API key with full access instead: they put it in your environment or in the local env file of ${project}, never in the chat.`,
    `This page writes each operation as a request to the API. With the MCP server or the CLI, do the same operation with the same values. With the API, send \`Authorization: Bearer <key>\` with every request, and a \`User-Agent\` header: Resend refuses a request without one. Send each body as JSON, with \`Content-Type: application/json\`.${host === new URL(setupUrl).host ? "" : ` If your network asks for an approval for each host, ask for \`${host}\` now.`}`,
    "To check your access, list the domains: `GET /domains`. Without a limit, it answers with all of them. A list means that you can reach Resend and that you may do more than send. A key that may only send is refused with `restricted_api_key`.",
    `If you cannot list the domains, the access is missing or is not enough: get it, as above. If you still cannot, even with the owner, stop. Tell them the exact failure, without the key. They can also do the whole setup in the browser, without you: ${setupUrl}`,
  ];
};

const describeConnect = (plan: Plan): readonly string[] => {
  const { usesResend, usesGithub } = plan;
  const accounts =
    usesGithub && usesResend
      ? "the owner's GitHub and to their Resend account"
      : usesGithub
        ? "the owner's GitHub"
        : "the Resend account of the owner";

  return [
    `This setup is done with your access to ${accounts}. Getting that access is your job, and it comes first.`,
    [
      ...(usesGithub
        ? [
            "- GitHub goes through the GitHub app of this setup. You start its sign-in, and the owner approves it and chooses the repository.",
          ]
        : []),
      ...(usesResend
        ? [
            "- Resend goes through the access you already have. When you have none, you connect the Resend MCP server.",
          ]
        : []),
      "- Ask the owner only for what you cannot do without them. When you need several things from them at the same moment, ask for all of them in one message. Tell them exactly what to do, wait for them, then go on: needing them here is not a failed check.",
      "- Never ask for a password, a key or a token in the chat, and never create an API key.",
    ].join("\n"),
    ...describeGithub(plan),
    ...describeAccess(plan),
  ];
};

const describeDomains = (plan: Plan): readonly string[] => {
  const { questions, automations, at } = plan;

  return [
    ...(automations.length > 0
      ? [
          `**The domains.** A domain can send when its status is ${join(
            sendingStatuses.map((status) => `\`${status}\``),
            "or",
          )}, and its \`capabilities.sending\` is not \`disabled\`. If no domain in the list of step ${at("connect")} can send, stop: the owner has to verify a domain in Resend first. Do not add or verify a domain, and do not change DNS.`,
        ]
      : []),
    ...(questions.length === 0 ? describeSenders(plan) : []),
  ];
};

const describeEmails = ({ emails }: Plan): readonly string[] =>
  emails.length > 0
    ? [
        `**The ${pick(emails, "email", "emails")}.** Download ${pick(emails, "it", "each one")} with a plain HTTP request, such as curl. ${pick(emails, "It is the source of the email", "Each one is the source of an email")}, with the values still in braces. You need it byte for byte: a tool that turns a page into text will not do.`,
        emails
          .map(({ url, sha256 }) => `- ${url} has the SHA-256 \`${sha256}\`.`)
          .join("\n"),
        "If your download has another SHA-256, download it again. If it still differs, stop.",
      ]
    : [];

const describeCheck = (plan: Plan): readonly string[] => {
  const { questions, automations, task, at } = plan;
  const again = `go back to the list of step ${at("connect")} with their answer`;

  return [
    ...(task
      ? [
          `**The codebase.** The task of step ${at("change")} is: ${task}`,
          `The repository of step ${at("connect")} must be the codebase of the app that the task is about. The change is made there and nowhere else, and so is whatever the task says to build. A library, a command line tool, documentation, an empty repository or the code of the tool that serves this page is not that app, even though the owner chose it. If it is not that app, tell the owner what it is, ask them which repository holds the app, and ${again}. If you cannot tell, ask the owner, and do not go on before they answer.`,
          `In that codebase, look for the code that the task names, and change nothing yet. ${libraryCode} If the code is not there and the task does not say to build it, tell the owner, ask them which repository holds it, and ${again}. If the task says to build it, go on: step ${at("change")} builds it.`,
          ...(automations.length > 0
            ? [
                `Look as well for code that runs on a server in that codebase. Step ${at("change")} sends the event from there, with an API key that must never be in a browser or on a device. If the codebase has no code on a server, stop: the event has nowhere safe to be sent from, and a server is the owner's to add.`,
              ]
            : []),
        ]
      : []),
    ...(!task && questions.length > 0
      ? [
          `**The codebase.** The repository of step ${at("connect")} must be the codebase of the owner's product: the values of step ${at("values")} come from it. If it is not, tell the owner what it is, ask them which repository holds their product, and ${again}.`,
        ]
      : []),
    ...describeDomains(plan),
    ...describeEmails(plan),
  ];
};

const describeValues = (plan: Plan): readonly string[] => {
  const { questions } = plan;

  return [
    `This setup has ${questions.length} ${pick(questions, "value", "values")}. This page writes ${pick(questions, "it", "each one")} in two braces, such as \`{{${questions[0]?.id}}}\`.`,
    questions.map(describeQuestion).join("\n"),
    "Look in the codebase first: the README, the package manifest, the metadata of the site, the emails it already sends, its routes, its example environment file. People read these values in an email: write a name the way the product writes it.",
    "If you could not find a value, ask the owner for it: all the missing ones in one message. You may suggest a value, but do not use it before they agree. Do not make a value up, and do not go on before they answer.",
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
                "- Leave what is in three braces, such as `{{{RESEND_UNSUBSCRIBE_URL}}}`: Resend fills it when it sends the email. Make sure that your pattern for two braces does not match inside three.",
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
  `Look for it by its alias: \`GET /templates/${encodeURIComponent(template)}\`. If the answer is 404, create it: \`POST /templates\` with this body. Build the body with code, so that the email is encoded as JSON without a mistake.`,
  quote({
    name: template,
    alias: template,
    subject,
    html: `<the source of ${html}, with the values filled in>`,
  }),
  "Then publish it: `POST /templates/<id>/publish`, with the `id` of the template and no body. Skip this only when it was already there with the status `published`. Publishing sends nothing: it lets an automation use the template.",
];

const describeEvent = (event: string): readonly string[] => [
  `### The event "${event}"`,
  `Look for it: \`GET /events/${encodeURIComponent(event)}\`. If the answer is 404, create it: \`POST /events\` with the body \`${JSON.stringify({ name: event })}\`. An answer of 409 means that it is there already. This only gives the event its name: it sends nothing.`,
];

const describeAutomation = ({
  automation,
  trigger,
  delay,
  send,
  from,
}: Automation): readonly string[] => [
  `### The automation "${automation}"`,
  `Look for it in \`GET /automations?limit=100\`: its \`name\` is exactly \`${automation}\`. If the answer has \`"has_more": true\`, read the next page with \`&after=<the id of the last automation>\`. If it is not there, create it: \`POST /automations\` with this body. The \`id\` of the template in it is the alias of the template: send it as it is.`,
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

const describeReading = ({
  templates,
  automations,
  task,
}: Plan): readonly string[] => {
  const readings = [
    ...(templates.length > 0
      ? [
          `${pick(templates, "the template has", "each template has")} the status \`published\` in \`GET /templates/<alias>\``,
        ]
      : []),
    ...(automations.length > 0
      ? [
          `${pick(automations, "the automation has", "each automation has")} the status \`disabled\` in \`GET /automations/<id>\``,
        ]
      : []),
  ];

  return [
    `Then read back what you created: ${join(readings)}.`,
    `If something was already there, leave it as it is: this is what makes it safe to follow this page twice. Read it the same way, and say in your report whether it differs from what you would have created. The owner has to look at what differs${automations.length > 0 ? ` before they turn ${pick(automations, "the automation", "the automations")} on` : ""}.`,
    ...(automations.length > 0
      ? [
          `If an automation was already there and is turned on, leave it on and say so first in your report${task ? " and in the description of the pull request: the emails start when the change is merged" : ""}.`,
        ]
      : []),
    "If Resend refuses a request, stop and report what it answered. After a 429, wait for the time in its `retry-after` header, or a second, and send the request again.",
  ];
};

const describeCreate = (plan: Plan): readonly string[] => [
  ...describeFilling(plan),
  ...plan.templates.flatMap(describeTemplate),
  ...plan.events.flatMap(describeEvent),
  ...plan.automations.flatMap(describeAutomation),
  ...describeReading(plan),
];

const describeChange = ({ task, automations }: Plan): readonly string[] => [
  ...(task ? [`The task: ${task}`] : []),
  `If the code that the task names is not there, and the task says to build it, build it first:\n${buildRules}`,
  ...(automations.length > 0 ? [eventSending] : []),
  "Rules for the change:",
  [
    "- If the change is already there, change nothing and say so.",
    "- Follow the conventions of the code around the change, and the instructions this project has for agents.",
    "- Change as little as the task allows. No refactors, no formatting changes, no new dependency when the project can already do the job.",
    "- If the change needs a new environment variable and the project documents its variables, such as in `.env.example`, add it there.",
    `- Run the checks of the project that cover the change.${automations.length > 0 ? " Make sure first that they do not reach Resend: where a test runs the changed code, replace the network in it, with the tools the tests already use." : ""}`,
  ].join("\n"),
];

const describePullRequest = ({
  skill,
  github,
  at,
}: Plan): readonly string[] => [
  `Follow the rules you already have for branches, commits and pull requests. If you have none, commit the change to a new branch named \`skills/${skill}\` and open a pull request to the default branch.`,
  ...(github
    ? [
        `Push the branch to \`${github.url}/<owner>/<name>.git\` and open the pull request, both with the token of step ${at("connect")}: \`POST ${github.apiUrl}/repos/<owner>/<name>/pulls\` with a \`title\`, the \`head\` branch, the \`base\` branch and a \`body\` opens it.`,
      ]
    : []),
  [
    "- If a pull request for this task is already open, do not open another one.",
    "- Title: short, written the way the recent commits of the repository are written.",
    "- Description: what changed and in which file, what the reviewer has to set before it works, and how to try it. If you built something that was not there, say that first. A few short lines.",
    "- If you cannot open a pull request, leave the change on the branch, pushed when you can, and give the title and the description in your report.",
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
  const { questions, templates, automations, task, usesGithub, resend, at } =
    plan;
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
    ...(usesGithub
      ? [
          "Delete the file of the GitHub token first, if it is still there: nothing needs it anymore.",
        ]
      : []),
    "Tell the owner, briefly:",
    [
      ...(questions.length > 0 ? ["- The values you used."] : []),
      ...(usesGithub
        ? [
            "- The repository that the owner chose, and where you worked: the checkout you were in, or a new clone and its folder.",
          ]
        : []),
      ...(links.length > 0
        ? [
            "- The access to Resend you used: the MCP server, the CLI, or the name of the variable and where you found it. Never the key.",
            `- What is in Resend now. For each thing of step ${at("create")}: created, already there, or not done and why. Link ${join(links)}.`,
          ]
        : []),
      ...(task
        ? [
            "- The pull request: its link, or why there is none. Say what it built that was not there, and what has to be set where the app runs before it works.",
          ]
        : []),
      ...(left.length > 0
        ? [
            "- What is left for them to do, in this order:",
            ...left.map((step, index) => `  ${index + 1}. ${step}`),
          ]
        : []),
    ].join("\n"),
    `If you stopped before the end, tell them this instead: what stopped you, in the words of the failure when there is one, and never with ${usesGithub ? "a key or a token" : "the key"}; what you had already created or changed, if anything; and what they have to do. It is safe to follow this page again afterwards.`,
  ];
};

const describers = {
  connect: describeConnect,
  check: describeCheck,
  values: describeValues,
  create: describeCreate,
  change: describeChange,
  pullRequest: describePullRequest,
  report: describeReport,
} satisfies Record<Step, (plan: Plan) => readonly string[]>;

const describeTitle = (step: Step, { usesGithub, usesResend }: Uses): string =>
  step === "connect"
    ? `Connect to ${join([...(usesGithub ? ["GitHub"] : []), ...(usesResend ? ["Resend"] : [])])}`
    : titles[step];

export const describeAgentSetup = ({
  skill,
  setup,
  resend,
  github,
  setupUrl,
  emails,
}: AgentSetup): string => {
  const templates = setup.resend.filter((entity) => entity.kind === "template");
  const automations = setup.resend.filter(
    (entity) => entity.kind === "automation",
  );
  const files = listEmails(setup);
  const steps: readonly Step[] = [
    "connect",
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
    emails: files.flatMap((file) =>
      Object.hasOwn(emails, file) ? [emails[file]] : [],
    ),
    task: setup.pr ? close(setup.pr.trim()) : undefined,
    usesResend: setup.resend.length > 0,
    usesGithub: needsGithub(setup),
    resend,
    github: needsGithub(setup) ? github : undefined,
    setupUrl,
    at: (step) => steps.indexOf(step) + 1,
  };

  if (plan.emails.length !== files.length) {
    throw new Error("an email of the setup was not read");
  }

  if (plan.usesGithub && !plan.github) {
    throw new Error("the github app of the setup was not given");
  }

  return `${[
    `# Set up ${skill}`,
    `This page is written for a coding agent. Someone sent you here to set up ${skill} for their product. This page calls them the owner. Do the steps in order.`,
    ...describeOutcome(plan, setup),
    ...describeRules(plan),
    ...steps.flatMap((step) => [
      `## ${plan.at(step)}. ${describeTitle(step, plan)}`,
      ...describers[step](plan),
    ]),
  ].join("\n\n")}\n`;
};
