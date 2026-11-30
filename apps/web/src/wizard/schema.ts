import { z } from "zod";

// The contract between an agent and the wizard. The agent sends data shaped
// like this; the wizard owns every component that renders it.

const id = z.string().min(1);
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const font = z.enum(["sans", "serif", "mono"]);

// Addresses and links stay plain strings so a half-typed edit is still a valid
// document. Links are checked where they are rendered.
const emailBlockSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("heading"), text: z.string() }),
  z.strictObject({ type: z.literal("text"), text: z.string() }),
  z.strictObject({
    type: z.literal("button"),
    label: z.string(),
    url: z.string(),
  }),
  z.strictObject({
    type: z.literal("list"),
    items: z.array(
      z.strictObject({ text: z.string(), url: z.string().optional() }),
    ),
  }),
  z.strictObject({ type: z.literal("divider") }),
]);

const emailSchema = z.strictObject({
  from: z.strictObject({ name: z.string(), email: z.string() }),
  replyTo: z.string().optional(),
  subject: z.string(),
  previewText: z.string(),
  blocks: z.array(emailBlockSchema),
  footer: z.string(),
});

export const emailThemeSchema = z.strictObject({
  brand: z.string(),
  font,
  headingFont: font,
  background: color,
  surface: color,
  text: color,
  muted: color,
  accent: color,
  onAccent: color,
  align: z.enum(["left", "center"]),
  header: z.enum(["none", "wordmark", "band"]),
  button: z.enum(["solid", "outline", "link"]),
  // pixels.
  radius: z.number().min(0).max(24),
  spacing: z.number().min(8).max(64),
  fontSize: z.number().min(12).max(22),
});

// A dial is one thing the user can tune by feel instead of by choosing.
// Bound to a theme property, it restyles the email as it moves. Unbound, its
// value goes back to the agent, which sends the artifact again to match.
const dialBase = {
  id,
  label: z.string().min(1),
  bind: z
    .enum([
      "radius",
      "spacing",
      "fontSize",
      "font",
      "headingFont",
      "header",
      "button",
      "align",
      "accent",
    ])
    .optional(),
};

const dialOptions = z.array(z.strictObject({ id, label: z.string().min(1) }));

// both axes run from 0 to 1.
const point = z.strictObject({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});

// the names of an axis's two ends, low then high.
const axis = z.tuple([z.string().min(1), z.string().min(1)]);

const dialSchema = z.discriminatedUnion("type", [
  z.strictObject({
    ...dialBase,
    type: z.literal("slider"),
    min: z.number(),
    max: z.number(),
    step: z.number().positive().optional(),
    unit: z.string().optional(),
    value: z.number().optional(),
  }),
  z.strictObject({
    ...dialBase,
    type: z.literal("radial"),
    options: dialOptions.min(2).max(8),
    value: id.optional(),
  }),
  z.strictObject({
    ...dialBase,
    type: z.literal("segmented"),
    options: dialOptions.min(2).max(4),
    value: id.optional(),
  }),
  z.strictObject({
    ...dialBase,
    type: z.literal("pad"),
    x: axis,
    y: axis,
    value: point.optional(),
  }),
  z.strictObject({
    ...dialBase,
    type: z.literal("color"),
    value: color.optional(),
  }),
]);

const dials = z.array(dialSchema).optional();
const dialValues = z.record(z.string(), z.union([z.number(), z.string(), point]));

const actionsSchema = z.strictObject({
  // label of the primary action. defaults to "continue".
  submit: z.string().min(1).optional(),
  // the user may ask for changes in their own words.
  refine: z.boolean().optional(),
  // the user may select more than one option.
  combine: z.boolean().optional(),
});

const base = {
  id,
  title: z.string().min(1),
  description: z.string().optional(),
  actions: actionsSchema.optional(),
};

const reviewSchema = z.strictObject({
  ...base,
  type: z.literal("review"),
  groups: z.array(
    z.strictObject({
      title: z.string().min(1),
      fields: z.array(
        z.strictObject({
          id,
          label: z.string().min(1),
          value: z.string(),
          kind: z.enum(["text", "color"]).optional(),
        }),
      ),
    }),
  ),
});

// Options to compare and pick between. A choice never carries dials: a step
// asks the user to choose or to tune, and the agent decides which.
const choiceSchema = z.strictObject({
  ...base,
  type: z.literal("choice"),
  recommended: id.optional(),
  options: z
    .array(
      z.strictObject({
        id,
        title: z.string().min(1),
        // what the option is, when there is no copy or artifact to show it.
        description: z.string().optional(),
        // a few lines of the actual copy. this is what the option leads with.
        preview: z.string().optional(),
        metadata: z.record(z.string(), z.string()).optional(),
        // the option rendered for real, for comparing side by side.
        artifact: z
          .strictObject({ email: emailSchema, theme: emailThemeSchema })
          .optional(),
      }),
    )
    .min(1),
});

// The artifact and the dials that tune it. A preview is for looking and
// tuning; an editor also lets the user rewrite the words.
const artifact = { email: emailSchema, theme: emailThemeSchema, dials };

const previewSchema = z.strictObject({
  ...base,
  ...artifact,
  type: z.literal("preview"),
});

const editorSchema = z.strictObject({
  ...base,
  ...artifact,
  type: z.literal("editor"),
});

const itemStatus = z.enum([
  "pending",
  "in_progress",
  "completed",
  "failed",
  "requires_input",
]);

const checklistSchema = z.strictObject({
  ...base,
  type: z.literal("checklist"),
  items: z
    .array(
      z.strictObject({
        id,
        title: z.string().min(1),
        detail: z.string().optional(),
        status: itemStatus,
        input: z
          .strictObject({
            label: z.string().min(1),
            placeholder: z.string().optional(),
          })
          .optional(),
      }),
    )
    .min(1),
});

const approvalSchema = z.strictObject({
  ...base,
  type: z.literal("approval"),
  summary: z.array(z.strictObject({ label: z.string(), value: z.string() })),
  result: z
    .strictObject({
      status: z.enum(["completed", "failed"]),
      detail: z.string(),
    })
    .optional(),
});

export const stepSchema = z.discriminatedUnion("type", [
  reviewSchema,
  choiceSchema,
  previewSchema,
  editorSchema,
  checklistSchema,
  approvalSchema,
]);

const values = z.record(z.string(), z.string());

// What the user decided on a step. Four shapes cover the six components.
export const responseSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("values"), values }),
  z.strictObject({ type: z.literal("selection"), selected: z.array(id) }),
  z.strictObject({
    type: z.literal("artifact"),
    email: emailSchema,
    theme: emailThemeSchema,
    dials: dialValues.optional(),
  }),
  z.strictObject({ type: z.literal("approval"), approved: z.boolean() }),
]);

export const sessionSchema = z.strictObject({
  id,
  skill: z.strictObject({ name: id, title: z.string().min(1) }),
  // The skill's steps, in order. `dependsOn` names earlier steps whose
  // decisions this one is generated from.
  outline: z
    .array(
      z.strictObject({
        id,
        label: z.string().min(1),
        dependsOn: z.array(id).optional(),
      }),
    )
    .min(1),
});

export const agentMessageSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("session"), session: sessionSchema }),
  z.strictObject({ type: z.literal("step"), step: stepSchema }),
  z.strictObject({
    type: z.literal("progress"),
    stepId: id,
    itemId: id,
    status: itemStatus,
    detail: z.string().optional(),
  }),
  z.strictObject({
    type: z.literal("error"),
    stepId: id.optional(),
    message: z.string().min(1),
  }),
]);

const completed = z.record(z.string(), responseSchema);

export const wizardEventSchema = z.discriminatedUnion("type", [
  // sent once on connect, with any decisions restored from a previous visit.
  z.strictObject({
    type: z.literal("ready"),
    sessionId: id.optional(),
    completed,
  }),
  // the user is now on this step. `needsStep` asks the agent to provide it.
  z.strictObject({
    type: z.literal("navigate"),
    stepId: id,
    needsStep: z.boolean(),
  }),
  z.strictObject({
    type: z.literal("submit"),
    stepId: id,
    response: responseSchema,
  }),
  z.strictObject({
    type: z.literal("refine"),
    stepId: id,
    instructions: z.string().min(1),
  }),
  // a dial only the agent can interpret moved. the response is the draft as
  // it stands; the agent answers with the step, regenerated to match.
  z.strictObject({
    type: z.literal("tune"),
    stepId: id,
    response: responseSchema,
  }),
  // execute a checklist.
  z.strictObject({ type: z.literal("run"), stepId: id, values }),
]);

export const wizardStateSchema = z.strictObject({
  session: sessionSchema.optional(),
  current: id.optional(),
  steps: z.record(z.string(), stepSchema),
  // selections and edits as the user works.
  responses: completed,
  // responses as last submitted. its keys are the completed steps.
  completed,
  // steps waiting on the agent: for a revision that replaces the draft, or
  // for a tune that regenerates the artifact under the user's dials.
  waiting: z.record(z.string(), z.enum(["revise", "tune"])),
  error: z
    .strictObject({ stepId: id.optional(), message: z.string() })
    .optional(),
});

export type Email = z.infer<typeof emailSchema>;
export type EmailBlock = z.infer<typeof emailBlockSchema>;
export type EmailTheme = z.infer<typeof emailThemeSchema>;
export type Dial = z.infer<typeof dialSchema>;
export type DialOf<Type extends Dial["type"]> = Extract<Dial, { type: Type }>;
export type DialValue = z.infer<typeof dialValues>[string];
export type DialValues = z.infer<typeof dialValues>;
export type Step = z.infer<typeof stepSchema>;
export type StepOf<Type extends Step["type"]> = Extract<Step, { type: Type }>;
export type ItemStatus = z.infer<typeof itemStatus>;
export type Response = z.infer<typeof responseSchema>;
export type ResponseOf<Type extends Response["type"]> = Extract<
  Response,
  { type: Type }
>;
export type Session = z.infer<typeof sessionSchema>;
export type AgentMessage = z.infer<typeof agentMessageSchema>;
export type WizardEvent = z.infer<typeof wizardEventSchema>;
export type WizardState = z.infer<typeof wizardStateSchema>;
