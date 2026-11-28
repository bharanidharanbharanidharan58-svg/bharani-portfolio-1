import { useEffect, useState } from "react";
import { ScreenTransition } from "./ScreenTransition";

// Entry loading belongs to the document's initial home route. If this bundle
// was booted on an article, a later client-side return home must not replay it.
let introHasPlayed = window.location.pathname !== "/";

export function IntroLoader({ dark }: { dark: boolean }) {
  const [visible, setVisible] = useState(() => !introHasPlayed);
  const [open, setOpen] = useState(true);
  const [progress, setProgress] = useState(0);
  const [fading, setFading] = useState(false);
  const [progressVisible, setProgressVisible] = useState(true);

  useEffect(() => {
    if (!visible) return;
    introHasPlayed = true;
    document.documentElement.classList.add("intro-active");

    const timers = [
      window.setTimeout(() => document.documentElement.classList.add("intro-ui-ready"), 1_000),
      window.setTimeout(() => setProgress(50), 900),
      window.setTimeout(() => setProgress(70), 1_250),
      window.setTimeout(() => setProgress(100), 1_700),
      window.setTimeout(() => setOpen(false), 1_700),
      window.setTimeout(() => setFading(true), 1_950),
      window.setTimeout(() => setProgressVisible(false), 2_200),
    ];

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      document.documentElement.classList.remove("intro-active", "intro-ui-ready");
    };
  }, [visible]);

  if (!visible) return null;
  return (
    <>
      <ScreenTransition
        className="intro-transition"
        open={open}
        dark={dark}
        initialProgress={1}
        onComplete={(isOpen) => {
          if (!isOpen) setVisible(false);
        }}
      />
      {progressVisible && (
        <div className={`intro-progress-shell${fading ? " is-fading" : ""}`} aria-label="Loading site">
          <span className="intro-progress"><i style={{ width: `${progress}%` }} /></span>
        </div>
      )}
    </>
  );
}
