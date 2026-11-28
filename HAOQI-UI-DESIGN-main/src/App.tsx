import { useEffect, useMemo, useState } from "react";
import { ArticlePage, articleRoutes } from "./pages/ArticlePage";
import { HomePage } from "./pages/HomePage";
import { ScreenTransition } from "./components/ScreenTransition";
import { SiteChrome } from "./components/SiteChrome";

function normalizePath(pathname: string) {
  const normalized = pathname.replace(/\/+$/, "");
  return normalized || "/";
}

const articleTitles: Record<keyof typeof articleRoutes, string> = {
  reunimos: "AURA CARE™ — AI Hospital Appointment & Healthcare Platform",
  inspire_mono: "BHARANI AI — Personal AI Assistant Platform",
  wasm_design_utils: "SHADOW REALMS — 2D Fighting Game",
  adrive: "CREATIVE WEB DEVELOPMENT — 3D & Advanced Shaders",
  shore_icon: "CYBER SECURITY LAB — Defensive Security Fundamentals",
  teambition: "FULL-STACK ARCHITECTURE — Flask & SQLite Systems",
};

export function App() {
  const [path, setPath] = useState(() => normalizePath(window.location.pathname));
  const [routeTransition, setRouteTransition] = useState<{
    phase: "idle" | "cover" | "hold" | "reveal";
    href: string | null;
  }>({ phase: "idle", href: null });
  const [themeMode, setThemeMode] = useState<"auto" | "light" | "dark">(() => {
    const saved = window.localStorage.getItem("haoqi-theme");
    return saved === "light" || saved === "dark" || saved === "auto" ? saved : "light";
  });
  const [systemDark, setSystemDark] = useState(() => window.matchMedia("(prefers-color-scheme: dark)").matches);
  const dark = themeMode === "dark" || (themeMode === "auto" && systemDark);

  useEffect(() => {
    const onPopState = () => setPath(normalizePath(window.location.pathname));
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.classList.toggle("light", !dark);
    window.localStorage.setItem("haoqi-theme", themeMode);
  }, [dark, themeMode]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      const key = event.key.toLowerCase();
      if (key === "l") setThemeMode("light");
      else if (key === "d") setThemeMode("dark");
      else if (key === "a") setThemeMode("auto");
      else if (key === "s") window.dispatchEvent(new Event("haoqi:toggle-sound"));
      else if (key === "t" || key === "b") {
        const scroller = document.querySelector<HTMLElement>(".page-scroller");
        if (!scroller) return;
        scroller.scrollTo({ top: key === "t" ? 0 : scroller.scrollHeight, behavior: "smooth" });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const applyInternalNavigation = (href: string) => {
    const url = new URL(href, window.location.href);
    const nextPath = normalizePath(url.pathname);
    window.history.pushState({}, "", `${url.pathname}${url.search}${url.hash}`);
    setPath(nextPath);
    if (url.hash) {
      window.setTimeout(() => {
        const scroller = document.querySelector<HTMLElement>(".home-scroller");
        const target = document.querySelector<HTMLElement>(url.hash);
        if (scroller && target) scroller.scrollTo({ top: target.offsetTop, behavior: "smooth" });
      }, nextPath === path ? 0 : 80);
    }
  };

  const navigate = (href: string) => {
    const url = new URL(href, window.location.href);
    if (url.origin !== window.location.origin) {
      window.location.href = href;
      return;
    }

    const nextPath = normalizePath(url.pathname);
    if (nextPath === path) {
      applyInternalNavigation(href);
      return;
    }
    if (routeTransition.phase !== "idle") return;
    setRouteTransition({ phase: "cover", href });
  };

  const finishRouteTransition = (isOpen: boolean) => {
    if (routeTransition.phase === "cover" && isOpen && routeTransition.href) {
      setRouteTransition({ phase: "hold", href: routeTransition.href });
    } else if (routeTransition.phase === "reveal" && !isOpen) {
      setRouteTransition({ phase: "idle", href: null });
    }
  };

  useEffect(() => {
    if (routeTransition.phase !== "hold" || !routeTransition.href) return;
    const href = routeTransition.href;
    // The production router keeps the fully covered frame while its route
    // payload resolves. Local article HTML is synchronous, so retain the
    // measured hold explicitly to preserve the same visual cadence.
    const timer = window.setTimeout(() => {
      applyInternalNavigation(href);
      setRouteTransition({ phase: "reveal", href });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [routeTransition.phase, routeTransition.href]);

  const articleKey = useMemo(
    () => path.slice(1) as keyof typeof articleRoutes,
    [path],
  );
  const isArticle = articleKey in articleRoutes;
  const isNotFound = path !== "/" && !isArticle;

  useEffect(() => {
    document.title = isArticle
      ? articleTitles[articleKey]
      : isNotFound
        ? "404: This page could not be found."
        : "BHARANIDHARAN V © 2026";
    const existingDescription = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (path === "/" || isNotFound) {
      const description = existingDescription ?? document.createElement("meta");
      description.name = "description";
      description.content = "Bharanidharan V — Cyber Security Student | Developer | AI Enthusiast © 2026";
      if (!existingDescription) document.head.append(description);
    } else {
      existingDescription?.remove();
    }
  }, [articleKey, isArticle, isNotFound, path]);

  return (
    <div className="site-root">
      <SiteChrome
        path={path}
        dark={dark}
        themeMode={themeMode}
        showScrollIndicator={!isNotFound}
        onNavigate={navigate}
        onToggleTheme={() => setThemeMode((value) => value === "auto" ? "light" : value === "light" ? "dark" : "auto")}
      />
      {path === "/" ? (
        <HomePage dark={dark} onNavigate={navigate} />
      ) : isArticle ? (
        <ArticlePage route={articleKey} onNavigate={navigate} />
      ) : (
        <main className="not-found">
          <div>
            <h1>404</h1>
            <div><h2>This page could not be found.</h2></div>
          </div>
        </main>
      )}
      {routeTransition.phase !== "idle" && (
        <ScreenTransition
          className="route-transition"
          open={routeTransition.phase === "cover" || routeTransition.phase === "hold"}
          dark={dark}
          initialProgress={0}
          onComplete={finishRouteTransition}
        />
      )}
    </div>
  );
}
