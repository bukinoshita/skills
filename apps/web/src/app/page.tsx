import { createResendEntities } from "./create-resend-entities";
import { getConnections } from "./get-connections";
import { loadSetup } from "./load-setup";
import { OneClickSetup } from "./one-click-setup";
import { openPullRequest } from "./open-pull-request";
import styles from "./page.module.css";

const skill = "welcome-emails";

export const maxDuration = 300;

const Page = () => (
  <main className={styles.main}>
    <OneClickSetup
      skill={skill}
      loadSetupAction={loadSetup.bind(null, skill)}
      getConnectionsAction={getConnections}
      createResendEntitiesAction={createResendEntities.bind(null, skill)}
      openPullRequestAction={openPullRequest.bind(null, skill)}
    />
  </main>
);

export default Page;
