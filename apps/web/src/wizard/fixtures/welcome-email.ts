import { z } from "zod";
import type {
  AgentMessage,
  Dial,
  DialValues,
  Email,
  EmailTheme,
  Response,
  Session,
  Step,
} from "../schema";
import type { Agent } from "../transport";
import type { AgentContext, Generated } from ".";
import {
  type Direction,
  type Facts,
  readDirections,
  readFacts,
  type Voice,
} from "./welcome-email.content";
import { sampleDirections, sampleFacts } from "./welcome-email.sample";

// GENERATED from apps/server/skills/welcome-emails/SKILL.md. The skill is the
// source of truth: when it changes, regenerate this file with
// /generate-wizard welcome-emails instead of editing it by hand.
//
// This is the skill's FLOW: its steps, the component each one uses, and the
// dials each one carries. It holds no copy. The words come from a model,
// through the slots in welcome-email.content.ts, and from the sample content
// in welcome-email.sample.ts when no model is configured.

// The sha256 of the SKILL.md this file was generated from. A test compares
// it with the file on disk and fails when the skill has moved on.
export const generatedFrom =
  "dbd10447fcc3dd23fb400586f3359e0778352a255fa2786237bed463ea3b01db";

// The skill's six sections, in order. Deploy and verify each ask for a
// decision and then act on it, so each is two steps: where and deploy, test
// and enable.
const outline: Session["outline"] = [
  { id: "understand", label: "understand" },
  { id: "content", label: "content", dependsOn: ["understand"] },
  { id: "visual", label: "visual", dependsOn: ["understand", "content"] },
  { id: "compose", label: "compose", dependsOn: ["content", "visual"] },
  { id: "where", label: "where", dependsOn: ["understand"] },
  { id: "deploy", label: "deploy", dependsOn: ["compose", "where"] },
  { id: "test", label: "test", dependsOn: ["deploy"] },
  { id: "enable", label: "enable", dependsOn: ["test"] },
];

const session: Session = {
  // named after its steps, so a session saved under an older outline is not
  // resumed into this one.
  id: `welcome-emails/${outline.map(({ id }) => id).join(".")}`,
  skill: { name: "welcome-emails", title: "welcome email" },
  outline,
};

type Decisions = Readonly<Record<string, Response>>;

const dialsOf = (response: Response | undefined): DialValues =>
  response?.type === "artifact" ? (response.dials ?? {}) : {};

const pick = (dial: Dial, dials: DialValues) => {
  const value = dials[dial.id] ?? dial.value;

  return typeof value === "string" ? value : "";
};

// How the understand step lays out what was learned: the skill's five
// subjects, and the facts under each. The values are never written here.
const layout: ReadonlyArray<{
  readonly title: string;
  readonly fields: ReadonlyArray<{
    readonly id: keyof Facts;
    readonly label: string;
    readonly kind?: "color";
  }>;
}> = [
  {
    title: "Product",
    fields: [
      { id: "name", label: "Name" },
      { id: "what", label: "What it does" },
      { id: "audience", label: "Who it's for" },
      { id: "why", label: "Why they sign up" },
    ],
  },
  {
    title: "Journey",
    fields: [
      { id: "value", label: "First win" },
      { id: "action", label: "First action" },
      { id: "setup", label: "Not the win" },
    ],
  },
  {
    title: "Tone",
    fields: [
      { id: "voice", label: "Voice" },
      { id: "example", label: "From the site" },
    ],
  },
  {
    title: "Brand",
    fields: [
      { id: "ink", label: "Ink", kind: "color" },
      { id: "paper", label: "Paper", kind: "color" },
      { id: "accent", label: "Accent", kind: "color" },
      { id: "type", label: "Typography" },
      { id: "logo", label: "Logo" },
    ],
  },
  {
    title: "Infrastructure",
    fields: [
      { id: "domain", label: "Sending domain" },
      { id: "existing", label: "Already there" },
      { id: "signup", label: "Signup code" },
      { id: "founder", label: "Sender" },
    ],
  },
];

// What is known about the product: what was reported, with the user's
// corrections on top. By field id.
const factsIn = (decisions: Decisions, report: Facts): Record<string, string> => {
  const decision = decisions.understand;

  return {
    ...report,
    ...(decision?.type === "values" ? decision.values : {}),
  };
};

// The same facts as a model should read them: "Product, Name" -> its value.
const briefOf = (facts: Record<string, string>): Record<string, string> =>
  Object.fromEntries(
    layout.flatMap(({ title, fields }) =>
      fields.map(({ id, label }) => [`${title}, ${label}`, facts[id] ?? ""]),
    ),
  );

const voiceDial: Dial = {
  id: "voice",
  label: "Voice",
  type: "pad",
  x: ["Formal", "Casual"],
  y: ["Brief", "Detailed"],
  value: { x: 0.75, y: 0.5 },
};

// The pad in thirds: a model is asked for one of nine voices, not for a
// point, so nearby positions share a draft.
const voiceOf = (dials: DialValues): Voice => {
  const { x, y } =
    typeof dials.voice === "object" ? dials.voice : { x: 0.75, y: 0.5 };

  return {
    formality: x < 0.34 ? "formal" : x > 0.66 ? "casual" : "neutral",
    length: y < 0.34 ? "brief" : y > 0.66 ? "detailed" : "regular",
  };
};

// The directions a model wrote, as positions on a knob. The first is the one
// it recommends, so it is where the knob starts.
const directionDial = (directions: readonly Direction[]): Dial => ({
  id: "direction",
  label: "Direction",
  type: "radial",
  value: "1",
  options: directions.map(({ label }, index) => ({
    id: String(index + 1),
    label,
  })),
});

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);

const colorIn = (facts: Record<string, string>, id: string, fallback: string) =>
  hex.safeParse(facts[id]).data ?? fallback;

// Three treatments of the brand the agent found, from a plain letter to the
// full brand. Their colors and name are the product's, not the flow's.
// ponytail: text on the accent is always white. Pick it by contrast when a
// brand with a light accent shows up.
const themesFor = (facts: Record<string, string>): Record<string, EmailTheme> => {
  const ink = colorIn(facts, "ink", "#161616");
  const paper = colorIn(facts, "paper", "#f4f4f3");
  const brand = {
    brand: facts.name ?? "",
    text: ink,
    accent: colorIn(facts, "accent", ink),
    onAccent: "#ffffff",
    align: "left",
  } as const;

  return {
    letter: {
      ...brand,
      font: "sans",
      headingFont: "sans",
      background: "#ffffff",
      surface: "#ffffff",
      muted: "#77756e",
      header: "none",
      button: "link",
      radius: 0,
      spacing: 24,
      fontSize: 15,
    },
    editorial: {
      ...brand,
      font: "serif",
      headingFont: "serif",
      background: paper,
      surface: "#ffffff",
      muted: "#77756e",
      header: "wordmark",
      button: "solid",
      radius: 6,
      spacing: 36,
      fontSize: 16,
    },
    branded: {
      ...brand,
      font: "sans",
      headingFont: "serif",
      background: ink,
      surface: "#ffffff",
      muted: "#a3a096",
      header: "band",
      button: "solid",
      radius: 14,
      spacing: 48,
      fontSize: 16,
    },
  };
};

// The parts of the look worth tuning by hand, each bound to the theme
// property it changes. The wizard applies them to the preview as they move.
const lookDials: Dial[] = [
  {
    id: "brand",
    label: "Header",
    type: "segmented",
    bind: "header",
    options: [
      { id: "none", label: "None" },
      { id: "wordmark", label: "Wordmark" },
      { id: "band", label: "Band" },
    ],
  },
  {
    id: "corners",
    label: "Corners",
    type: "slider",
    bind: "radius",
    min: 0,
    max: 24,
    unit: "px",
  },
  {
    id: "spacing",
    label: "Spacing",
    type: "slider",
    bind: "spacing",
    min: 16,
    max: 56,
    step: 2,
    unit: "px",
  },
  {
    id: "size",
    label: "Text size",
    type: "slider",
    bind: "fontSize",
    min: 14,
    max: 20,
    unit: "px",
  },
  {
    id: "type",
    label: "Type",
    type: "segmented",
    bind: "font",
    options: [
      { id: "sans", label: "Sans" },
      { id: "serif", label: "Serif" },
      { id: "mono", label: "Mono" },
    ],
  },
  {
    id: "button",
    label: "Button",
    type: "segmented",
    bind: "button",
    options: [
      { id: "solid", label: "Solid" },
      { id: "outline", label: "Outline" },
      { id: "link", label: "Link" },
    ],
  },
  { id: "accent", label: "Accent", type: "color", bind: "accent" },
];

const treatmentDial: Dial = {
  id: "treatment",
  label: "Treatment",
  type: "radial",
  value: "editorial",
  options: [
    { id: "letter", label: "Plain letter" },
    { id: "editorial", label: "Editorial" },
    { id: "branded", label: "Full brand" },
  ],
};

const delays = [
  { id: "now", label: "Right away" },
  { id: "1m", label: "1 minute" },
  { id: "1h", label: "1 hour" },
  { id: "morning", label: "Next morning" },
];

const sendDial: Dial = {
  id: "send",
  label: "Send after signup",
  type: "radial",
  value: "1m",
  options: delays,
};

// What the user approved on the content step, edits included.
const emailIn = (decisions: Decisions) => {
  const decision = decisions.content;

  return decision?.type === "artifact"
    ? decision.email
    : (sampleDirections(voiceOf({}))[0]?.email as Email);
};

// The look the user settled on in the visual step, fine tuning included.
const themeIn = (decisions: Decisions, facts: Record<string, string>) => {
  const decision = decisions.visual;

  return decision?.type === "artifact"
    ? decision.theme
    : (themesFor(facts).editorial as EmailTheme);
};

const composed = (decisions: Decisions) => {
  const decision = decisions.compose;
  const send = pick(sendDial, dialsOf(decision));

  return {
    email: decision?.type === "artifact" ? decision.email : emailIn(decisions),
    delay: delays.find(({ id }) => id === send)?.label ?? "1 minute",
  };
};

const sender = ({ from }: Email) => `${from.name} <${from.email}>`;

// The skill offers two homes for the email and recommends one.
const homes = [
  {
    id: "resend",
    title: "In Resend",
    description: "A published template, sent by an automation.",
    metadata: { Edit: "In the dashboard", Trigger: "A user.created event" },
  },
  {
    id: "code",
    title: "In the codebase",
    description: "An email file, sent by your app when it creates the account.",
    metadata: { Edit: "In a pull request", Trigger: "A call in createUser()" },
  },
];

const livesIn = (decisions: Decisions): "resend" | "code" => {
  const decision = decisions.where;

  return decision?.type === "selection" && decision.selected[0] === "code"
    ? "code"
    : "resend";
};

const valueIn = (decisions: Decisions, stepId: string, itemId: string) => {
  const decision = decisions[stepId];

  return decision?.type === "values" ? decision.values[itemId] : undefined;
};

const inboxIn = (decisions: Decisions) => {
  const { email } = composed(decisions);

  return (
    valueIn(decisions, "deploy", "inbox") ?? email.replyTo ?? email.from.email
  );
};

type Item = {
  readonly id: string;
  readonly title: string;
  readonly detail?: string;
  // what the item says once the script has "run" it.
  readonly done: string;
  readonly input?: { readonly label: string; readonly placeholder?: string };
};

type Checklist = {
  readonly title: string;
  readonly description?: string;
  readonly submit: string;
  readonly items: readonly Item[];
};

const inbox: Item = {
  id: "inbox",
  title: "Reply inbox",
  done: "Replies go to this inbox.",
  input: { label: "Where should replies go?" },
};

// What each checklist does, for the home the user chose.
const checklistFor = (
  stepId: string,
  decisions: Decisions,
  { repository }: Pick<AgentContext, "repository">,
): Checklist | undefined => {
  const home = livesIn(decisions);
  const { email, delay } = composed(decisions);
  const repo = repository ?? "your repository";

  if (stepId === "deploy" && home === "resend") {
    const wait =
      delay === "Right away"
        ? "no wait"
        : delay === "Next morning"
          ? "wait until the next morning"
          : `wait ${delay}`;

    return {
      title: "Set it up in Resend",
      description: "Created disabled. Nothing reaches a customer yet.",
      submit: "create in resend",
      items: [
        {
          id: "template",
          title: "Template",
          detail: "Create and publish “welcome”.",
          done: "Published as “welcome”.",
        },
        {
          id: "topic",
          title: "Topic",
          detail: "Reuse “onboarding”.",
          done: "Using “onboarding”.",
        },
        {
          id: "event",
          title: "Event",
          detail: "Create user.created.",
          done: "Created user.created.",
        },
        {
          id: "automation",
          title: "Automation",
          detail: `user.created, ${wait}, send “welcome”.`,
          done: "Created, disabled.",
        },
        {
          id: "pr",
          title: "Pull request",
          detail: `In ${repo}: fire user.created in createUser().`,
          done: "Opened, waiting for your review.",
        },
        inbox,
      ],
    };
  }

  if (stepId === "deploy") {
    const timing =
      delay === "Right away"
        ? "sent right away"
        : delay === "Next morning"
          ? "scheduled for the next morning"
          : `scheduled ${delay} later`;

    return {
      title: "Set it up in the codebase",
      description: "Nothing ships until the pull request is merged.",
      submit: "open pull request",
      items: [
        {
          id: "email",
          title: "Email",
          detail: "Write emails/welcome.tsx with React Email.",
          done: "Written.",
        },
        {
          id: "send",
          title: "Send",
          detail: `Call Resend in createUser(), ${timing}, once per user.`,
          done: "Added, with an idempotency key per user.",
        },
        {
          id: "topic",
          title: "Topic",
          detail: "Pass “onboarding” on the send.",
          done: "Using “onboarding”.",
        },
        {
          id: "pr",
          title: "Pull request",
          detail: `Open it in ${repo}.`,
          done: "Opened, not merged.",
        },
        inbox,
      ],
    };
  }

  if (stepId === "test") {
    return {
      title: "Check it before it goes live",
      submit: "run checks and send test",
      items: [
        {
          id: "domain",
          title: "Sending domain and sender",
          detail: email.from.email,
          done: "Verified.",
        },
        {
          id: "links",
          title: "Links and fallbacks",
          done: "Links resolve. Every variable has a fallback.",
        },
        { id: "rendering", title: "Rendering", done: "Checked." },
        {
          id: "preferences",
          title: "Unsubscribe and topic",
          done: "Unsubscribe link present. Topic set.",
        },
        {
          id: "replies",
          title: "Reply-to",
          detail: inboxIn(decisions),
          done: "Receives mail.",
        },
        ...(home === "code"
          ? [
              {
                id: "duplicates",
                title: "Duplicates",
                detail: "Run signup twice for the test address.",
                done: "One email sent.",
              },
            ]
          : []),
        {
          id: "sample",
          title: "Test email",
          done: "Sent.",
          input: {
            label: "Send a test to",
            placeholder: "you@example.com",
          },
        },
      ],
    };
  }
};

// The copy for one voice: what a model wrote, or the sample when there is no
// model. `note` goes under the step's title; `problem` is shown as an error.
type Written = {
  readonly directions: readonly Direction[];
  readonly note?: string;
  readonly problem?: string;
};

// Whether the repository was read. `note` goes under the step's title when
// it was not; `problem` is shown as an error.
type Learned = { readonly note?: string; readonly problem?: string };

type Built = { readonly step?: Step; readonly problem?: string };

// Where a step's content comes from. The flow asks; it never contains it.
type Sources = {
  readonly repository: string | undefined;
  // reads the repository, once.
  readonly learn: () => Promise<Learned>;
  // what was learned, or the sample until something is.
  readonly report: () => Facts;
  readonly write: (voice: Voice) => Promise<Written>;
};

// `draft` is the step as the user has it right now, when a dial asked for it
// to be made again. Without one, the step starts from the agent's defaults.
const buildStep = async (
  stepId: string,
  decisions: Decisions,
  { repository, learn, report, write }: Sources,
  draft?: Response,
): Promise<Built> => {
  const dials = dialsOf(draft);

  if (stepId === "understand") {
    const { note, problem } = await learn();
    const found = report();

    return {
      problem,
      step: {
        id: "understand",
        type: "review",
        title: `Here's what I learned about ${found.name || "your product"}`,
        description: note,
        actions: { submit: "looks right" },
        groups: layout.map(({ title, fields }) => ({
          title,
          fields: [
            ...(repository && title === "Infrastructure"
              ? [{ id: "repository", label: "Repository", value: repository }]
              : []),
            ...fields.map(({ id, label, kind }) => ({
              id,
              label,
              value: found[id],
              kind,
            })),
          ],
        })),
      },
    };
  }

  const facts = factsIn(decisions, report());

  switch (stepId) {

    case "content": {
      const { directions, note, problem } = await write(voiceOf(dials));
      const chosen = Number(pick(directionDial(directions), dials)) - 1;

      return {
        problem,
        step: {
          id: "content",
          type: "preview",
          title: "What should the email say?",
          description: note,
          actions: { submit: "use this copy" },
          dials: [directionDial(directions), voiceDial],
          email: (directions[chosen] ?? directions[0])?.email as Email,
          // the words are the subject here, so the look stays out of the way.
          theme: themesFor(facts).letter as EmailTheme,
        },
      };
    }

    case "visual": {
      const themes = themesFor(facts);

      return {
        step: {
          id: "visual",
          type: "preview",
          title: "How should it look?",
          actions: { submit: "use this look" },
          dials: [treatmentDial, ...lookDials],
          email: emailIn(decisions),
          theme: (themes[pick(treatmentDial, dials)] ??
            themes.editorial) as EmailTheme,
        },
      };
    }

    case "compose":
      return {
        step: {
          id: "compose",
          type: "editor",
          title: "Your welcome email",
          actions: { submit: "approve email" },
          dials: [sendDial],
          email: emailIn(decisions),
          theme: themeIn(decisions, facts),
        },
      };

    case "where":
      return {
        step: {
          id: "where",
          type: "choice",
          title: "Where should the email live?",
          recommended: "resend",
          options: homes,
        },
      };

    case "deploy":
    case "test": {
      const checklist = checklistFor(stepId, decisions, { repository });

      return {
        step: checklist && {
          id: stepId,
          type: "checklist",
          title: checklist.title,
          description: checklist.description,
          actions: { submit: checklist.submit },
          items: checklist.items.map(({ id, title, detail, input }) => ({
            id,
            title,
            detail,
            input,
            status: input ? "requires_input" : "pending",
          })),
        },
      };
    }

    case "enable": {
      const { email, delay } = composed(decisions);
      const inResend = livesIn(decisions) === "resend";

      return {
        step: {
        id: "enable",
        type: "approval",
        title: inResend ? "Turn on the welcome email?" : "Ship the welcome email?",
        description: inResend
          ? "Every new signup gets this email from now on."
          : "Once the pull request is merged, every new signup gets this email.",
        actions: { submit: inResend ? "enable automation" : "approve for merge" },
        summary: [
          {
            label: "Trigger",
            value: inResend
              ? "user.created, fired once by createUser()"
              : "createUser(), once per user",
          },
          {
            label: "Sends",
            value: delay === "Right away" ? delay : `${delay} after signup`,
          },
          { label: "Email", value: email.subject },
          { label: "From", value: sender(email) },
          { label: "Replies", value: inboxIn(decisions) },
          {
            label: "Test",
            value: `Sent to ${valueIn(decisions, "test", "sample") ?? "nobody yet"}`,
          },
        ],
        },
      };
    }

    default:
      return {};
  }
};

export const createWelcomeEmailAgent = (context: AgentContext): Agent => {
  const decisions: Record<string, Response> = {};
  const generating = new Set<string>();
  // checklist items the script has already "run", as step/item.
  const ran = new Set<string>();
  // drafts by facts and voice, so a voice that was already written is instant.
  const drafts = new Map<string, Promise<Written>>();
  // the directions first written for a set of facts. later voices keep them.
  const kept = new Map<string, string[]>();
  // counts tune requests, so a slow answer never overwrites a newer one.
  let asked = 0;
  // what is known about the product before the user's corrections.
  let report: Facts = sampleFacts;
  let learning: Promise<Learned> | undefined;

  // Reads the repository once. Until it has, and whenever it can't, the flow
  // shows the sample and says so.
  const learn = (): Promise<Learned> => {
    const asking = context.repository
      ? context.generate("understand", { repository: context.repository })
      : Promise.resolve<Generated>({
          status: "unavailable",
          why: "Choose a repository in the connect step to read yours.",
        });

    learning ??= asking
      .then((result): Learned => {
        if (result.status === "unavailable") {
          return { note: `Sample findings. ${result.why}` };
        }

        const facts =
          result.status === "generated" ? readFacts(result.content) : undefined;

        if (!facts) {
          // not kept, so the next visit reads again.
          learning = undefined;

          return {
            note: "Sample findings, not read from this repository.",
            problem:
              result.status === "failed"
                ? result.error
                : "the model's answer could not be used.",
          };
        }

        report = facts;

        return {};
      })
      .catch((): Learned => {
        learning = undefined;

        return {
          note: "Sample findings, not read from this repository.",
          problem: "the repository could not be read.",
        };
      });

    return learning;
  };

  const write = (voice: Voice): Promise<Written> => {
    const facts = briefOf(factsIn(decisions, report));
    const about = JSON.stringify(facts);
    const key = JSON.stringify([about, voice]);
    const drafted = drafts.get(key);

    if (drafted) {
      return drafted;
    }

    const sample = (problem?: string): Written => ({
      directions: sampleDirections(voice),
      note: "Sample copy, not written for this product.",
      problem,
    });

    const writing = context
      .generate("directions", { facts, voice, keep: kept.get(about) })
      .then((result): Written => {
        if (result.status === "unavailable") {
          return { ...sample(), note: `Sample copy. ${result.why}` };
        }

        const directions =
          result.status === "generated" ? readDirections(result.content) : [];

        // a knob needs at least two positions.
        if (directions.length < 2) {
          // not kept, so the next visit asks again.
          drafts.delete(key);

          return sample(
            result.status === "failed"
              ? result.error
              : "the model's answer could not be used.",
          );
        }

        if (!kept.has(about)) {
          kept.set(
            about,
            directions.map(({ label }) => label),
          );
        }

        return { directions };
      })
      .catch((): Written => {
        drafts.delete(key);

        return sample("the copy could not be requested.");
      });

    drafts.set(key, writing);

    return writing;
  };

  const sources: Sources = {
    repository: context.repository,
    learn,
    report: () => report,
    write,
  };

  const build = (stepId: string, draft?: Response) =>
    buildStep(stepId, decisions, sources, draft);

  return (event, emit) => {
    const later = (delay: number, message: AgentMessage) =>
      setTimeout(() => emit(message), delay);

    const warn = (stepId: string, problem: string | undefined) => {
      if (problem) {
        emit({ type: "error", stepId, message: problem });
      }
    };

    switch (event.type) {
      case "ready": {
        Object.assign(decisions, event.completed);

        // A previous visit already read the repository: take what it found
        // from the step it left behind instead of reading again. With no
        // such step, as after "start over", nothing is known yet.
        const before = event.steps.understand;

        report = sampleFacts;
        learning = undefined;

        if (before?.type === "review" && !before.description) {
          const found = Object.fromEntries(
            before.groups.flatMap(({ fields }) =>
              fields.map(({ id, value }) => [id, value]),
            ),
          );
          const facts = readFacts(
            Object.fromEntries(
              Object.keys(sampleFacts).map((id) => [id, found[id]]),
            ),
          );

          if (facts) {
            report = facts;
            learning = Promise.resolve({});
          }
        }

        later(0, { type: "session", session });
        return;
      }

      case "navigate": {
        const { stepId } = event;

        // Work ahead: whenever the user is looking at what was learned, the
        // copy is being written from it, so the three directions are there
        // when they move on. This covers a session that was resumed, where
        // the understand step is not made again.
        if (stepId === "understand" && !event.needsStep) {
          void write(voiceOf({}));
        }

        if (!event.needsStep || generating.has(stepId)) {
          return;
        }

        generating.add(stepId);

        // a checklist that is made again starts over.
        for (const done of ran) {
          if (done.startsWith(`${stepId}/`)) {
            ran.delete(done);
          }
        }

        build(stepId).then(({ step, problem }) => {
          generating.delete(stepId);

          if (step) {
            emit({ type: "step", step });
            warn(stepId, problem);

            // The same work ahead, for a step that was just learned. If the
            // user corrects a fact, the copy is written again.
            if (stepId === "understand") {
              void write(voiceOf({}));
            }
          } else {
            emit({
              type: "error",
              stepId,
              message: `there is nothing to show for "${stepId}".`,
            });
          }
        });
        return;
      }

      case "submit": {
        const { stepId, response } = event;

        decisions[stepId] = response;

        if (response.type === "approval" && response.approved) {
          build(stepId).then(({ step }) => {
            if (step?.type === "approval") {
              later(900, {
                type: "step",
                step: {
                  ...step,
                  result: {
                    status: "completed",
                    detail: "Demo run. Nothing was created or sent.",
                  },
                },
              });
            }
          });
        }
        return;
      }

      case "tune": {
        const { stepId } = event;
        const mine = ++asked;

        build(stepId, event.response).then(({ step, problem }) => {
          // a newer request is on its way: this answer is already stale.
          if (step && mine === asked) {
            emit({ type: "step", step });
            warn(stepId, problem);
          }
        });
        return;
      }

      case "run": {
        const { stepId, values } = event;
        const items = checklistFor(stepId, decisions, context)?.items ?? [];
        let delay = 0;

        for (const item of items) {
          const key = `${stepId}/${item.id}`;

          if (ran.has(key)) {
            continue;
          }

          if (item.input && !values[item.id]?.trim()) {
            later(delay, {
              type: "progress",
              stepId,
              itemId: item.id,
              status: "requires_input",
            });
            continue;
          }

          ran.add(key);
          later((delay += 300), {
            type: "progress",
            stepId,
            itemId: item.id,
            status: "in_progress",
          });
          later((delay += 700), {
            type: "progress",
            stepId,
            itemId: item.id,
            status: "completed",
            detail: item.done,
          });
        }
        return;
      }
    }
  };
};
