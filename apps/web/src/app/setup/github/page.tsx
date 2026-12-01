import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fetchGithubAppVisibility } from "@/lib/github/fetch-github-app-visibility";
import { getGithubUrls } from "@/lib/github/get-github-urls";
import page from "../../page.module.css";
import styles from "../../setup.module.css";

export const metadata: Metadata = {
  title: "github app — skills",
};

const SetupGithubPage = async () => {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  const slug = process.env.GITHUB_APP_SLUG;
  const { url, apiUrl } = getGithubUrls();
  const visibility = slug
    ? await fetchGithubAppVisibility(apiUrl, slug)
    : undefined;

  return (
    <main className={page.main}>
      {slug ? (
        <div className={styles.panel}>
          <h1 className={styles.label}>the github app is set up.</h1>

          <p className={styles.hint}>
            it is called {slug}, and its keys are in apps/web/.env.local.
          </p>

          {visibility === "private" ? (
            <>
              <p className={styles.hint}>
                it is private: only the account that owns it can install it. for
                people to install it on their own account or on an organization,
                choose "make public" under "advanced" in its settings.
              </p>

              <a
                href={`${url}/settings/apps/${slug}/advanced`}
                target="_blank"
                rel="noreferrer"
                className={styles.link}
              >
                make it public on github
              </a>
            </>
          ) : null}

          <p className={styles.hint}>
            an agent signs in with it, once "enable device flow" is turned on in
            its settings. github leaves that to you.
          </p>

          <a
            href={`${url}/settings/apps/${slug}`}
            target="_blank"
            rel="noreferrer"
            className={styles.link}
          >
            open its settings on github
          </a>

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

          <p className={styles.hint}>
            it is public: any account or organization on github can install it.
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
