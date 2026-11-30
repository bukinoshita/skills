"use client";

import { useState } from "react";
import { type AgentContext, fixtureAgents } from "@/wizard/fixtures";
import { Wizard } from "@/wizard/renderer";
import { createLocalTransport } from "@/wizard/transport";

type FixtureWizardProps = AgentContext & {
  // a skill the page has already found in `fixtureAgents`.
  readonly skill: string;
};

// For now each skill's agent is a script running in the page. Swapping in a
// real agent means passing a different transport, and nothing else: the
// wizard itself never learns which skill it is running.
export const FixtureWizard = ({ skill, repository }: FixtureWizardProps) => {
  const [transport] = useState(() => {
    const createAgent = fixtureAgents[skill];

    return createAgent
      ? createLocalTransport(createAgent({ repository }))
      : undefined;
  });

  return transport ? <Wizard transport={transport} name={skill} /> : null;
};
