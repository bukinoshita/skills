"use client";

import {
  type FormEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { connectChannel, type Provider } from "@/lib/connect-channel";
import type { Connections } from "./get-connections";
import styles from "./setup.module.css";

type ConnectStepProps = {
  readonly needs: Readonly<Record<Provider, boolean>>;
  readonly connections: Connections;
  readonly repository: string | undefined;
  readonly nextLabel: string;
  readonly getConnectionsAction: () => Promise<Connections>;
  readonly onConnections: (connections: Connections) => void;
  readonly onRepository: (repository: string) => void;
  readonly onNext: (repository: string | undefined) => void;
};

type ConnectButtonProps = {
  readonly provider: Provider;
  readonly isConnecting: boolean;
  readonly onConnect: (provider: Provider) => void;
};

const focusOnceShown = (element: HTMLElement | null) => {
  element?.focus();
};

const chooseRepository = (
  { github }: Connections,
  repository: string | undefined,
): string | undefined => {
  if (github.status !== "connected") {
    return undefined;
  }

  if (repository && github.repositories.includes(repository)) {
    return repository;
  }

  return github.repositories.length === 1 ? github.repositories[0] : undefined;
};

const ConnectButton = ({
  provider,
  isConnecting,
  onConnect,
}: ConnectButtonProps) => (
  <button
    type="button"
    aria-disabled={isConnecting}
    onClick={() => onConnect(provider)}
    className={styles.connect}
  >
    {isConnecting ? "connecting\u2026" : "connect"}
  </button>
);

export const ConnectStep = ({
  needs,
  connections,
  repository,
  nextLabel,
  getConnectionsAction,
  onConnections,
  onRepository,
  onNext,
}: ConnectStepProps) => {
  const repositoryId = useId();
  const refusalId = useId();
  const [connecting, setConnecting] = useState<Provider>();
  const [refusal, setRefusal] = useState<string>();
  const watcher = useRef<number | undefined>(undefined);
  const { resend, github } = connections;
  const chosen = chooseRepository(connections, repository);

  const refresh = useCallback(() => {
    getConnectionsAction()
      .then(onConnections)
      .catch((error: unknown) => {
        console.error("[connect-step] failed to check the connections", {
          error: error instanceof Error ? error.message : error,
        });
      })
      .finally(() => setConnecting(undefined));
  }, [getConnectionsAction, onConnections]);

  useEffect(() => {
    const channel = new BroadcastChannel(connectChannel);

    channel.addEventListener("message", refresh);
    window.addEventListener("focus", refresh);

    return () => {
      channel.close();
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);

  useEffect(() => () => window.clearInterval(watcher.current), []);

  const open = (address: string) => {
    const opened = window.open(
      address,
      "skills-connect",
      "popup,width=720,height=820",
    );

    if (!opened) {
      window.location.assign(address);

      return;
    }

    window.clearInterval(watcher.current);

    watcher.current = window.setInterval(() => {
      if (opened.closed) {
        window.clearInterval(watcher.current);
        refresh();
      }
    }, 500);
  };

  const connect = (provider: Provider) => {
    if (connecting) {
      return;
    }

    setRefusal(undefined);
    setConnecting(provider);
    open(`/api/auth/${provider}/start`);
  };

  const findProblem = (): string | undefined => {
    if (needs.resend && resend.status !== "connected") {
      return "connect resend to continue.";
    }

    if (needs.github && github.status !== "connected") {
      return "connect github to continue.";
    }

    return needs.github && !chosen
      ? "choose a repository to continue."
      : undefined;
  };

  const next = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const problem = findProblem();

    if (problem) {
      setRefusal(problem);

      return;
    }

    if (chosen) {
      onRepository(chosen);
    }

    onNext(needs.github ? chosen : undefined);
  };

  return (
    <form onSubmit={next} aria-describedby={refusal ? refusalId : undefined}>
      <h3 tabIndex={-1} ref={focusOnceShown} className={styles.heading}>
        connect your accounts
      </h3>

      <ul className={styles.connections}>
        {needs.resend ? (
          <li className={styles.connection}>
            resend
            {resend.status === "connected" ? (
              <span className={styles.status}>connected</span>
            ) : null}
            {resend.status === "disconnected" ? (
              <ConnectButton
                provider="resend"
                isConnecting={connecting === "resend"}
                onConnect={connect}
              />
            ) : null}
            {resend.status === "unconfigured" ? (
              <span className={styles.status}>not set up</span>
            ) : null}
          </li>
        ) : null}

        {needs.github ? (
          <li className={styles.connection}>
            github
            {github.status === "connected" ? (
              <span className={styles.status}>{github.login}</span>
            ) : null}
            {github.status === "disconnected" ? (
              <ConnectButton
                provider="github"
                isConnecting={connecting === "github"}
                onConnect={connect}
              />
            ) : null}
            {github.status === "failed" ? (
              <button type="button" onClick={refresh} className={styles.link}>
                couldn't reach github. try again
              </button>
            ) : null}
            {github.status === "unconfigured" ? (
              process.env.NODE_ENV === "development" ? (
                <a
                  href="/setup/github"
                  target="_blank"
                  rel="noreferrer"
                  className={styles.link}
                >
                  set up the github app
                </a>
              ) : (
                <span className={styles.status}>not set up</span>
              )
            ) : null}
          </li>
        ) : null}
      </ul>

      {needs.github && github.status === "connected" ? (
        <div className={styles.repository}>
          {github.repositories.length > 0 ? (
            <>
              <label htmlFor={repositoryId} className={styles.heading}>
                repository
              </label>

              <select
                id={repositoryId}
                value={chosen ?? ""}
                onChange={(event) => {
                  setRefusal(undefined);
                  onRepository(event.target.value);
                }}
                className={styles.field}
              >
                <option value="" disabled>
                  choose a repository
                </option>

                {github.repositories.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </>
          ) : (
            <p className={styles.hint}>
              the github app isn't installed on a repository yet.
            </p>
          )}

          <button
            type="button"
            onClick={() => open(github.installUrl)}
            className={styles.link}
          >
            choose repositories on github
          </button>
        </div>
      ) : null}

      {refusal ? (
        <p id={refusalId} role="alert" className={styles.refusal}>
          {refusal}
        </p>
      ) : null}

      <footer className={styles.footer}>
        <button type="submit" className={styles.button}>
          {nextLabel}
        </button>
      </footer>
    </form>
  );
};
