import { getConnections } from "./get-connections";
import { loadSetup } from "./load-setup";
import { OneClickSetup } from "./one-click-setup";
import styles from "./page.module.css";

const skill = "welcome-emails";

const Page = () => (
  <main className={styles.main}>
    <OneClickSetup
      skill={skill}
      loadSetupAction={loadSetup.bind(null, skill)}
      getConnectionsAction={getConnections}
    />
  </main>
);

export default Page;
