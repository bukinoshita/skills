import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import page from "../../page.module.css";
import styles from "../../setup.module.css";

export const metadata: Metadata = {
  title: "github app — skills",
};

const SetupGithubPage = () => {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  const slug = process.env.GITHUB_APP_SLUG;

  return (
    <main className={page.main}>
      {slug ? (
        <div className={styles.panel}>
          <h1 className={styles.label}>the github app is set up.</h1>

          <p className={styles.hint}>
            it is called {slug}, and its keys are in apps/web/.env.local.
          </p>

          <Link href="/" className={styles.link}>
            back to skills
          </Link>
        </div>
      ) : (
        <form action="/api/setup/github/start" className={styles.panel}>
          <h1 className={styles.label}>create the github app</h1>

          <p className={styles.hint}>
            people install it on the repository that gets the pull request. it
            is created on your github account, and its keys are saved to
            apps/web/.env.local.
          </p>

          <label htmlFor="production" className={styles.hint}>
            production url, if the app is deployed
          </label>

          <input
            id="production"
            name="production"
            type="url"
            placeholder="https://skills.example.com"
            autoComplete="off"
            className={styles.field}
          />

          <button type="submit" className={styles.button}>
            create github app
          </button>
        </form>
      )}
    </main>
  );
};

export default SetupGithubPage;
