import { useEffect, useRef, useState } from "react";

const glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*+-=?/<>[]{}";

type ScrambleTextProps = {
  text: string;
  reverse?: boolean;
  startDelayMs?: number;
  letterDelayMs?: number;
  className?: string;
  play?: boolean;
  scrambleColors?: boolean;
};

export function ScrambleText({
  text,
  reverse = false,
  startDelayMs = 300,
  letterDelayMs = 80,
  className,
  play = true,
  scrambleColors = true,
}: ScrambleTextProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const startTime = useRef(0);
  const [entered, setEntered] = useState(false);
  const [started, setStarted] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const scrambleDuration = letterDelayMs * 4;
  const totalDuration = startDelayMs + Math.max(0, text.length - 1) * letterDelayMs + scrambleDuration;

  useEffect(() => {
    const element = ref.current;
    const scroller = document.querySelector<HTMLElement>(".home-scroller");
    const root = scroller?.contains(element) ? scroller : null;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      setEntered(true);
      observer.disconnect();
    }, { root, threshold: 0.1 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!play || !entered || started) return;
    setStarted(true);
  }, [entered, play, started]);

  useEffect(() => {
    if (!started) return;
    startTime.current = performance.now();
    const timer = window.setInterval(() => {
      const next = performance.now() - startTime.current;
      setElapsed(Math.min(next, totalDuration));
      if (next >= totalDuration) window.clearInterval(timer);
    }, 40);
    return () => window.clearInterval(timer);
  }, [started, totalDuration]);

  return (
    <span ref={ref} className={className} aria-label={text}>
      <span aria-hidden="true">
        {Array.from(text).map((character, index) => {
          const sequenceIndex = reverse ? text.length - 1 - index : index;
          const localTime = elapsed - startDelayMs - sequenceIndex * letterDelayMs;
          if (character === " ") return <span key={index}> </span>;
          if (!started || localTime < 0) return <span key={index} style={{ opacity: 0 }}>{character}</span>;
          if (localTime < scrambleDuration) {
            const phase = Math.min(1, Math.floor(localTime / (scrambleDuration / 2)));
            return (
              <span
                key={`${index}-${Math.floor(elapsed / 40)}`}
                style={scrambleColors ? { color: phase === 0 ? "#c0fe04" : "#607f02" } : undefined}
              >
                {glyphs[Math.floor(Math.random() * glyphs.length)]}
              </span>
            );
          }
          return <span key={index}>{character}</span>;
        })}
      </span>
    </span>
  );
}
