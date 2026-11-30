import { AgentSetup } from "./agent-setup";
import { createResendEntities } from "./create-resend-entities";
import { getConnections } from "./get-connections";
import { loadSetup } from "./load-setup";
import { OneClickSetup } from "./one-click-setup";
import { openPullRequest } from "./open-pull-request";
import page from "./page.module.css";
import styles from "./setup.module.css";

const skill = "welcome-emails";

export const maxDuration = 300;

const Page = () => (
  <main className={page.main}>
    <div className={styles.triggers}>
      <OneClickSetup
        skill={skill}
        loadSetupAction={loadSetup.bind(null, skill)}
        getConnectionsAction={getConnections}
        createResendEntitiesAction={createResendEntities.bind(null, skill)}
        openPullRequestAction={openPullRequest.bind(null, skill)}
      />

      <AgentSetup
        skill={skill}
        loadSetupAction={loadSetup.bind(null, skill)}
        getConnectionsAction={getConnections}
      />
    </div>
  </main>
);

export default Page;
