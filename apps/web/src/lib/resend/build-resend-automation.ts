export type ResendAutomation = Readonly<{
  name: string;
  trigger: string;
  delay?: string;
  template: string;
  from: string;
}>;

const buildGraph = ({ trigger, delay, template, from }: ResendAutomation) => {
  const start = {
    key: "start",
    type: "trigger",
    config: { event_name: trigger },
  };
  const send = {
    key: "send",
    type: "send_email",
    config: { template: { id: template }, from },
  };

  return delay
    ? {
        steps: [
          start,
          { key: "wait", type: "delay", config: { duration: delay } },
          send,
        ],
        connections: [
          { from: "start", to: "wait" },
          { from: "wait", to: "send" },
        ],
      }
    : { steps: [start, send], connections: [{ from: "start", to: "send" }] };
};

export const buildResendAutomation = (automation: ResendAutomation) => ({
  name: automation.name,
  status: "disabled",
  ...buildGraph(automation),
});
