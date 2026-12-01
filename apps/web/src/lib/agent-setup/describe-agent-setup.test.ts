import { describe, expect, it } from "bun:test";
import { parseSetup } from "@skills/setup/parse-setup";
import { type AgentEmail, describeAgentSetup } from "./describe-agent-setup";

const template = "{ template: welcome, subject: hello, html: welcome.html }";

const welcome = parseSetup(`
questions:
  - { id: product_name, label: product name, type: text, placeholder: acme }
  - id: from
    label: send from
    type: email
    hint: use an address on a domain you verified in resend
  - { id: cta_url, label: where should new users go first?, type: url }
resend:
  - template: welcome
    subject: Welcome to {{product_name}}
    html: welcome.html
  - automation: welcome
    trigger: user.signed_up
    delay: 1 minute
    send: welcome
    from: "{{product_name}} <{{from}}>"
pr: fire user.signed_up where the app creates a user. if the app has no sign up, build it first
`);

const task =
  "fire user.signed_up where the app creates a user. if the app has no sign up, build it first.";

const onlyCode = parseSetup("pr: fix the readme.");

const onlyResend = parseSetup(`resend:\n  - ${template}`);

const onlyValues = parseSetup(`
questions:
  - { id: product_name, label: product name, type: text }
resend:
  - template: welcome
    subject: Welcome to {{product_name}}
    html: welcome.html
`);

const noValues = parseSetup(
  `resend:\n  - ${template}\n  - { automation: welcome, trigger: user.signed_up, send: welcome, from: hi@acme.com }`,
);

const emails: Readonly<Record<string, AgentEmail>> = {
  "welcome.html": {
    url: "https://skills.test/agent/welcome-emails/welcome.html",
    sha256: "0f1e2d",
  },
};

const site = {
  skill: "welcome-emails",
  resend: { url: "https://resend.test", apiUrl: "https://api.resend.test" },
  setupUrl: "https://skills.test/",
};

const github = {
  url: "https://github.test",
  apiUrl: "https://api.github.test",
  slug: "skills-test",
  clientId: "Iv1.test",
};

const describeSetup = (setup = welcome, read = emails): string =>
  describeAgentSetup({ ...site, setup, emails: read, github });

const listSteps = (page: string): readonly string[] =>
  [...page.matchAll(/^## (\d+\. .+)$/gm)].map(([, title]) => title);

const readStep = (page: string, title: string): string =>
  page.split(/^## /m).find((section) => section.startsWith(title)) ?? "";

const readBodies = (page: string): readonly unknown[] =>
  [...page.matchAll(/```json\n([\s\S]*?)\n```/g)].map(([, body]) =>
    JSON.parse(body),
  );

describe("describeAgentSetup", () => {
  it("says what is set up when the agent is done", () => {
    const outcome = readStep(describeSetup(), "What this sets up");

    expect(outcome).toContain('- The email template "welcome", published.');
    expect(outcome).toContain('- The event "user.signed_up".');
    expect(outcome).toContain(
      '- The automation "welcome" sends the email template "welcome" 1 minute after the event "user.signed_up" is sent. It stays turned off until the owner turns it on.',
    );
    expect(outcome).toContain(
      `In the code of their app, on GitHub, as a pull request:\n\n- ${task}`,
    );
  });

  it("connects first, then goes from the checks to the report", () => {
    expect(listSteps(describeSetup())).toEqual([
      "1. Connect to GitHub and Resend",
      "2. Check before you create anything",
      "3. Find the values",
      "4. Create what is missing in Resend",
      "5. Change the code",
      "6. Open a pull request",
      "7. Report",
    ]);
  });

  it("creates and changes nothing before the connections, the checks and the values are done", () => {
    expect(readStep(describeSetup(), "Rules")).toContain(
      "- Steps 1 to 3 create nothing in Resend and change nothing in the repository. Finish them first. If a check fails, stop right there: do not go on to the next check or step, and do not work around it.",
    );
    expect(readStep(describeSetup(noValues), "Rules")).toContain(
      "- Steps 1 and 2 create nothing in Resend. Finish them first.",
    );
    expect(readStep(describeSetup(onlyCode, {}), "Rules")).toContain(
      "- Steps 1 and 2 change nothing in the repository. Finish them first.",
    );
  });

  it("makes the access to github and resend the job of the agent", () => {
    expect(readStep(describeSetup(), "1. Connect")).toContain(
      "This setup is done with your access to the owner's GitHub and to their Resend account. Getting that access is your job, and it comes first.",
    );
  });

  it("says where each access comes from", () => {
    expect(readStep(describeSetup(), "1. Connect")).toContain(
      "- GitHub goes through the GitHub app of this setup. You start its sign-in, and the owner approves it and chooses the repository.\n- Resend goes through the access you already have. When you have none, you connect the Resend MCP server.",
    );
  });

  it("asks the owner only for what the agent cannot do without them, and goes on", () => {
    expect(readStep(describeSetup(), "1. Connect")).toContain(
      "- Ask the owner only for what you cannot do without them. When you need several things from them at the same moment, ask for all of them in one message. Tell them exactly what to do, wait for them, then go on: needing them here is not a failed check.",
    );
  });

  it("takes no secret through the chat, and creates no key", () => {
    expect(readStep(describeSetup(), "1. Connect")).toContain(
      "- Never ask for a password, a key or a token in the chat, and never create an API key.",
    );
  });

  it("reaches github through the github app of the setup, and through nothing else", () => {
    expect(readStep(describeSetup(), "1. Connect")).toContain(
      "**GitHub.** The code of the owner's app is in a repository on GitHub. You reach it through `skills-test`, the GitHub app of this setup. The owner signs in to it and chooses the repository, and the app lets you read that repository, push a branch to it and open a pull request in it. Use no other access to GitHub for this setup, even when you have one.",
    );
  });

  it("starts the sign-in of the app for the owner to approve", () => {
    expect(readStep(describeSetup(), "1. Connect")).toContain(
      "First sign the owner in. You start it, and they approve it:\n\n1. `POST https://github.test/login/device/code` with the form field `client_id=Iv1.test` and the header `Accept: application/json`. The answer has a `device_code`, a `user_code`, a `verification_uri`, an `interval` and `expires_in`. Keep the `device_code` to yourself.\n2. Ask the owner to open the `verification_uri` and to enter the `user_code` there. GitHub then asks them to authorize `skills-test`. The code is not a secret, and it is good for `expires_in` seconds.\n3. `POST https://github.test/login/oauth/access_token` with the form fields `client_id=Iv1.test`, `device_code=<the device_code>` and `grant_type=urn:ietf:params:oauth:grant-type:device_code`, and the same header. Send it when the owner says that it is done, or every `interval` seconds while you wait for them. The answer has the `access_token` of the owner for the app. Write that answer to a file that only you can read, without showing it.",
    );
  });

  it("says what each answer of the sign-in means", () => {
    expect(readStep(describeSetup(), "1. Connect")).toContain(
      '- `authorization_pending`: the owner has not entered the code yet. Ask them.\n- `slow_down`: you asked too soon. Wait 5 seconds more between two requests.\n- `expired_token`: the code is too old. Start again at 1.\n- `access_denied`: the owner refused. Stop.\n- `device_flow_disabled`: the app does not let an agent sign in yet. Stop, and tell the owner: the people who run https://skills.test/ have to turn on "Enable Device Flow" in the settings of the GitHub app.\n- Any other one: stop, and tell the owner the error as GitHub wrote it.',
    );
  });

  it("keeps the token of github out of the chat, the commits and the remotes", () => {
    expect(readStep(describeSetup(), "1. Connect")).toContain(
      "The token is a secret, and so is the rest of that file. Keep the file outside the repository, and delete it when the setup is done or when you stop. Never show the token, and never write it in the chat, in a commit, in a log or in the address of a git remote. It stops working after some hours: if GitHub answers 401 by then, sign in again.",
    );
  });

  it("gives the token to the api and to git, and to git from no other helper", () => {
    expect(readStep(describeSetup(), "1. Connect")).toContain(
      "Read the token inside the commands that use it:\n\n- The API of GitHub takes it in the header `Authorization: Bearer <token>`.\n- Git takes it from a credential helper, as the password of the user `x-access-token`. Git may already have another helper, such as the one of `gh`, and that one would answer first. Set an empty `credential.helper` before yours in the same command: it drops the others.",
    );
  });

  it("never gives the secret of the github app to the agent", () => {
    const app = {
      url: "https://github.test",
      apiUrl: "https://api.github.test",
      slug: "skills-test",
      clientId: "Iv1.test",
      clientSecret: "the-secret-of-the-app",
    };

    expect(
      describeAgentSetup({ ...site, setup: welcome, emails, github: app }),
    ).not.toContain("the-secret-of-the-app");
  });

  it("lists the repositories that the owner gave the app", () => {
    expect(readStep(describeSetup(), "1. Connect")).toContain(
      "Then list the repositories that the owner gave the app:\n\n- `GET https://api.github.test/user/installations` lists the accounts where the app is installed.\n- For each one, `GET https://api.github.test/user/installations/<id>/repositories?per_page=100` lists its repositories. Read the next page while a page is full.",
    );
  });

  it("sends the owner to install the app when their repository is not in the list", () => {
    expect(readStep(describeSetup(), "1. Connect")).toContain(
      "If the list is empty, or the owner says that their repository is not in it, the app is not installed on that repository. Ask the owner to add it at https://github.test/apps/skills-test/installations/new, wait for them, then list again.",
    );
  });

  it("always asks the owner which repository to use, with the list", () => {
    expect(readStep(describeSetup(), "1. Connect")).toContain(
      "Then ask the owner which repository to use, and show them the list. If you have a reason to think that it is one of them, say which. Do not choose for them, not even when the list has one repository or when you are in a checkout of one, and do not go on before they answer. Only when they already named a repository of the list is it that one.",
    );
  });

  it("works in the checkout when the agent is already in the repository that was chosen", () => {
    expect(readStep(describeSetup(), "1. Connect")).toContain(
      "- If you are in a checkout of the repository that the owner chose, work there.",
    );
  });

  it("clones the repository when the agent is somewhere else, where the owner can find the clone", () => {
    expect(readStep(describeSetup(), "1. Connect")).toContain(
      "- If you are not, clone it from `https://github.test/<owner>/<name>.git` and work in the clone. Put the clone in a new folder that the owner can find again: beside the project you are in, or inside the folder you are in when it is not a project. Never put it inside another project or in a temporary folder. If a checkout of the repository is already in that place, work in it and do not clone again. Cloning changes nothing on GitHub.",
    );
  });

  it("does not take the folder the agent was started in for the codebase", () => {
    expect(readStep(describeSetup(), "1. Connect")).toContain(
      "The folder you were started in is not the codebase, unless it is a checkout of that repository. When it is not, its files stay as they are, whatever they hold: do not use them for this setup, and do not change them.",
    );
  });

  it("stops when github refuses, without working somewhere else", () => {
    expect(readStep(describeSetup(), "1. Connect")).toContain(
      "If GitHub refuses the sign-in or the repository, even with the owner, stop. Tell them the exact failure, without the token. Do not work in another codebase instead. They can also do the whole setup in the browser, without you: https://skills.test/",
    );
  });

  it("refuses to describe a setup that needs github without its app", () => {
    expect(() =>
      describeAgentSetup({ ...site, setup: welcome, emails }),
    ).toThrow("the github app of the setup was not given");
    expect(() =>
      describeAgentSetup({ ...site, setup: onlyValues, emails }),
    ).toThrow("the github app of the setup was not given");
  });

  it("uses the access to resend that the agent has", () => {
    const connect = readStep(describeSetup(), "1. Connect");

    expect(connect).toContain(
      "**Resend.** Use the access you already have to the Resend account of the owner. Take the first of these that you have:\n\n1. The Resend MCP server, if it is connected to you.\n2. The Resend CLI, if `resend` is installed and has an API key.\n3. The Resend API at `https://api.resend.test`, with an API key.",
    );
    expect(connect).toContain("list the domains: `GET /domains`");
    expect(connect).toContain("ask for `api.resend.test` now.");
  });

  it("has the agent connect the resend mcp server when it has no access", () => {
    expect(readStep(describeSetup(), "1. Connect")).toContain(
      "If you have none of them, connect the Resend MCP server yourself. It is at `https://mcp.resend.com/mcp`, and https://resend.com/docs/mcp-server says how to add it where you run. It signs in in the browser of the owner, without a key: ask them to approve it.",
    );
  });

  it("asks the owner for a key, outside the chat, where no mcp server can be added", () => {
    expect(readStep(describeSetup(), "1. Connect")).toContain(
      "If the place you run in cannot add an MCP server, ask the owner for an API key with full access instead: they put it in your environment or in the local env file of your checkout of the repository, never in the chat.",
    );
    expect(readStep(describeSetup(noValues), "1. Connect")).toContain(
      "they put it in your environment or in the local env file of the project, never in the chat.",
    );
  });

  it("stops only when the access to resend cannot be had, even with the owner", () => {
    expect(readStep(describeSetup(), "1. Connect")).toContain(
      "If you cannot list the domains, the access is missing or is not enough: get it, as above. If you still cannot, even with the owner, stop. Tell them the exact failure, without the key. They can also do the whole setup in the browser, without you: https://skills.test/",
    );
  });

  it("keeps the key out of the chat", () => {
    expect(readStep(describeSetup(), "1. Connect")).toContain(
      "Read the key inside the command that sends a request, so that it is never shown and does not stay in your shell. Do not open the file and do not print the key",
    );
    expect(readStep(describeSetup(), "Rules")).toContain(
      "- Never ask for an API key, a token or a password in the chat. Never print, log or commit one.",
    );
  });

  it("looks for the key in the checkout of the repository, and takes none from another project", () => {
    expect(readStep(describeSetup(), "1. Connect")).toContain(
      "Look for `RESEND_API_KEY` in your environment, then in the local env file of your checkout of the repository, such as `.env.local`. Do not take a key from another project, even the one you were started in: it may be for another Resend account. Read the key inside the command",
    );
    expect(readStep(describeSetup(noValues), "1. Connect")).toContain(
      "Look for `RESEND_API_KEY` in your environment, then in the local env file of the project, such as `.env.local`. Read the key inside the command",
    );
  });

  it("gives the task before anything is created", () => {
    expect(readStep(describeSetup(), "2. Check")).toContain(
      `**The codebase.** The task of step 5 is: ${task}`,
    );
  });

  it("changes and builds only in the repository, when it is the app of the task", () => {
    expect(readStep(describeSetup(), "2. Check")).toContain(
      "The repository of step 1 must be the codebase of the app that the task is about. The change is made there and nowhere else, and so is whatever the task says to build.",
    );
  });

  it("asks for another repository when this one is not that app, even though the owner chose it", () => {
    expect(readStep(describeSetup(), "2. Check")).toContain(
      "A library, a command line tool, documentation, an empty repository or the code of the tool that serves this page is not that app, even though the owner chose it. If it is not that app, tell the owner what it is, ask them which repository holds the app, and go back to the list of step 1 with their answer.",
    );
  });

  it("asks the owner when it cannot tell what the repository is", () => {
    expect(readStep(describeSetup(), "2. Check")).toContain(
      "If you cannot tell, ask the owner, and do not go on before they answer.",
    );
  });

  it("looks for the code of the task before anything is created", () => {
    expect(readStep(describeSetup(), "2. Check")).toContain(
      "In that codebase, look for the code that the task names, and change nothing yet.",
    );
  });

  it("counts the code that a library runs for the app as there", () => {
    expect(readStep(describeSetup(), "2. Check")).toContain(
      "A library or a service that the project uses may run that code, such as an auth provider that creates the users. Then the code is there: the change goes where the project hears about it from the library, such as a hook, a callback or a webhook.",
    );
  });

  it("asks for another repository when the code is missing and the task does not say to build it", () => {
    expect(readStep(describeSetup(), "2. Check")).toContain(
      "If the code is not there and the task does not say to build it, tell the owner, ask them which repository holds it, and go back to the list of step 1 with their answer.",
    );
  });

  it("goes on when the code is missing and the task says to build it", () => {
    expect(readStep(describeSetup(), "2. Check")).toContain(
      "If the task says to build it, go on: step 5 builds it.",
    );
  });

  it("stops before anything is created when no server can send the event", () => {
    expect(readStep(describeSetup(), "2. Check")).toContain(
      "Look as well for code that runs on a server in that codebase. Step 5 sends the event from there, with an API key that must never be in a browser or on a device. If the codebase has no code on a server, stop: the event has nowhere safe to be sent from, and a server is the owner's to add.",
    );
  });

  it("does not look for a server when the setup sends no event", () => {
    expect(describeSetup(onlyCode, {})).not.toContain("on a server");
  });

  it("stops when no domain can send, the way one click setup refuses", () => {
    expect(readStep(describeSetup(), "2. Check")).toContain(
      "**The domains.** A domain can send when its status is `verified`, `partially_verified` or `partially_failed`, and its `capabilities.sending` is not `disabled`. If no domain in the list of step 1 can send, stop",
    );
  });

  it("sends the owner to one click setup when the agent cannot get an access", () => {
    const connect = readStep(describeSetup(), "1. Connect");

    expect(connect.split("without you: https://skills.test/")).toHaveLength(3);
  });

  it("gives the email with what it must hash to", () => {
    expect(readStep(describeSetup(), "2. Check")).toContain(
      "- https://skills.test/agent/welcome-emails/welcome.html has the SHA-256 `0f1e2d`.",
    );
  });

  it("refuses to describe a setup with an email that was not read", () => {
    expect(() => describeSetup(welcome, {})).toThrow(
      "an email of the setup was not read",
    );
  });

  it("asks for each value in the format one click setup accepts", () => {
    const values = readStep(describeSetup(), "3. Find the values");

    expect(values).toContain(
      "- `{{product_name}}`: product name. One line of text, such as `acme`.",
    );
    expect(values).toContain(
      '- `{{from}}`: send from. An email address. In the browser, the owner is told: "use an address on a domain you verified in resend."',
    );
    expect(values).toContain(
      "- `{{cta_url}}`: where should new users go first? A link that starts with `https://`.",
    );
  });

  it("uses no value that the owner did not give or agree to", () => {
    expect(readStep(describeSetup(), "3. Find the values")).toContain(
      "You may suggest a value, but do not use it before they agree. Do not make a value up, and do not go on before they answer.",
    );
  });

  it("checks the sender against the domains with the values", () => {
    expect(readStep(describeSetup(), "3. Find the values")).toContain(
      'The automation "welcome" sends from `{{product_name}} <{{from}}>`. The part of its address after the `@` must be the exact name of a domain that can send (step 2).',
    );
  });

  it("checks the sender with the domains when there is no value to find", () => {
    const page = describeSetup(noValues);

    expect(listSteps(page)).toEqual([
      "1. Connect to Resend",
      "2. Check before you create anything",
      "3. Create what is missing in Resend",
      "4. Report",
    ]);
    expect(readStep(page, "2. Check")).toContain(
      'The automation "welcome" sends from `hi@acme.com`. The part of its address after the `@` must be the exact name of a domain that can send. If it is not, stop',
    );
  });

  it("creates the template, then the event, then the automation", () => {
    const create = readStep(describeSetup(), "4. Create");
    const places = [
      "`GET /templates/welcome`",
      "`POST /templates`",
      "`POST /templates/<id>/publish`",
      "`GET /events/user.signed_up`",
      "`POST /events`",
      "`GET /automations?limit=100`",
      "`POST /automations`",
    ].map((request) => create.indexOf(request));

    expect(places).not.toContain(-1);
    expect(places).toEqual(places.toSorted((one, other) => one - other));
  });

  it("gives the bodies that one click setup sends", () => {
    expect(readBodies(describeSetup())).toEqual([
      {
        name: "welcome",
        alias: "welcome",
        subject: "Welcome to {{product_name}}",
        html: "<the source of welcome.html, with the values filled in>",
      },
      {
        name: "welcome",
        status: "disabled",
        steps: [
          {
            key: "start",
            type: "trigger",
            config: { event_name: "user.signed_up" },
          },
          { key: "wait", type: "delay", config: { duration: "1 minute" } },
          {
            key: "send",
            type: "send_email",
            config: {
              template: { id: "welcome" },
              from: "{{product_name}} <{{from}}>",
            },
          },
        ],
        connections: [
          { from: "start", to: "wait" },
          { from: "wait", to: "send" },
        ],
      },
    ]);
  });

  it("fills the email the way one click setup escapes it", () => {
    expect(readStep(describeSetup(), "4. Create")).toContain(
      "`&` becomes `&amp;`, `<` becomes `&lt;`, `>` becomes `&gt;`, `\"` becomes `&quot;`, `'` becomes `&#39;`, `{` becomes `&#123;` and `}` becomes `&#125;`",
    );
  });

  it("reads back that the template is published and the automation off", () => {
    expect(readStep(describeSetup(), "4. Create")).toContain(
      "Then read back what you created: the template has the status `published` in `GET /templates/<alias>` and the automation has the status `disabled` in `GET /automations/<id>`.",
    );
  });

  it("says what differs when something was already there", () => {
    expect(readStep(describeSetup(), "4. Create")).toContain(
      "If something was already there, leave it as it is: this is what makes it safe to follow this page twice. Read it the same way, and say in your report whether it differs from what you would have created.",
    );
  });

  it("warns that merging starts the emails when the automation is already on", () => {
    expect(readStep(describeSetup(), "4. Create")).toContain(
      "If an automation was already there and is turned on, leave it on and say so first in your report and in the description of the pull request: the emails start when the change is merged.",
    );
  });

  it("gives the task with how an application sends the event", () => {
    const change = readStep(describeSetup(), "5. Change the code");

    expect(change).toContain(`The task: ${task}`);
    expect(change).toContain("POST https://api.resend.com/events/send");
    expect(change).toContain("Make sure first that they do not reach Resend");
  });

  it("builds what the task says to build with what the project already has", () => {
    const change = readStep(describeSetup(), "5. Change the code");

    expect(change).toContain(
      "If the code that the task names is not there, and the task says to build it, build it first:\n- Build the smallest version that works: it does what the task needs from it, and nothing else.",
    );
    expect(change).toContain(
      "Do not add a database, an auth provider or another service. When the project has no place to keep data, build it without one and say so in the pull request.",
    );
  });

  it("sets up resend in the code of a project that does not use it yet", () => {
    expect(readStep(describeSetup(), "5. Change the code")).toContain(
      "When the project does not use Resend yet, set it up in the same change:\n- Send the HTTP request, so that the change adds no package.",
    );
  });

  it("says first in the pull request what was built", () => {
    expect(readStep(describeSetup(), "6. Open a pull request")).toContain(
      "If you built something that was not there, say that first.",
    );
  });

  it("pushes the branch and opens the pull request with the token of the app", () => {
    expect(readStep(describeSetup(), "6. Open a pull request")).toContain(
      "Push the branch to `https://github.test/<owner>/<name>.git` and open the pull request, both with the token of step 1: `POST https://api.github.test/repos/<owner>/<name>/pulls` with a `title`, the `head` branch, the `base` branch and a `body` opens it.",
    );
  });

  it("leaves the change on a pushed branch when no pull request can be opened", () => {
    expect(readStep(describeSetup(), "6. Open a pull request")).toContain(
      "- If you cannot open a pull request, leave the change on the branch, pushed when you can, and give the title and the description in your report.",
    );
  });

  it("reports what was built and what the owner has to set", () => {
    expect(readStep(describeSetup(), "7. Report")).toContain(
      "- The pull request: its link, or why there is none. Say what it built that was not there, and what has to be set where the app runs before it works.",
    );
  });

  it("reports the repository that was chosen, where it worked and the access to resend", () => {
    expect(readStep(describeSetup(), "7. Report")).toContain(
      "- The repository that the owner chose, and where you worked: the checkout you were in, or a new clone and its folder.\n- The access to Resend you used: the MCP server, the CLI, or the name of the variable and where you found it. Never the key.",
    );
  });

  it("deletes the token of github before it reports", () => {
    expect(readStep(describeSetup(), "7. Report")).toStartWith(
      "7. Report\n\nDelete the file of the GitHub token first, if it is still there: nothing needs it anymore.\n\nTell the owner, briefly:",
    );
    expect(readStep(describeSetup(onlyResend), "4. Report")).toStartWith(
      "4. Report\n\nTell the owner, briefly:",
    );
  });

  it("names the branch that one click setup opens", () => {
    expect(readStep(describeSetup(), "6. Open a pull request")).toContain(
      "a new branch named `skills/welcome-emails`",
    );
  });

  it("leaves the last steps to the owner", () => {
    const page = describeSetup();

    expect(readStep(page, "Rules")).toContain(
      "- Leave the automation turned off. Do not send an event or an email, not even to try it.\n- Do not merge the pull request, push to the default branch or deploy.",
    );
    expect(readStep(page, "7. Report")).toContain(
      "  1. Merge the pull request.\n  2. Turn the automation on in Resend.\n  3. Try it once, to check that the email arrives.",
    );
  });

  it("links to what was created in resend", () => {
    expect(readStep(describeSetup(), "7. Report")).toContain(
      "Link each template as `https://resend.test/templates/<id>` and each automation as `https://resend.test/automations/<id>/editor`.",
    );
  });

  it("says what to report when it stopped before the end, without a secret", () => {
    expect(readStep(describeSetup(), "7. Report")).toContain(
      "If you stopped before the end, tell them this instead: what stopped you, in the words of the failure when there is one, and never with a key or a token;",
    );
    expect(readStep(describeSetup(onlyResend), "4. Report")).toContain(
      "in the words of the failure when there is one, and never with the key;",
    );
  });

  it("does not go to resend for a setup that only changes the code", () => {
    const page = describeSetup(onlyCode, {});

    expect(listSteps(page)).toEqual([
      "1. Connect to GitHub",
      "2. Check before you create anything",
      "3. Change the code",
      "4. Open a pull request",
      "5. Report",
    ]);
    expect(readStep(page, "1. Connect")).toContain(
      "This setup is done with your access to the owner's GitHub. Getting that access is your job, and it comes first.",
    );
    expect(page).toContain("The task: fix the readme.");
    expect(page).not.toContain("Resend");
  });

  it("does not go to github for a setup that only creates in resend", () => {
    const page = describeSetup(onlyResend);

    expect(listSteps(page)).toEqual([
      "1. Connect to Resend",
      "2. Check before you create anything",
      "3. Create what is missing in Resend",
      "4. Report",
    ]);
    expect(readStep(page, "1. Connect")).toContain(
      "This setup is done with your access to the Resend account of the owner. Getting that access is your job, and it comes first.",
    );
    expect(page).toContain("- Do not send an email, not even to try it.");
    expect(page).not.toContain("pull request");
    expect(page).not.toContain("GitHub");
    expect(page).not.toContain("repository");
  });

  it("reads the repository for a setup that has values and opens no pull request", () => {
    const page = describeSetup(onlyValues);

    expect(listSteps(page)).toEqual([
      "1. Connect to GitHub and Resend",
      "2. Check before you create anything",
      "3. Find the values",
      "4. Create what is missing in Resend",
      "5. Report",
    ]);
    expect(readStep(page, "1. Connect")).toContain(
      "and the app lets you read that repository: the values of step 3 come from it. Use no other access to GitHub",
    );
    expect(readStep(page, "2. Check")).toContain(
      "**The codebase.** The repository of step 1 must be the codebase of the owner's product: the values of step 3 come from it. If it is not, tell the owner what it is, ask them which repository holds their product, and go back to the list of step 1 with their answer.",
    );
    expect(page).not.toContain("pull request");
  });
});
