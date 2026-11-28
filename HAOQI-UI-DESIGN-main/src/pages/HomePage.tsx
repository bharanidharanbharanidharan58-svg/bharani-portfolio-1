import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ReactLenis } from "lenis/react";
import { WebGLBackground } from "../components/WebGLBackground";
import { HyperCursorVisual } from "../components/HyperspaceVisual";
import { IntroLoader } from "../components/IntroLoader";
import { ScrambleText } from "../components/ScrambleText";

type WorkItem = {
  title: string;
  year: string;
  href: string;
  image: string;
  hover: string;
  aspect: string;
  kind?: string;
  coding?: boolean;
};

const work: readonly WorkItem[] = [
  { title: "AURA CARE", year: "2025-2026", href: "/reunimos", image: "/work/reunimos01.png", hover: "/work/reunimos02.png", aspect: "1332 / 750", kind: "AI Healthcare", coding: true },
  { title: "BHARANI AI", year: "2025", href: "/inspire_mono", image: "/work/inspire_mono_01.png", hover: "/work/inspire_mono_02.png", aspect: "16 / 9", kind: "AI Assistant", coding: true },
  { title: "SHADOW REALMS", year: "2024-2025", href: "/wasm_design_utils", image: "/work/wasm01.png", hover: "/work/wasm02.png", aspect: "16 / 9", kind: "2D Game", coding: true },
  { title: "Creative Web Dev", year: "2025", href: "/adrive", image: "/work/ali01.png", hover: "/work/ali02.png", aspect: "1064 / 1496", kind: "3D & Shaders", coding: true },
  { title: "Cyber Security Lab", year: "2024-2026", href: "/shore_icon", image: "/work/si.png", hover: "/work/si02.png", aspect: "1 / 1", kind: "Defense", coding: true },
  { title: "Full-Stack Architecture", year: "2024-2025", href: "/teambition", image: "/work/c4.png", hover: "", aspect: "1 / 1", kind: "Flask & SQLite", coding: true },
  { title: "GitHub Repositories", year: "2024-2026", href: "https://github.com/bharanidharanbharanidharan58-svg", image: "/work/vs01.png", hover: "/work/vs02.png", aspect: "1440 / 936", kind: "github ↗", coding: true },
  { title: "AI Integration Engine", year: "2025", href: "https://github.com/bharanidharanbharanidharan58-svg", image: "/work/ds01.png", hover: "/work/ds02.png", aspect: "1440 / 936", kind: "models ↗", coding: true },
  { title: "Nehru Institute of Tech", year: "2022-2026", href: "https://www.linkedin.com/search/results/all/?keywords=Bharanidharan%20V%20Nehru%20Institute%20of%20Technology", image: "/work/s01.png", hover: "/work/s02.png", aspect: "1 / 1", kind: "academic ↗" },
  { title: "Interactive WebGL", year: "2026", href: "https://github.com/bharanidharanbharanidharan58-svg", image: "/work/sd01.png", hover: "/work/sd02.png", aspect: "1 / 1", kind: "three.js ↗" },
];

type HomePageProps = {
  dark: boolean;
  onNavigate: (href: string) => void;
};

function staggerOffsets(text: string, spreadMs = 290, salt = "") {
  let seed = 0x811c9dc5;
  const source = `${text}\0${salt}`;
  for (let index = 0; index < source.length; index += 1) {
    seed = Math.imul(seed ^ source.charCodeAt(index), 0x01000193);
  }
  const random = () => {
    seed += 0x6d2b79f5;
    let value = seed;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 0x100000000;
  };
  const length = Array.from(text).length;
  if (length <= 1) return [0];
  return Array.from({ length }, (_, index) => Math.min(
    spreadMs,
    (index / (length - 1)) * spreadMs * 0.7 + random() * spreadMs * 0.35,
  ));
}

function StaggerText({ text, play = true, groupDelayMs = 0 }: { text: string; play?: boolean; groupDelayMs?: number }) {
  const offsets = useMemo(() => staggerOffsets(text), [text]);
  return (
    <span className="hyper-stagger-line" aria-label={text}>
      {Array.from(text).map((character, index) => (
        <span
          aria-hidden="true"
          className={`hyper-stagger-char${play ? " is-playing" : ""}`}
          style={{ animationDelay: `${(offsets[index] + groupDelayMs) / 1000}s` }}
          key={`${index}-${character}`}
        >
          {character === " " ? "\u00a0" : character}
        </span>
      ))}
    </span>
  );
}

function HyperJourney() {
  const sectionRef = useRef<HTMLElement>(null);
  const [segment, setSegment] = useState(0);
  const [ringProgress, setRingProgress] = useState(0);
  const [cursorProgress, setCursorProgress] = useState(0);
  const [hyperspaceTravel, setHyperspaceTravel] = useState(0);
  const [textReveal, setTextReveal] = useState(false);

  useEffect(() => {
    const scroller = document.querySelector<HTMLElement>(".home-scroller");
    const section = sectionRef.current;
    if (!scroller || !section) return;

    const update = () => {
      const viewportHeight = Math.max(1, scroller.clientHeight);
      const local = (scroller.scrollTop - section.offsetTop) / viewportHeight;
      const nextSegment = Math.max(0, Math.min(7, Math.floor(local)));
      setSegment((current) => current === nextSegment ? current : nextSegment);
      const nextCursorProgress = Math.max(0, Math.min(1, (local + 0.08) / 0.82));
      setCursorProgress((current) => Math.abs(current - nextCursorProgress) < 0.001 ? current : nextCursorProgress);
      const nextHyperspaceTravel = Math.max(0, Math.min(1, (local + 1) / 9));
      setHyperspaceTravel((current) => Math.abs(current - nextHyperspaceTravel) < 0.001 ? current : nextHyperspaceTravel);
      const nextRingProgress = Math.max(0, Math.min(1, (local - 4) / 2));
      setRingProgress((current) => Math.abs(current - nextRingProgress) < 0.001 ? current : nextRingProgress);
      const nextTextReveal = local >= -0.2 && local < 4;
      setTextReveal((current) => current === nextTextReveal ? current : nextTextReveal);
      const inJourney = local >= 0 && local < 8;
      document.documentElement.classList.toggle("hyper-active", inJourney);
      document.documentElement.classList.toggle("past-banner", scroller.scrollTop > viewportHeight * 1.2);
      document.documentElement.classList.toggle("work-phase", scroller.scrollTop > viewportHeight * 1.05 && local < 0);
    };

    update();
    scroller.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    return () => {
      scroller.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      document.documentElement.classList.remove("hyper-active", "past-banner", "work-phase");
    };
  }, []);

  const stage = segment < 2 ? "primary" : segment < 4 ? "secondary" : segment < 6 ? "statements" : "final";

  return (
    <section className={`hyper-journey stage-${stage}${stage === "primary" && cursorProgress > 0.45 ? " cursor-expanded" : ""}`} ref={sectionRef}>
      <div className="hyper-sticky grid-lines">
        <HyperCursorVisual progress={cursorProgress} travel={hyperspaceTravel} />
        {stage === "primary" && (
          <h2 className="hyper-title">
            <StaggerText text="INNOVATE" play={textReveal} /><br />
            <StaggerText text="WITH" play={textReveal} groupDelayMs={100} /><br />
            <StaggerText text="PURPOSE" play={textReveal} groupDelayMs={200} />
          </h2>
        )}
        {stage === "secondary" && (
          <h2 className="hyper-title">
            <StaggerText text="INNOVATE" play={textReveal} /><br />
            <StaggerText text="WITH A" play={textReveal} groupDelayMs={100} /><br />
            <StaggerText text="HUMAN TOUCH" play={textReveal} groupDelayMs={200} />
          </h2>
        )}
        {stage === "statements" && (
          <div className="space-copy">
            <p>Building tomorrow&apos;s<br />digital solutions.</p>
            <p>Empowered by<br />cyber security &amp; AI.</p>
            <p>Resilience first.<br />Innovation always.</p>
            <p>Transform ideas.<br />Engineer impact.</p>
            <JourneyRings progress={ringProgress} />
          </div>
        )}
        {stage === "final" && (
          <h2 className="hyper-title">
            <StaggerText text="FUTURE-FIRST" /><br />
            <StaggerText text="ALWAYS" groupDelayMs={100} />
          </h2>
        )}
      </div>
    </section>
  );
}

function JourneyRings({ progress }: { progress: number }) {
  const totalDistance = 945;
  const distance = Math.max(0, Math.min(1, progress)) * totalDistance;
  let phase = 0;
  let phaseDistance = distance;
  if (distance > 300) {
    if (distance <= 600) {
      phase = 1;
      phaseDistance = distance - 300;
    } else {
      phase = 2;
      phaseDistance = distance - 600;
    }
  }
  const enterIndex = phase === 0 ? Math.floor(phaseDistance / 50) : 0;
  const ellipses = Array.from({ length: 7 }, (_, index) => {
    let travel = 0;
    let visible = false;
    if (phase === 0) {
      visible = phaseDistance >= 50 * index;
      travel = phaseDistance - (Math.min(enterIndex, 6) - index) * 50;
      visible = visible && travel > 0 && travel < 300;
    } else if (phase === 1) {
      travel = ((phaseDistance + 50 * index) % 300 + 300) % 300;
      visible = travel > 0 && travel < 300;
    } else {
      travel = phaseDistance + 50 * index;
      visible = travel > 0 && travel < 300;
    }
    const radiusSquared = 22500 - (travel - 150) ** 2;
    const rx = visible && radiusSquared > 0 ? Math.sqrt(radiusSquared) : 0;
    return { index, visible: visible && rx > 0, cx: 172, cy: 22 + travel, rx, ry: rx * 0.1 };
  });

  return (
    <span className="journey-rings" aria-hidden="true">
      <svg viewBox="0 0 344 344" fill="none">
        <defs><clipPath id="journey-ring-clip"><polygon points="20,22 324,22 324,322 20,322" /></clipPath></defs>
        <g clipPath="url(#journey-ring-clip)">
          {ellipses.map((ellipse) => ellipse.visible && (
            <ellipse key={ellipse.index} cx={ellipse.cx} cy={ellipse.cy} rx={ellipse.rx} ry={ellipse.ry} />
          ))}
        </g>
      </svg>
    </span>
  );
}

function Signature() {
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRefs = useRef<Array<SVGPathElement | null>>([]);
  const [drawing, setDrawing] = useState(false);
  const paths = [
    { d: "M 42 128 C 45 92, 52 46, 58 22 C 60 14, 66 12, 76 16 C 96 24, 108 48, 88 64 C 76 72, 60 70, 52 70", strokeWidth: 4 },
    { d: "M 52 70 C 72 70, 108 74, 114 96 C 120 120, 92 134, 68 130 C 54 126, 48 112, 64 106 C 92 98, 118 108, 142 114 C 152 116, 160 102, 168 112 C 176 120, 184 106, 192 112", strokeWidth: 4 },
    { d: "M 205 62 C 214 88, 222 122, 232 136 C 242 138, 256 94, 274 48 C 282 28, 296 36, 282 56 C 262 86, 240 114, 304 118", strokeWidth: 4 },
    { d: "M 308 116 L 314 117", strokeWidth: 5 },
  ];

  useLayoutEffect(() => {
    let delay = 0.5;
    pathRefs.current.forEach((path) => {
      if (!path) return;
      const length = path.getTotalLength();
      const duration = length / 720;
      path.style.setProperty("--path-len", String(length));
      path.style.setProperty("--path-dur", `${duration}s`);
      path.style.setProperty("--path-delay", `${delay}s`);
      path.style.strokeDasharray = String(length);
      path.style.strokeDashoffset = String(length);
      delay += duration + 0.03;
    });
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    const root = document.querySelector<HTMLElement>(".home-scroller");
    if (!svg) return;
    const observer = new IntersectionObserver(([entry]) => {
      setDrawing(Boolean(entry?.isIntersecting));
    }, { root, threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="signature" aria-hidden="true">
      <svg ref={svgRef} className={drawing ? "is-drawing" : ""} viewBox="0 0 320 154" fill="none">
        {paths.map((path, index) => (
          <path
            ref={(node) => { pathRefs.current[index] = node; }}
            className="signature-path"
            d={path.d}
            strokeWidth={path.strokeWidth}
            key={index}
          />
        ))}
      </svg>
      <div className="about-image-target"><img src="/img/bharani_portrait.png" alt="Bharanidharan V" /></div>
    </div>
  );
}

export function HomePage({ dark, onNavigate }: HomePageProps) {
  const navigate = (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (!href.startsWith("/")) return;
    event.preventDefault();
    onNavigate(href);
  };

  return (
    <ReactLenis
      className="page-scroller home-scroller"
      options={{ lerp: 0.1, smoothWheel: true, syncTouch: false, anchors: true }}
    >
      <IntroLoader dark={dark} />
      <div className="home-background" aria-hidden="true" />
      <WebGLBackground dark={dark} />

      <main className="home-content">
        <section className="home-hero grid-lines">
          <div className="hero-kicker">Cyber Security &amp;<br />AI Development</div>
          <p className="hero-principle">Securing systems. Engineering intelligent software.</p>
          <p className="hero-bio">I&apos;m Bharanidharan V, a Cyber Security engineering student at Nehru Institute of Technology (Autonomous), Coimbatore (2026 Batch), passionate about AI development, creative web experiences, and modern software engineering.</p>
          <h1>I BUILD<br />SECURE &amp; INTELLIGENT<br />DIGITAL EXPERIENCES</h1>
        </section>

        <section className="home-about grid-lines">
          <Signature />
          <div className="about-copy">
            <p>I am a Cyber Security engineering student passionate about technology, AI development, creative web experiences and software engineering.</p>
            <p>I enjoy building innovative applications, experimenting with modern technologies and transforming creative ideas into real-world projects. Currently pursuing B.E. Cyber Security at <strong style={{ fontWeight: 600 }}>Nehru Institute of Technology (Autonomous)</strong>, Coimbatore (2026 Batch).</p>
            <div className="tech-skills-wrap">
              <span className="tech-skills-header">TECHNICAL SKILLS //</span>
              <div className="tech-skills-grid">
                {[
                  "Python",
                  "HTML",
                  "CSS",
                  "JavaScript",
                  "React",
                  "Three.js",
                  "Flask",
                  "SQLite",
                  "Git & GitHub",
                  "AI Integration",
                  "Cyber Security Fundamentals",
                ].map((skill) => (
                  <span key={skill} className="tech-skill-pill">
                    <span className="skill-indicator" />
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="work-section grid-lines" id="work">
          <div className="work-grid">
            {work.map((item) => (
              <a
                className="work-card"
                href={item.href}
                key={item.title}
                onClick={(event) => navigate(event, item.href)}
                target={item.href.startsWith("http") ? "_blank" : undefined}
                rel={item.href.startsWith("http") ? "noreferrer" : undefined}
              >
                <div className="work-image" style={{ aspectRatio: item.aspect }}>
                  <img src={item.image} alt="" />
                  {item.hover && <img className="work-hover" src={item.hover} alt="" />}
                  {(item.kind === "Coding Project" || item.coding) && <span className="coding-label">Project</span>}
                </div>
                <div className="work-meta">
                  <span>{item.title}</span>
                  <span className="work-meta-end">
                    <span>{item.year}</span>
                    {item.kind && <span className="work-kind">{item.kind}</span>}
                  </span>
                </div>
              </a>
            ))}
          </div>
        </section>

        <HyperJourney />

        <section className="contact-section grid-lines" id="contact">
          <div className="contact-copy">
            <div><ScrambleText text="LET'S" /><ScrambleText text="CONNECT" reverse /></div>
            <div><ScrambleText text="BUILD SOMETHING" /></div>
            <div><ScrambleText text="EXTRAORDINARY" reverse /></div>
          </div>
          <div className="contact-action-bar">
            <a href="tel:9659678129" className="direct-call-pill" title="Call Bharanidharan V">
              <span className="call-dot" />
              <ScrambleText text="CALL / TEL: 9659678129" />
            </a>
            <a href="https://wa.me/919659678129" target="_blank" rel="noreferrer" className="direct-msg-pill" title="WhatsApp Message">
              <ScrambleText text="WHATSAPP / QUICK CHAT ↗" />
            </a>
          </div>
          <footer className="home-footer">
            <a href="tel:9659678129" title="Call Bharanidharan V"><ScrambleText text="TEL: +91 9659678129" /></a>
            <div>
              <a href="https://github.com/bharanidharanbharanidharan58-svg" target="_blank" rel="noreferrer" title="GitHub: bharanidharanbharanidharan58-svg"><ScrambleText text="GITHUB" /></a>
              <a href="https://www.instagram.com/itz.dharxx._/" target="_blank" rel="noreferrer" title="Instagram: itz.dharxx._"><ScrambleText text="INSTAGRAM" /></a>
              <a href="https://www.linkedin.com/search/results/all/?keywords=Bharanidharan%20V%20Nehru%20Institute%20of%20Technology" target="_blank" rel="noreferrer" title="Bharanidharan V — Student at Nehru Institute of Technology (Autonomous)"><ScrambleText text="LINKEDIN" /></a>
            </div>
            <span>BHARANIDHARAN V (C) 2026</span>
          </footer>
        </section>
      </main>
    </ReactLenis>
  );
}
