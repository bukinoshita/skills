---
name: welcome-emails
description: Use when writing or sending the first email a user gets after signing up. Covers what a welcome email should say, an example to adapt, and how to send it with a Resend automation.
metadata:
  version: "1.0.0"
---

# Welcome emails

Write and send the email a new user receives right after they sign up.

## When to use

- A user just created an account and has not heard from you yet.
- An existing welcome email gets few opens or clicks.

## Setup

[`setup.yaml`](setup.yaml) lists the questions to ask first, what to create in Resend and the change to make in the codebase. Ask every question, then follow the sections below with the answers.

## What to include

1. **A subject that says what it is.** `Welcome to Acme, Ana` beats `Hello!`.
2. **One sentence on what they can do now.** Skip the company story.
3. **One call to action.** Link to the single next step, such as creating a first project.
4. **A way to get help.** Replies should reach an inbox that a person reads.

Keep it under 150 words, and send it within a minute of signup.

## Example

```text
Subject: Welcome to Acme, Ana

Hi Ana,

Your account is ready. Most people start by creating a project, which takes about two minutes:

https://example.com/projects/new

Stuck on anything? Reply to this email and a person will answer.

The Acme team
```

## Sending

The email lives in Resend, and the app only reports the signup:

1. A template called `welcome` holds the subject and body.
2. An automation sends that template when a `user.signed_up` event arrives.
3. The signup code fires the event once, right after it creates the user.

```ts
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

const { error } = await resend.events.send({
  event: "user.signed_up",
  email: user.email,
});

if (error) {
  console.error("welcome event failed", error.message);
}
```

The SDK returns `{ data, error }` instead of throwing, so check `error`.

## Before sending

- The `from` domain is verified.
- There is one call to action.
- Replies go to an inbox someone reads.
- The template is published and the automation is enabled.
- The event fires once per signup.
