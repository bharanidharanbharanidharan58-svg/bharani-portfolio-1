import { useCallback, useEffect, useRef, useState } from "react";
import { ScrambleText } from "./ScrambleText";
import { ScreenTransition } from "./ScreenTransition";

type SiteChromeProps = {
  path: string;
  dark: boolean;
  themeMode: "auto" | "light" | "dark";
  showScrollIndicator: boolean;
  onNavigate: (href: string) => void;
  onToggleTheme: () => void;
};

function pad(value: number, size = 2) {
  return String(value).padStart(size, "0");
}

function ViewportGrid({ width, height }: { width: number; height: number }) {
  const gutter = width >= 1024 ? 56 : 16;
  const columnCount = width >= 1280 ? 3 : 2;
  const columnWidth = (width - gutter * 2) / columnCount;
  const columns = Array.from(
    { length: columnCount + 1 },
    (_, index) => Math.round(gutter + columnWidth * index) + 0.5,
  );
  const rows = [height / 3, (height * 2) / 3 + 12];
  const verticals = columns.flatMap((x) => [
    `M${x} 0V${rows[0] - 12}`,
    `M${x} ${rows[0] + 12}V${rows[1] - 12}`,
    `M${x} ${rows[1] + 12}V${height}`,
  ]).join("");
  const horizontals = rows.flatMap((y) => {
    const segments = [`M0 ${y}H${columns[0] - 12}`];
    for (let index = 0; index < columns.length - 1; index += 1) {
      segments.push(`M${columns[index] + 12} ${y}H${columns[index + 1] - 12}`);
    }
    segments.push(`M${columns.at(-1)! + 12} ${y}H${width}`);
    return segments;
  }).join("");
  const crosses = columns.flatMap((x) => rows.flatMap((y) => [
    `M${x} ${y - 6}V${y + 6}`,
    `M${x - 6} ${y}H${x + 6}`,
  ])).join("");

  return (
    <div className="viewport-grid" aria-hidden="true">
      <svg viewBox={`0 0 ${width} ${height}`} shapeRendering="crispEdges">
        <path d={verticals} stroke="rgba(255, 255, 255, 0.1)" strokeWidth="1" fill="none" />
        <path d={horizontals} stroke="rgba(255, 255, 255, 0.1)" strokeWidth="1" fill="none" />
        <path d={crosses} stroke="#FFFFFF" strokeWidth="1" fill="none" opacity="0.4" />
      </svg>
    </div>
  );
}

export function SiteChrome({ path, dark, themeMode, showScrollIndicator, onNavigate, onToggleTheme }: SiteChromeProps) {
  const [clock, setClock] = useState("--:--");
  const [pointer, setPointer] = useState({ x: 1, y: 1 });
  const [sound, setSound] = useState(() => window.localStorage.getItem("haoqi-sound") === "true");
  const [hintOpen, setHintOpen] = useState(false);
  const [viewport, setViewport] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuTransitionMounted, setMenuTransitionMounted] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [scrambleReady, setScrambleReady] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      if (!document.documentElement.classList.contains("intro-active")) {
        setScrambleReady(true);
      }
    };
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    frame = window.requestAnimationFrame(update);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!sound || audioRef.current) return;
    const audio = new Audio("/bgm.mp3");
    audio.loop = true;
    audio.volume = 0.35;
    audioRef.current = audio;
    // Browsers may defer persisted playback until the next user gesture. The
    // preference and UI remain restored even when that autoplay attempt waits.
    void audio.play().catch(() => undefined);
    return () => audio.pause();
  }, []);

  useEffect(() => {
    const update = () => {
      const date = new Date();
      setClock(`${pad(date.getHours())}:${pad(date.getMinutes())}`);
    };
    update();
    const id = window.setInterval(update, 15_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const update = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener("resize", update, { passive: true });
    return () => window.removeEventListener("resize", update);
  }, []);

  useEffect(() => {
    const scroller = document.querySelector<HTMLElement>(".page-scroller");
    if (!scroller) return;
    const update = () => {
      const range = Math.max(1, scroller.scrollHeight - scroller.clientHeight);
      setScrollProgress(Math.max(0, Math.min(1, scroller.scrollTop / range)));
    };
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    return () => scroller.removeEventListener("scroll", update);
  }, [path]);

  useEffect(() => {
    document.documentElement.classList.toggle("mobile-menu-open", menuOpen);
    return () => document.documentElement.classList.remove("mobile-menu-open");
  }, [menuOpen]);

  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      setPointer({ x: Math.round(event.clientX), y: Math.round(event.clientY) });
      document.documentElement.style.setProperty("--pointer-x", String(event.clientX / window.innerWidth));
      document.documentElement.style.setProperty("--pointer-y", String(event.clientY / window.innerHeight));
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, []);

  const navigate = (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    event.preventDefault();
    setMenuOpen(false);
    onNavigate(href);
  };

  const go = (href: string) => {
    setMenuOpen(false);
    onNavigate(href);
  };

  const toggleMenu = () => {
    if (!menuOpen) setMenuTransitionMounted(true);
    setMenuOpen((value) => !value);
  };

  const toggleSound = useCallback(async () => {
    if (!audioRef.current) {
      const audio = new Audio("/bgm.mp3");
      audio.loop = true;
      audio.volume = 0.35;
      audioRef.current = audio;
    }
    if (sound) {
      audioRef.current.pause();
      setSound(false);
      window.localStorage.setItem("haoqi-sound", "false");
    } else {
      try {
        await audioRef.current.play();
        setSound(true);
        window.localStorage.setItem("haoqi-sound", "true");
      } catch {
        setSound(false);
      }
    }
  }, [sound]);

  useEffect(() => {
    const handleToggleSound = () => void toggleSound();
    window.addEventListener("haoqi:toggle-sound", handleToggleSound);
    return () => window.removeEventListener("haoqi:toggle-sound", handleToggleSound);
  }, [toggleSound]);

  const hintEvents = {
    onPointerEnter: () => setHintOpen(true),
    onPointerLeave: () => setHintOpen(false),
    onPointerDown: () => setHintOpen(false),
  };
  const themeLabel = `THEME[${themeMode[0].toUpperCase()}]`;
  const soundLabel = `SOUND[${sound ? "•" : "·"}]`;
  const clockDesktop = `GMT+5:30 IN ${clock}  28°C`;
  const pointerLabel = `${pad(Math.max(1, pointer.x), 4)} X ${pad(Math.max(1, pointer.y), 4)} Y`;

  return (
    <>
      {path === "/" && <ViewportGrid width={viewport.width} height={viewport.height} />}
      <header className="site-chrome" aria-label="Site navigation">
        <div className="chrome-top">
          <a className="chrome-brand" href="/" onClick={(event) => navigate(event, "/")}>
            <ScrambleText text="BHARANI" play={scrambleReady} scrambleColors={false} />
            <ScrambleText text=".DEV" play={scrambleReady} scrambleColors={false} />
          </a>
          <nav className="chrome-nav" aria-label="Primary">
            <a href="/#work" onClick={(event) => navigate(event, "/#work")}><ScrambleText text="WORK" play={scrambleReady} scrambleColors={false} /></a>
            <a href="/#contact" onClick={(event) => navigate(event, "/#contact")}><ScrambleText text="CONTACT" play={scrambleReady} scrambleColors={false} /></a>
            <button type="button" onClick={onToggleTheme} {...hintEvents}><ScrambleText text={themeLabel} play={scrambleReady} scrambleColors={false} /></button>
            <button type="button" onClick={toggleSound} {...hintEvents}><ScrambleText text={soundLabel} play={scrambleReady} scrambleColors={false} /></button>
          </nav>
          <button className={`mobile-menu${menuOpen ? " is-open" : ""}`} type="button" aria-label={menuOpen ? "Close menu" : "Open menu"} onClick={toggleMenu}>
            <span /><span /><span /><span />
          </button>
        </div>
        <div className="chrome-bottom" aria-hidden="true">
          <ScrambleText className="clock-desktop" text={clockDesktop} letterDelayMs={40} play={scrambleReady} scrambleColors={false} />
          <ScrambleText className="clock-mobile" text={`${clock}  28°C`} letterDelayMs={40} play={scrambleReady} scrambleColors={false} />
          <ScrambleText text={pointerLabel} letterDelayMs={40} play={scrambleReady} scrambleColors={false} />
          <span className="chrome-globe"><Globe /></span>
        </div>
      </header>
      {hintOpen && (
        <aside className="nav-hint-panel" aria-live="polite">
          <p><ScrambleText text="Press [L] for light mode, [D] for dark mode, [A] for auto mode, or click THEME. Press [S] to pause or resume background music, or click SOUND; your choice is saved in this browser. [T] scroll to top, [B] scroll to bottom." startDelayMs={0} letterDelayMs={10} /></p>
          <div><ScrambleText text={browserName()} startDelayMs={200} letterDelayMs={10} /><ScrambleText text={`${viewport.width} × ${viewport.height}`} startDelayMs={200} letterDelayMs={10} /></div>
        </aside>
      )}
      {menuOpen && (
        <nav className="mobile-menu-panel" aria-label="Mobile navigation">
          <button type="button" onClick={() => go("/")}><ScrambleText text="HOME" /></button>
          <button type="button" onClick={() => go("/#work")}><ScrambleText text="WORK" startDelayMs={400} /></button>
          <button type="button" onClick={() => go("/#contact")}><ScrambleText text="CONTACT" startDelayMs={500} /></button>
          <div>
            <span>{`${clock}  31°C`}</span>
            <button type="button" onClick={onToggleTheme}><ScrambleText text={themeLabel} scrambleColors={false} /></button>
            <button type="button" onClick={toggleSound}><ScrambleText text={soundLabel} scrambleColors={false} /></button>
          </div>
        </nav>
      )}
      {menuTransitionMounted && (
        <ScreenTransition
          className="menu-transition"
          open={menuOpen}
          dark={dark}
          onComplete={(open) => { if (!open) setMenuTransitionMounted(false); }}
        />
      )}
      <a
        className="awwwards-badge"
        href="https://github.com/bharanidharanbharanidharan58-svg"
        target="_blank"
        rel="noreferrer"
        aria-label="GitHub Profile"
      >
        <strong>GH</strong><span>GitHub</span>
      </a>
      {showScrollIndicator && (
        <>
          <div className="desktop-scroll-rail" aria-hidden="true"><i style={{ transform: `translateY(${scrollProgress * 164}px)` }} /></div>
          <button className="mobile-scroll-ring" type="button" aria-label="Scroll to top" onClick={() => document.querySelector<HTMLElement>(".page-scroller")?.scrollTo({ top: 0, behavior: "smooth" })}>
            <svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" /><circle cx="16" cy="16" r="12" pathLength="1" style={{ strokeDashoffset: 1 - scrollProgress }} /></svg>
          </button>
        </>
      )}
    </>
  );
}

function browserName() {
  const agent = navigator.userAgent;
  if (/Edg\//.test(agent)) return "Microsoft Edge";
  if (/Chrome\//.test(agent)) return "Google Chrome";
  if (/Firefox\//.test(agent)) return "Mozilla Firefox";
  if (/Safari\//.test(agent)) return "Apple Safari";
  return "Web Browser";
}

function Globe() {
  return (
    <svg viewBox="0 0 48 24" aria-hidden="true">
      <ellipse cx="24" cy="12" rx="21" ry="10" />
      <ellipse cx="24" cy="12" rx="11" ry="10" />
      <path d="M3 12h42M24 2v20" />
    </svg>
  );
}
