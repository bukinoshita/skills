import type { Email, EmailBlock, EmailTheme } from "./schema";

const fonts = {
  sans: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif",
  serif: "Georgia, 'Times New Roman', Times, serif",
  mono: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
} as const;

// spacing is the padding around the content. the rest follows from it.
const gapOf = (theme: EmailTheme) => Math.round(theme.spacing / 2);
const headingOf = (theme: EmailTheme) => Math.round(theme.fontSize * 1.5);

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

// Only web links leave this file. Anything else becomes an inert anchor.
const href = (url: string) =>
  /^https?:\/\/\S+$/i.test(url) ? escapeHtml(url) : "#";

// Escaped first, so the only markup a string can produce is <br> and <strong>.
const inline = (text: string) =>
  escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\n/g, "<br>");

const renderButton = (
  block: Extract<EmailBlock, { type: "button" }>,
  theme: EmailTheme,
) => {
  const styles = {
    solid: `background:${theme.accent};color:${theme.onAccent};padding:12px 22px;border-radius:${theme.radius}px;text-decoration:none;font-weight:600;`,
    outline: `border:1px solid ${theme.accent};color:${theme.accent};padding:11px 21px;border-radius:${theme.radius}px;text-decoration:none;font-weight:600;`,
    link: `color:${theme.accent};text-decoration:underline;font-weight:600;`,
  };

  return `<a href="${href(block.url)}" style="display:inline-block;${styles[theme.button]}">${inline(block.label)}</a>`;
};

const renderBlock = (block: EmailBlock, theme: EmailTheme): string => {
  switch (block.type) {
    case "heading":
      return `<h1 style="margin:0;font-family:${fonts[theme.headingFont]};font-size:${headingOf(theme)}px;line-height:1.25;font-weight:600;">${inline(block.text)}</h1>`;
    case "text":
      return `<p style="margin:0;">${inline(block.text)}</p>`;
    case "button":
      return `<p style="margin:0;">${renderButton(block, theme)}</p>`;
    case "list":
      return `<ol style="margin:0;padding-left:22px;text-align:left;">${block.items
        .map(
          (item) =>
            `<li style="margin:4px 0;">${
              item.url
                ? `<a href="${href(item.url)}" style="color:${theme.accent};">${inline(item.text)}</a>`
                : inline(item.text)
            }</li>`,
        )
        .join("")}</ol>`;
    case "divider":
      return `<hr style="margin:0;border:0;border-top:1px solid ${theme.muted};opacity:0.3;">`;
  }
};

const renderHeader = (theme: EmailTheme) => {
  const padding = theme.spacing;
  const wordmark = `font-family:${fonts[theme.headingFont]};font-size:18px;font-weight:700;letter-spacing:-0.01em;text-align:${theme.align};`;

  if (theme.header === "band") {
    return `<tr><td style="padding:20px ${padding}px;background:${theme.accent};color:${theme.onAccent};${wordmark}">${inline(theme.brand)}</td></tr>`;
  }

  if (theme.header === "wordmark") {
    return `<tr><td style="padding:${padding}px ${padding}px 0;color:${theme.text};${wordmark}">${inline(theme.brand)}</td></tr>`;
  }

  return "";
};

// ponytail: the unsubscribe link is a placeholder. When this HTML is sent for
// real (phase 3), point it at Resend's {{{RESEND_UNSUBSCRIBE_URL}}}.
// Email-safe HTML from structured data. The agent never writes markup: every
// tag here is fixed, and every value is escaped or validated by the schema.
export const renderEmail = (email: Email, theme: EmailTheme): string => {
  const padding = theme.spacing;
  const gap = gapOf(theme);
  const rounded = theme.header === "band" ? "overflow:hidden;" : "";

  const blocks = email.blocks
    .map(
      (block, index) =>
        `<tr><td style="padding-top:${index === 0 ? 0 : gap}px;">${renderBlock(block, theme)}</td></tr>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src https: data:">
<base target="_blank">
<title>${escapeHtml(email.subject)}</title>
</head>
<body style="margin:0;background:${theme.background};">
<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(email.previewText)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${theme.background};">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${theme.surface};border-radius:${theme.radius}px;${rounded}">
${renderHeader(theme)}
<tr><td style="padding:${padding}px;font-family:${fonts[theme.font]};font-size:${theme.fontSize}px;line-height:1.6;color:${theme.text};text-align:${theme.align};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${blocks}</table>
</td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
<tr><td style="padding:20px ${padding}px 0;font-family:${fonts[theme.font]};font-size:12px;line-height:1.5;color:${theme.muted};text-align:${theme.align};">
${inline(email.footer)}<br><a href="#" style="color:${theme.muted};">Unsubscribe</a>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
};
