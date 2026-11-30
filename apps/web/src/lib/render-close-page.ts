import { connectChannel, type Provider } from "./connect-channel";
import { renderDocument } from "./render-document";

type Outcome = Readonly<{ provider: Provider; connected: boolean }>;

export const renderClosePage = (
  { provider, connected }: Outcome,
  status = 200,
): Response => {
  const text = connected
    ? `${provider} connected. you can close this window.`
    : `${provider} couldn't be connected. close this window and try again.`;

  return renderDocument(
    `<p>${text}</p>
    <a href="/">back to skills</a>
    <script>
      new BroadcastChannel(${JSON.stringify(connectChannel)}).postMessage(${JSON.stringify({ provider, connected })});
      window.close();
    </script>`,
    status,
  );
};
