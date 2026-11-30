export const escapeHtml = (text: string): string =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

export const renderDocument = (body: string, status = 200): Response =>
  new Response(
    `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>skills</title>
    <style>
      :root { color-scheme: light dark; }
      body { display: grid; min-height: 100svh; margin: 0; place-content: center; gap: 12px; font: 14px system-ui, sans-serif; text-align: center; }
      p { margin: 0; }
      a { color: inherit; }
    </style>
  </head>
  <body>
    ${body}
  </body>
</html>
`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
