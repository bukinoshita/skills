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
import type { AgentContext } from ".";

// GENERATED from apps/server/skills/welcome-emails/SKILL.md. The skill is the
// source of truth: when it changes, regenerate this file with
// /generate-wizard welcome-emails instead of editing it by hand.
//
// It is the skill's wizard as a script: the steps the skill describes, each
// as one of the wizard's components, filled with sample content for a
// made-up product. It answers the same events a live agent would, so the
// wizard cannot tell the difference.

// The sha256 of the SKILL.md this file was generated from. A test compares
// it with the file on disk and fails when the skill has moved on.
export const generatedFrom =
  "dbd10447fcc3dd23fb400586f3359e0778352a255fa2786237bed463ea3b01db";

const session: Session = {
  id: "fixture-welcome-email",
  skill: { name: "welcome-emails", title: "welcome email · demo" },
  outline: [
    { id: "understand", label: "understand" },
    { id: "content", label: "content", dependsOn: ["understand"] },
    { id: "visual", label: "visual", dependsOn: ["understand", "content"] },
    { id: "compose", label: "compose", dependsOn: ["content", "visual"] },
    { id: "deploy", label: "deploy", dependsOn: ["compose"] },
    { id: "verify", label: "verify", dependsOn: ["deploy"] },
  ],
};

const importUrl = "https://app.fieldnote.example/import";
const footer =
  "Fieldnote, Inc.\nYou're receiving this because you created a Fieldnote account.";
const ana = { name: "Ana Ribeiro", email: "ana@fieldnote.example" };

const understand: Step = {
  id: "understand",
  type: "review",
  title: "Here's what I learned about Fieldnote",
  actions: { submit: "looks right", refine: true },
  groups: [
    {
      title: "Product",
      fields: [
        { id: "name", label: "Name", value: "Fieldnote" },
        {
          id: "what",
          label: "What it does",
          value:
            "A research repository that turns customer interview recordings into highlights a team can share.",
        },
        {
          id: "audience",
          label: "Who it's for",
          value: "Product managers and designers at small product teams",
        },
        {
          id: "why",
          label: "Why they sign up",
          value:
            "They have hours of recordings and no time to rewatch them, so insights get lost.",
        },
      ],
    },
    {
      title: "Journey",
      fields: [
        {
          id: "value",
          label: "First win",
          value: "Seeing highlights from their first imported interview",
        },
        { id: "action", label: "First action", value: importUrl },
        {
          id: "setup",
          label: "Not the win",
          value: "Inviting teammates and connecting a calendar are setup",
        },
      ],
    },
    {
      title: "Tone",
      fields: [
        {
          id: "voice",
          label: "Voice",
          value: "Plain, warm, first person. Short sentences.",
        },
        {
          id: "example",
          label: "From the site",
          value: "“Stop losing what your customers told you.”",
        },
      ],
    },
    {
      title: "Brand",
      fields: [
        { id: "ink", label: "Ink", kind: "color", value: "#1b1b18" },
        { id: "paper", label: "Paper", kind: "color", value: "#f6f3ec" },
        { id: "accent", label: "Accent", kind: "color", value: "#c8451f" },
        {
          id: "type",
          label: "Typography",
          value: "Serif headings, system sans for body",
        },
        { id: "logo", label: "Logo", value: "Wordmark only, no symbol" },
      ],
    },
    {
      title: "Infrastructure",
      fields: [
        {
          id: "domain",
          label: "Sending domain",
          value: "fieldnote.example, verified in Resend",
        },
        {
          id: "existing",
          label: "Already there",
          value: "An “onboarding” topic. No welcome email yet.",
        },
        {
          id: "signup",
          label: "Signup code",
          value: "createUser() in src/server/users.ts",
        },
        { id: "founder", label: "Founder", value: "Ana Ribeiro, co-founder" },
      ],
    },
  ],
};

// Three ways to welcome someone, as positions on a knob. It starts on the
// one the agent recommends.
const directions = [
  {
    id: "founder-note",
    label: "Founder's note",
  },
  {
    id: "five-minutes",
    label: "Quick start",
  },
  {
    id: "one-question",
    label: "One question",
  },
];

const directionDial: Dial = {
  id: "direction",
  label: "Direction",
  type: "radial",
  value: "founder-note",
  options: directions,
};

const voiceDial: Dial = {
  id: "voice",
  label: "Voice",
  type: "pad",
  x: ["Formal", "Casual"],
  y: ["Brief", "Detailed"],
  value: { x: 0.75, y: 0.5 },
};

// Where the voice pad sits decides the greeting, the sign-off, and how much
// the email says. A real agent would rewrite the copy; the demo assembles it.
type Voice = { readonly casual: boolean; readonly length: -1 | 0 | 1 };

const voiceOf = (dials: DialValues): Voice => {
  const { x, y } =
    typeof dials.voice === "object" ? dials.voice : { x: 0.75, y: 0.5 };

  return { casual: x >= 0.4, length: y < 0.34 ? -1 : y > 0.66 ? 1 : 0 };
};

const text = (...paragraphs: string[]): Email["blocks"] =>
  paragraphs.map((paragraph) => ({ type: "text", text: paragraph }));

const emails: Record<string, (voice: Voice) => Email> = {
  "founder-note": ({ casual, length }) => ({
    from: ana,
    replyTo: ana.email,
    subject: "Why we built Fieldnote",
    previewText: "And the one thing worth doing in your first five minutes.",
    blocks: [
      ...text(
        casual ? "Hey," : "Hello,",
        "I'm Ana, one of the founders of Fieldnote.",
      ),
      ...(length < 0
        ? []
        : text(
            "We built it after losing the same customer insight three times. It was sitting in a recording nobody had time to rewatch.",
          )),
      ...(length > 0
        ? text(
            "So Fieldnote listens for you. It finds the moments that matter in a recording and turns each one into a highlight with a link.",
          )
        : []),
      ...text(
        "The fastest way to see what Fieldnote does is to give it one interview. Upload a recording and you'll have highlights you can share in about five minutes.",
      ),
      { type: "button", label: "Import your first interview", url: importUrl },
      ...text(
        "**P.S. What are you trying to learn from your customers right now?** Hit reply and tell me. I read every answer.",
        casual ? "Ana" : "Ana Ribeiro\nCo-founder, Fieldnote",
      ),
    ],
    footer,
  }),
  "five-minutes": ({ casual, length }) => ({
    from: { name: "Fieldnote", email: "hello@fieldnote.example" },
    replyTo: "hello@fieldnote.example",
    subject: "Your first highlight in five minutes",
    previewText: "Three steps from a raw recording to something you can share.",
    blocks: [
      { type: "heading", text: "Welcome to Fieldnote" },
      ...text(
        casual
          ? "You're three steps away from your first shareable insight."
          : "Your first shareable insight is three steps away.",
      ),
      {
        type: "list",
        items: [
          { text: "Import an interview recording", url: importUrl },
          { text: "Review the highlights Fieldnote suggests" },
          { text: "Share one with your team" },
        ],
      },
      ...(length > 0
        ? text(
            "Most teams start with a recording they already have. A thirty-minute interview is plenty.",
          )
        : []),
      { type: "button", label: "Import an interview", url: importUrl },
      ...(length < 0
        ? []
        : text("Stuck? Reply to this email and a person on our team will help.")),
    ],
    footer,
  }),
  "one-question": ({ casual, length }) => ({
    from: ana,
    replyTo: ana.email,
    subject: "What are you trying to learn?",
    previewText: "One question, and I read every reply.",
    blocks: [
      ...text(
        casual ? "Hey," : "Hello,",
        "I'm Ana, one of the founders of Fieldnote. Thanks for signing up.",
        "**One question: what are you trying to learn from your customers right now?**",
      ),
      ...(length < 0
        ? []
        : text(
            "Reply with a sentence or two. I'll point you to the fastest way to get there in Fieldnote.",
          )),
      ...(length > 0
        ? text(
            "It can be as rough as “why do people stop using us after a week”. Rough questions are the useful ones.",
          )
        : []),
      ...text("If you'd rather dive in, start by importing one interview."),
      { type: "button", label: "Import an interview", url: importUrl },
      ...text(casual ? "Ana" : "Ana Ribeiro\nCo-founder, Fieldnote"),
    ],
    footer,
  }),
};

const brand = {
  brand: "Fieldnote",
  text: "#1b1b18",
  accent: "#c8451f",
  onAccent: "#ffffff",
  align: "left",
} as const;

const themes: Record<string, EmailTheme> = {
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
    background: "#f6f3ec",
    surface: "#fffdf8",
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
    background: "#1b1b18",
    surface: "#fffdf8",
    muted: "#a3a096",
    header: "band",
    button: "solid",
    radius: 14,
    spacing: 48,
    fontSize: 16,
  },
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

type Decisions = Readonly<Record<string, Response>>;

const dialsOf = (response: Response | undefined): DialValues =>
  response?.type === "artifact" ? (response.dials ?? {}) : {};

const pick = (dial: Dial, dials: DialValues) => {
  const value = dials[dial.id] ?? dial.value;

  return typeof value === "string" ? value : "";
};

// The copy for a position of the direction knob and the voice pad.
const write = (dials: DialValues) =>
  (emails[pick(directionDial, dials)] ?? emails["founder-note"])?.(
    voiceOf(dials),
  ) as Email;

// What the user approved on the content step, edits included.
const emailIn = (decisions: Decisions) => {
  const decision = decisions.content;

  return decision?.type === "artifact" ? decision.email : write({});
};

// The look the user settled on in the visual step, fine tuning included.
const themeIn = (decisions: Decisions) => {
  const decision = decisions.visual;

  return decision?.type === "artifact"
    ? decision.theme
    : (themes.editorial as EmailTheme);
};

const composed = (decisions: Decisions) => {
  const decision = decisions.compose;
  const send = pick(sendDial, dialsOf(decision));

  return {
    email: decision?.type === "artifact" ? decision.email : emailIn(decisions),
    delay: delays.find(({ id }) => id === send)?.label ?? "1 minute",
  };
};

const waitFor = (delay: string) => {
  if (delay === "Right away") {
    return "no wait";
  }

  return delay === "Next morning"
    ? "wait until the next morning"
    : `wait ${delay}`;
};

const sender = ({ from }: Email) => `${from.name} <${from.email}>`;

const deployItems = [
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
    detail: "user.created, wait 1 minute, send “welcome”.",
    done: "Created, disabled.",
  },
  {
    id: "pr",
    title: "Pull request",
    detail: "Fire user.created in createUser().",
    done: "Opened, waiting for your review.",
  },
  {
    id: "inbox",
    title: "Reply inbox",
    done: "Replies go to this inbox.",
    input: { label: "Where should replies go?", placeholder: ana.email },
  },
];

// `draft` is the step as the user has it right now, when a dial asked for it
// to be made again. Without one, the step starts from the agent's defaults.
const buildStep = (
  stepId: string,
  decisions: Decisions,
  { repository }: AgentContext,
  draft?: Response,
): Step | undefined => {
  const dials = dialsOf(draft);

  switch (stepId) {
    case "understand":
      return repository && understand.type === "review"
        ? {
            ...understand,
            groups: understand.groups.map((group) =>
              group.title === "Infrastructure"
                ? {
                    ...group,
                    fields: [
                      { id: "repository", label: "Repository", value: repository },
                      ...group.fields,
                    ],
                  }
                : group,
            ),
          }
        : understand;

    case "content":
      return {
        id: "content",
        type: "preview",
        title: "What should the email say?",
        actions: { submit: "use this copy", refine: true },
        dials: [directionDial, voiceDial],
        email: write(dials),
        // the words are the subject here, so the look stays out of the way.
        theme: themes.letter as EmailTheme,
      };

    case "visual":
      return {
        id: "visual",
        type: "preview",
        title: "How should it look?",
        actions: { submit: "use this look", refine: true },
        dials: [treatmentDial, ...lookDials],
        email: emailIn(decisions),
        theme: (themes[pick(treatmentDial, dials)] ??
          themes.editorial) as EmailTheme,
      };

    case "compose":
      return {
        id: "compose",
        type: "editor",
        title: "Your welcome email",
        actions: { submit: "approve email", refine: true },
        dials: [sendDial],
        email: emailIn(decisions),
        theme: themeIn(decisions),
      };

    case "deploy":
      return {
        id: "deploy",
        type: "checklist",
        title: "Set it up in Resend",
        description: "Created disabled. Nothing reaches a customer yet.",
        actions: { submit: "create in resend" },
        items: deployItems.map(({ id, title, detail, input }) => ({
          id,
          title,
          detail:
            id === "automation"
              ? `user.created, ${waitFor(composed(decisions).delay)}, send “welcome”.`
              : id === "pr" && repository
                ? `In ${repository}: fire user.created in createUser().`
                : detail,
          input,
          status: input ? "requires_input" : "pending",
        })),
      };

    case "verify": {
      const { email, delay } = composed(decisions);
      const deploy = decisions.deploy;
      const inbox =
        (deploy?.type === "values" ? deploy.values.inbox : undefined) ??
        email.replyTo ??
        email.from.email;

      return {
        id: "verify",
        type: "approval",
        title: "Turn on the welcome email?",
        description: "Every new signup gets this email from now on.",
        actions: { submit: "enable automation" },
        summary: [
          { label: "Trigger", value: "user.created, fired once by createUser()" },
          {
            label: "Sends",
            value: delay === "Right away" ? delay : `${delay} after signup`,
          },
          { label: "Email", value: email.subject },
          { label: "From", value: sender(email) },
          { label: "Replies", value: inbox },
          {
            label: "Checks",
            value:
              "Domain verified. Links resolve. Variable fallbacks set. Unsubscribe link present.",
          },
        ],
      };
    }
  }
};

export const createWelcomeEmailAgent = (context: AgentContext): Agent => {
  const decisions: Record<string, Response> = {};
  const generating = new Set<string>();
  const deployed = new Set<string>();

  return (event, emit) => {
    const later = (delay: number, message: AgentMessage) =>
      setTimeout(() => emit(message), delay);

    switch (event.type) {
      case "ready":
        Object.assign(decisions, event.completed);
        later(0, { type: "session", session });
        return;

      case "navigate": {
        const { stepId } = event;

        if (!event.needsStep || generating.has(stepId)) {
          return;
        }

        const step = buildStep(stepId, decisions, context);

        if (!step) {
          later(0, {
            type: "error",
            stepId,
            message: `the demo has no data for "${stepId}".`,
          });
          return;
        }

        generating.add(stepId);

        if (stepId === "deploy") {
          deployed.clear();
        }

        setTimeout(() => {
          generating.delete(stepId);
          emit({ type: "step", step });
        }, 700);
        return;
      }

      case "submit": {
        const { stepId, response } = event;

        decisions[stepId] = response;

        if (response.type === "approval" && response.approved) {
          const step = buildStep(stepId, decisions, context);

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
        }
        return;
      }

      case "tune": {
        const step = buildStep(event.stepId, decisions, context, event.response);

        if (step) {
          later(150, { type: "step", step });
        }
        return;
      }

      case "refine":
        later(500, {
          type: "error",
          stepId: event.stepId,
          message:
            "the demo runs on fixed data, so it can't act on written instructions yet.",
        });
        return;

      case "run": {
        const { stepId, values } = event;
        let delay = 0;

        for (const item of deployItems) {
          if (deployed.has(item.id)) {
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

          deployed.add(item.id);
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
