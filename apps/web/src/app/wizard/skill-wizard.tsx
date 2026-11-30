"use client";

import { useState } from "react";
import { fixtureAgents } from "@/wizard/fixtures";
import { Wizard } from "@/wizard/renderer";
import { createLocalTransport } from "@/wizard/transport";
import { generateContent } from "./generate-content";

type SkillWizardProps = {
  // a skill the page has already found in `fixtureAgents`.
  readonly skill: string;
  // the repository chosen in the connect step, when there is one.
  readonly repository: string | undefined;
};

// Runs a skill's flow in the page and gives it a way to ask a model for
// content. The wizard itself never learns which skill it is running: swapping
// in a remote agent means passing a different transport, and nothing else.
export const SkillWizard = ({ skill, repository }: SkillWizardProps) => {
  const [transport] = useState(() => {
    const createAgent = fixtureAgents[skill];

    return createAgent
      ? createLocalTransport(
          createAgent({
            repository,
            generate: (slot, input) => generateContent(skill, slot, input),
          }),
        )
      : undefined;
  });

  return transport ? <Wizard transport={transport} name={skill} /> : null;
};
