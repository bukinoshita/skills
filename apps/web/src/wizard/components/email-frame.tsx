"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { renderEmail } from "../render-email";
import type { Email, EmailTheme } from "../schema";
import styles from "../wizard.module.css";

type EmailFrameProps = {
  readonly email: Email;
  readonly theme: EmailTheme;
  readonly title: string;
  // a thumbnail: not focusable, not clickable, hidden from assistive tech.
  readonly inert?: boolean;
};

// The email renders in its own document so its styles and the wizard's never
// meet. `allow-same-origin` without `allow-scripts` lets the wizard measure
// the document while nothing inside it can run.
export const EmailFrame = ({ email, theme, title, inert }: EmailFrameProps) => {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(480);
  const html = useMemo(() => renderEmail(email, theme), [email, theme]);

  const measure = () => {
    const body = frame.current?.contentDocument?.body;

    if (body?.offsetHeight) {
      setHeight(body.offsetHeight);
    }
  };

  useEffect(() => {
    const observer = new ResizeObserver(measure);

    if (frame.current) {
      observer.observe(frame.current);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <iframe
      ref={frame}
      title={title}
      sandbox="allow-same-origin"
      srcDoc={html}
      onLoad={measure}
      tabIndex={inert ? -1 : undefined}
      aria-hidden={inert}
      className={inert ? styles.thumbnail : styles.frame}
      style={{ height }}
    />
  );
};
