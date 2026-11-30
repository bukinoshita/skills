---
name: welcome-emails
description: Create and deploy a welcome email for new users or customers using Resend, from creative direction to automated delivery.
metadata:
  version: "2.0.0"
---

# Welcome email

A welcome email has one job: get a new user to their first meaningful action, and make them feel a person is behind the product.

Make decisions wherever context provides a good answer. Give the user control where multiple valid creative outcomes exist.

When an interactive wizard is available, present each step through it and wait for the user's decision before continuing. Otherwise, follow the same steps in conversation.

## 1. Understand

Read the codebase before asking questions.

Learn:

- **Product:** what it does, who it's for, and why customers sign up.
- **Tone:** examples and characteristics from existing copy.
- **Brand:** colors, typography, logo, imagery, and design language.
- **Journey:** the shortest path to the customer's first moment of value.
- **Infrastructure:** existing email templates, contacts, events, and sending configuration.

Distinguish setup from value. Creating an API key is setup. Sending the first email is value.

For ecommerce, help customers discover something worth buying. For other businesses, identify what the customer's first meaningful win looks like.

Summarize what you learned. Ask only for missing information that would change the outcome.

Never invent product features, brand details, links, or offers.

## 2. Content direction

Generate 3 distinct approaches based on the context.

For each, show:

- **Name:** a short, memorable name.
- **Intent:** what the email aims to accomplish.
- **Preview:** a short example of the actual copy.
- **Sender:** who the email comes from.
- **Structure:** how the content is organized.
- **Primary action:** what the recipient should do.
- **Reply strategy:** whether and how to invite a reply.

Recommend one and briefly explain why.

Infer the sender and other details based on what builds trust and supports the intended action. Use historical performance data when available.

Let the user choose, combine, or refine the directions.

Generate options from the context, not a fixed menu. A personal note, quick start, and first win are examples, not required options.

## 3. Visual direction

Generate 3 visual treatments using the extracted brand identity.

Keep the selected content consistent across all options so the user can focus on the visual differences.

Explore:

- Layout and spacing.
- Typography and hierarchy.
- Color and visual emphasis.
- Logo and imagery.
- Level of brand expression.

Show a preview of each treatment using the best available rendering capability.

Recommend one. Let the user choose, combine, or refine.

Content and visual direction are independent. A personal note can be strongly branded, and a product-led email can be visually minimal.

Respect the existing brand. Explore how to express it, not how to redesign it.

If previously approved visual treatments exist, offer to reuse them.

## 4. Compose

Combine the selected directions into a complete email.

- Include subject and preview text.
- Write in the product's voice.
- Write like a person, not a newsletter.
- Use short sentences and one idea per paragraph.
- Focus on one meaningful action or a few related steps.
- Invite a reply when a conversation would be valuable.
- Include offers only when they already exist.
- Use responsive, email-safe layouts.
- Include appropriate unsubscribe and sender information.

Infer details instead of asking the user to configure everything individually.

Everything is editable. Let the user refine the complete email and get approval before publishing.

## 5. Deploy

Use Resend to turn the email into a working experience. Use the Resend MCP server when connected; otherwise the Resend API or CLI.

Inspect and reuse existing resources before creating new ones.

Let the user choose where the email lives:

- **In Resend:** a published template sent by an automation. Editable in the dashboard without a code change.
- **In the codebase:** an email file sent by the application. Versioned and reviewed with the product.

Recommend one. Prefer the codebase when the project already keeps its emails in code, and Resend otherwise.

### In Resend

- **Template:** create the approved email, then publish it. Automations can only send published templates. Declare each personalized value as a template variable with a fallback, written as `{{{NAME}}}`. Add `{{{RESEND_UNSUBSCRIBE_URL}}}` to the template; Resend does not add an unsubscribe link for you.
- **Topic:** reuse or create an onboarding topic and set it as `topic_id` on the send step. Opted-out contacts are skipped. Globally unsubscribed contacts never receive automation emails.
- **Event:** reuse or create a signup event such as `user.created`, with a schema for any payload the email needs. Send it from the application with the new user's email. Resend creates the contact when the run starts if it does not exist.
- **Automation:** trigger → optional delay → send email. Set `from`, `subject`, and `replyTo` on the send step. Map template variables there from `contact.*` or `event.*`; templates cannot read contact fields directly.
- **Inbox:** if inviting replies, use a monitored Resend Inbox address as reply-to. Its domain must be verified for receiving, or use forwarding.

Resend starts a run for every matching event and does not deduplicate. If the event cannot be guaranteed to fire once, add a condition step on a contact property that the automation sets after sending.

Create the automation disabled. Leave it disabled until testing is complete and the user approves activation.

### In the codebase

- **Email:** write it in the project's existing email stack, preferring React Email when no convention exists. Personalize with props and fallbacks.
- **Send:** call the Resend API from the code path that creates the account. Set the sender, subject, and reply-to there.
- **Timing:** schedule the send instead of sending immediately when a delay is wanted, for example `in 1 min`.
- **Duplicates:** pass an idempotency key derived from the user, such as `welcome-email/<user id>`. Keys expire after 24 hours, so also record that the welcome was sent if signup can be retried later.
- **Topic:** pass the onboarding topic on the send. A send to an opted-out contact is not delivered and is marked as failed.
- **Unsubscribe:** use the project's existing unsubscribe link and headers. Do not invent one.

Do not merge or deploy the sending code until testing is complete and the user approves.

### Both paths

Prevent duplicate welcome emails. Trigger once, from the code path that creates the account. Contact imports, profile updates, and repeat logins should not trigger it.

If the signup trigger is missing, implement or show where to add it in the codebase.

Choose timing based on the customer journey. Default to a one-minute delay for personal welcome notes.

## 6. Verify

Verify:

- Sending domain and sender address.
- Links and variable fallbacks.
- Email rendering.
- Subscription preferences.
- Trigger behavior and duplicate protection.
- Reply-to address.

Send a test of the email to a confirmed recipient.

In Resend: a disabled automation ignores events, so the trigger can only be tested once it is enabled. Get explicit approval before enabling it. Then send the signup event for the test recipient and inspect the automation run, including the reason for any failed or skipped step.

In the codebase: run the signup path locally or in a test environment with the test recipient, trigger it twice, and confirm exactly one email was sent. Get explicit approval before the code ships.

Summarize what was created, link to the resources, and highlight anything that remains incomplete.

If a tool or connection is unavailable, provide the implementation and explain how to finish the setup. Never claim an operation succeeded when it could not be verified.

Measure success by whether recipients reach their first moment of value. Opens, clicks, and replies are supporting signals.

## Reference

Subject: We started Resend because we wanted a better email API for developers.

> Hey,
>
> My name is Zeno. I'm the founder and CEO of Resend.
>
> We started Resend because we wanted a better email API. A simple, fast, and elegant interface that *just works*.
>
> Here are 3 tips to get started.
> 1. Send your first email (link)
> 2. Add your domain (link)
> 3. Check the docs (link)
>
> **P.S.: Why did you sign up? What brought you here?**
> Hit "Reply" and let me know. We read and reply to every email.
>
> Cheers,
> Zeno

Why it works: a real person, the reason the product exists in one line, three concrete actions, and a question that starts a conversation.

Use this as a reference for intention and simplicity, not as a fixed template.
