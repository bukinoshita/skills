import { describe, expect, it } from "bun:test";
import { parseSetup } from "@skills/setup/parse-setup";
import {
  type AgentEmail,
  type AgentRepository,
  describeAgentSetup,
} from "./describe-agent-setup";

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

const connected: AgentRepository = {
  name: "acme/app",
  url: "https://github.test/acme/app",
};

const site = {
  skill: "welcome-emails",
  resend: { url: "https://resend.test", apiUrl: "https://api.resend.test" },
  setupUrl: "https://skills.test/",
};

const describeSetup = (setup = welcome, read = emails): string =>
  describeAgentSetup({ ...site, setup, emails: read, repository: connected });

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
    expect(outcome).toContain(`- ${task}`);
  });

  it("goes from the checks to the report, one numbered step at a time", () => {
    expect(listSteps(describeSetup())).toEqual([
      "1. Check before you create anything",
      "2. Find the values",
      "3. Create what is missing in Resend",
      "4. Change the code",
      "5. Open a pull request",
      "6. Report",
    ]);
  });

  it("names the repository that the owner connected, before the steps", () => {
    const page = describeSetup();

    expect(page).toContain(
      "This page calls them the owner. They chose the GitHub repository `acme/app` for it. Do the steps in order.",
    );
    expect(readStep(page, "What this sets up")).toContain(
      "In the GitHub repository `acme/app`, as a pull request:",
    );
  });

  it("takes the repository for the codebase, and not the folder the agent is in", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "**The repository.** The owner chose the GitHub repository `acme/app` for this setup: https://github.test/acme/app. Work in that repository and nowhere else: the code is read there and changed there, and the pull request is opened there. The folder you are in is not part of this setup, unless it is a checkout of that repository.",
    );
  });

  it("works in the checkout when the agent is already in the repository", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "- If you are in a checkout of it, work there. You are in one when a remote of the git repository you are in is `acme/app` on GitHub.",
    );
  });

  it("clones the repository when the agent is somewhere else, where the owner can find the clone", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "- If you are not, clone it and work in the clone. Put the clone in a new folder that the owner can find again: beside the project you are in, or inside the folder you are in when it is not a project. Never put it inside another project or in a temporary folder.",
    );
  });

  it("works in the checkout that is already there, so that the page can be followed twice", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "If a checkout of the repository is already in that place, work in it and do not clone again. Cloning changes nothing on GitHub.",
    );
  });

  it("leaves the folder the agent was in alone when it is not the repository", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "When the folder you were in is not that repository, its files stay as they are, whatever they hold. Do not use them for this setup, and do not change them.",
    );
  });

  it("lets an agent without git use its tools for github", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "- If you cannot run git but you have tools that read and change a repository on GitHub, use them on `acme/app`.",
    );
  });

  it("stops when the repository cannot be read, without working somewhere else", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "If you cannot read the repository, stop. Tell the owner the exact failure. GitHub answers the same way for a repository that does not exist and for one that you may not see: say so. Do not sign in for them, and do not work in another codebase instead.",
    );
  });

  it("says what the owner can do about a repository that cannot be read", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "They can give you access to GitHub, or open you in a checkout of the repository. At https://skills.test/ they can choose another repository and copy the prompt again, or do the whole setup in the browser, without you.",
    );
  });

  it("refuses to describe a setup that needs a repository without one", () => {
    expect(() =>
      describeAgentSetup({ ...site, setup: welcome, emails }),
    ).toThrow("the repository of the setup was not given");
    expect(() =>
      describeAgentSetup({ ...site, setup: onlyValues, emails }),
    ).toThrow("the repository of the setup was not given");
  });

  it("gives the task before anything is created", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      `**The codebase.** The task of step 4 is: ${task}`,
    );
  });

  it("changes and builds only in the repository, when it is the app of the task", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "The repository must be the codebase of the app that the task is about. The change is made there and nowhere else, and so is whatever the task says to build.",
    );
  });

  it("stops in a repository that is not that app, even though the owner chose it", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "A library, a command line tool, documentation, an empty repository or the code of the tool that serves this page is not that app, even though the owner chose it. If the repository is not that app, stop: the owner has to choose the repository of the app at https://skills.test/, and send you the prompt that it copies.",
    );
  });

  it("asks the owner when it cannot tell what the repository is", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "If you cannot tell, ask the owner, and do not go on before they answer.",
    );
  });

  it("looks for the code of the task before anything is created", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "In that codebase, look for the code that the task names, and change nothing yet.",
    );
  });

  it("counts the code that a library runs for the app as there", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "A library or a service that the project uses may run that code, such as an auth provider that creates the users. Then the code is there: the change goes where the project hears about it from the library, such as a hook, a callback or a webhook.",
    );
  });

  it("stops when the code is missing and the task does not say to build it", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "If the code is not there and the task does not say to build it, stop: the owner has to choose the repository where it is at https://skills.test/, and send you the prompt that it copies.",
    );
  });

  it("goes on when the code is missing and the task says to build it", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "If the task says to build it, go on: step 4 builds it.",
    );
  });

  it("stops before anything is created when no server can send the event", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "Look as well for code that runs on a server in that codebase. Step 4 sends the event from there, with an API key that must never be in a browser or on a device. If the codebase has no code on a server, stop: the event has nowhere safe to be sent from, and a server is the owner's to add.",
    );
  });

  it("does not look for a server when the setup sends no event", () => {
    expect(describeSetup(onlyCode, {})).not.toContain("on a server");
  });

  it("checks the access to resend before anything is created", () => {
    const check = readStep(describeSetup(), "1. Check");

    expect(check).toContain("The Resend API at `https://api.resend.test`");
    expect(check).toContain("list the domains: `GET /domains`");
    expect(check).toContain("ask for `api.resend.test` now.");
  });

  it("stops when no domain can send, the way one click setup refuses", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "A domain can send when its status is `verified`, `partially_verified` or `partially_failed`, and its `capabilities.sending` is not `disabled`. If no domain in the list can send, stop",
    );
  });

  it("keeps the key out of the chat", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "Read the key inside the command that sends a request, so that it is never shown and does not stay in your shell. Do not open the file and do not print the key",
    );
  });

  it("looks for the key in the checkout of the repository, and takes none from another project", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "Look for `RESEND_API_KEY` in your environment, then in the local env file of your checkout of the repository, such as `.env.local`. Do not take a key from another project, even the one you were started in: it may be for another Resend account. Read the key inside the command",
    );
    expect(readStep(describeSetup(noValues), "1. Check")).toContain(
      "Look for `RESEND_API_KEY` in your environment, then in the local env file of the project, such as `.env.local`. Read the key inside the command",
    );
  });

  it("says that the checks change nothing in resend or on github, since a clone is made", () => {
    expect(readStep(describeSetup(), "Rules")).toContain(
      "- Steps 1 and 2 change nothing in Resend or on GitHub. Finish them before you create anything there.",
    );
    expect(readStep(describeSetup(onlyCode, {}), "Rules")).toContain(
      "- Step 1 changes nothing on GitHub. Finish it before you create anything there.",
    );
    expect(readStep(describeSetup(onlyResend), "Rules")).toContain(
      "- Step 1 changes nothing. Finish it before you create anything.",
    );
  });

  it("sends the owner to one click setup when the agent has no access", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "They can also do the whole setup in the browser, without you: https://skills.test/",
    );
  });

  it("gives the email with what it must hash to", () => {
    expect(readStep(describeSetup(), "1. Check")).toContain(
      "- https://skills.test/agent/welcome-emails/welcome.html has the SHA-256 `0f1e2d`.",
    );
  });

  it("refuses to describe a setup with an email that was not read", () => {
    expect(() => describeSetup(welcome, {})).toThrow(
      "an email of the setup was not read",
    );
  });

  it("asks for each value in the format one click setup accepts", () => {
    const values = readStep(describeSetup(), "2. Find the values");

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
    expect(readStep(describeSetup(), "2. Find the values")).toContain(
      "You may suggest a value, but do not use it before they agree. Do not make a value up, and do not go on before they answer.",
    );
  });

  it("checks the sender against the domains with the values", () => {
    expect(readStep(describeSetup(), "2. Find the values")).toContain(
      'The automation "welcome" sends from `{{product_name}} <{{from}}>`. The part of its address after the `@` must be the exact name of a domain that can send (step 1).',
    );
  });

  it("checks the sender in the first step when there is no value to find", () => {
    const page = describeSetup(noValues);

    expect(listSteps(page)).toEqual([
      "1. Check before you create anything",
      "2. Create what is missing in Resend",
      "3. Report",
    ]);
    expect(readStep(page, "1. Check")).toContain(
      'The automation "welcome" sends from `hi@acme.com`. The part of its address after the `@` must be the exact name of a domain that can send. If it is not, stop',
    );
  });

  it("creates the template, then the event, then the automation", () => {
    const create = readStep(describeSetup(), "3. Create");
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
    expect(readStep(describeSetup(), "3. Create")).toContain(
      "`&` becomes `&amp;`, `<` becomes `&lt;`, `>` becomes `&gt;`, `\"` becomes `&quot;`, `'` becomes `&#39;`, `{` becomes `&#123;` and `}` becomes `&#125;`",
    );
  });

  it("reads back that the template is published and the automation off", () => {
    expect(readStep(describeSetup(), "3. Create")).toContain(
      "Then read back what you created: the template has the status `published` in `GET /templates/<alias>` and the automation has the status `disabled` in `GET /automations/<id>`.",
    );
  });

  it("says what differs when something was already there", () => {
    expect(readStep(describeSetup(), "3. Create")).toContain(
      "If something was already there, leave it as it is: this is what makes it safe to follow this page twice. Read it the same way, and say in your report whether it differs from what you would have created.",
    );
  });

  it("warns that merging starts the emails when the automation is already on", () => {
    expect(readStep(describeSetup(), "3. Create")).toContain(
      "If an automation was already there and is turned on, leave it on and say so first in your report and in the description of the pull request: the emails start when the change is merged.",
    );
  });

  it("gives the task with how an application sends the event", () => {
    const change = readStep(describeSetup(), "4. Change the code");

    expect(change).toContain(`The task: ${task}`);
    expect(change).toContain("POST https://api.resend.com/events/send");
    expect(change).toContain("Make sure first that they do not reach Resend");
  });

  it("builds what the task says to build with what the project already has", () => {
    const change = readStep(describeSetup(), "4. Change the code");

    expect(change).toContain(
      "If the code that the task names is not there, and the task says to build it, build it first:\n- Build the smallest version that works: it does what the task needs from it, and nothing else.",
    );
    expect(change).toContain(
      "Do not add a database, an auth provider or another service. When the project has no place to keep data, build it without one and say so in the pull request.",
    );
  });

  it("sets up resend in the code of a project that does not use it yet", () => {
    expect(readStep(describeSetup(), "4. Change the code")).toContain(
      "When the project does not use Resend yet, set it up in the same change:\n- Send the HTTP request, so that the change adds no package.",
    );
  });

  it("says first in the pull request what was built", () => {
    expect(readStep(describeSetup(), "5. Open a pull request")).toContain(
      "If you built something that was not there, say that first.",
    );
  });

  it("leaves the change on a pushed branch when no pull request can be opened", () => {
    expect(readStep(describeSetup(), "5. Open a pull request")).toContain(
      "- If you cannot open a pull request, leave the change on the branch, pushed when you can, and give the title and the description in your report.",
    );
  });

  it("reports what was built and what the owner has to set", () => {
    expect(readStep(describeSetup(), "6. Report")).toContain(
      "- The pull request: its link, or why there is none. Say what it built that was not there, and what has to be set where the app runs before it works.",
    );
  });

  it("reports where it worked, so that the owner can find a new clone", () => {
    expect(readStep(describeSetup(), "6. Report")).toContain(
      "- Where you worked on `acme/app`: the checkout you were in, or a new clone and its folder.",
    );
  });

  it("names the branch that one click setup opens", () => {
    expect(readStep(describeSetup(), "5. Open a pull request")).toContain(
      "a new branch named `skills/welcome-emails`",
    );
  });

  it("leaves the last steps to the owner", () => {
    const page = describeSetup();

    expect(readStep(page, "Rules")).toContain(
      "- Leave the automation turned off. Do not send an event or an email, not even to try it.\n- Do not merge the pull request, push to the default branch or deploy.",
    );
    expect(readStep(page, "6. Report")).toContain(
      "  1. Merge the pull request.\n  2. Turn the automation on in Resend.\n  3. Try it once, to check that the email arrives.",
    );
  });

  it("links to what was created in resend", () => {
    expect(readStep(describeSetup(), "6. Report")).toContain(
      "Link each template as `https://resend.test/templates/<id>` and each automation as `https://resend.test/automations/<id>/editor`.",
    );
  });

  it("says what to report when it stopped before the end", () => {
    expect(readStep(describeSetup(), "6. Report")).toContain(
      "If you stopped before the end, tell them this instead: what stopped you",
    );
  });

  it("does not go to resend for a setup that only changes the code", () => {
    const page = describeSetup(onlyCode, {});

    expect(listSteps(page)).toEqual([
      "1. Check before you create anything",
      "2. Change the code",
      "3. Open a pull request",
      "4. Report",
    ]);
    expect(page).toContain("The task: fix the readme.");
    expect(page).not.toContain("Resend");
  });

  it("does not change the code for a setup that only creates in resend", () => {
    const page = describeSetup(onlyResend);

    expect(listSteps(page)).toEqual([
      "1. Check before you create anything",
      "2. Create what is missing in Resend",
      "3. Report",
    ]);
    expect(page).toContain("- Do not send an email, not even to try it.");
    expect(page).not.toContain("pull request");
  });

  it("names no repository for a setup that only creates in resend", () => {
    const page = describeSetup(onlyResend);

    expect(page).toContain("This page calls them the owner. Do the steps");
    expect(page).not.toContain("repository");
    expect(page).not.toContain("GitHub");
    expect(describeAgentSetup({ ...site, setup: onlyResend, emails })).toBe(
      page,
    );
  });

  it("takes the values from the repository for a setup that opens no pull request", () => {
    const page = describeSetup(onlyValues);

    expect(listSteps(page)).toEqual([
      "1. Check before you create anything",
      "2. Find the values",
      "3. Create what is missing in Resend",
      "4. Report",
    ]);
    expect(readStep(page, "1. Check")).toContain(
      "Work in that repository and nowhere else: the values of step 2 come from there. The folder you are in is not part of this setup, unless it is a checkout of that repository.",
    );
    expect(page).not.toContain("**The codebase.**");
    expect(page).not.toContain("pull request");
  });
});
