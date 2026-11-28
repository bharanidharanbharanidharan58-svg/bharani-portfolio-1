import { useEffect } from "react";
import * as THREE from "three";

type SitePointerState = {
  uv: THREE.Vector2;
  inside: boolean;
  movedAt: number;
};

const pointerState: SitePointerState = {
  uv: new THREE.Vector2(0.5, 0.5),
  inside: false,
  movedAt: 0,
};

let pointerSubscribers = 0;
let removePointerListeners: (() => void) | null = null;

function startPointerTracking() {
  if (removePointerListeners || typeof window === "undefined") return;

  const update = (event: PointerEvent) => {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    pointerState.uv.set(
      THREE.MathUtils.clamp(event.clientX / width, 0, 1),
      THREE.MathUtils.clamp(1 - event.clientY / height, 0, 1),
    );
    pointerState.inside = event.clientX >= 0 && event.clientX <= width && event.clientY >= 0 && event.clientY <= height;
    pointerState.movedAt = performance.now();
  };
  const leave = (event: MouseEvent) => {
    if (!event.relatedTarget) pointerState.inside = false;
  };
  const blur = () => {
    pointerState.inside = false;
  };

  window.addEventListener("pointermove", update, { passive: true });
  document.addEventListener("mouseout", leave, { passive: true });
  window.addEventListener("blur", blur);
  removePointerListeners = () => {
    window.removeEventListener("pointermove", update);
    document.removeEventListener("mouseout", leave);
    window.removeEventListener("blur", blur);
    removePointerListeners = null;
  };
}

export function useSitePointer() {
  useEffect(() => {
    pointerSubscribers += 1;
    startPointerTracking();
    return () => {
      pointerSubscribers -= 1;
      if (pointerSubscribers <= 0) removePointerListeners?.();
    };
  }, []);
  return pointerState;
}

export type SectionLayout = {
  topDocY: number;
  height: number;
};

export function getHomeScroller() {
  return document.querySelector<HTMLElement>(".home-scroller");
}

export function readSectionLayout(element: HTMLElement): SectionLayout {
  const rect = element.getBoundingClientRect();
  const scroller = getHomeScroller();
  if (!scroller) {
    return { topDocY: rect.top + window.scrollY, height: rect.height };
  }
  const scrollerRect = scroller.getBoundingClientRect();
  return {
    topDocY: rect.top - scrollerRect.top + scroller.scrollTop,
    height: rect.height,
  };
}

export function isSectionInViewport(layout: SectionLayout, scrollTop: number, viewportHeight: number) {
  const top = layout.topDocY - scrollTop;
  return top + layout.height > 0 && top < viewportHeight;
}

export function sectionEntryProgress(layout: SectionLayout, scrollTop: number, viewportHeight: number) {
  const raw = (scrollTop + viewportHeight - layout.topDocY) / Math.max(1, viewportHeight);
  return {
    entry: THREE.MathUtils.clamp(raw, 0, 1),
    after: THREE.MathUtils.clamp(raw - 1, 0, 1),
  };
}

export function scrollSyncedWorldY({
  layout,
  scrollTop,
  viewportHeight,
  viewportWorldHeight,
  scrollSyncFactor = 1,
}: {
  layout: SectionLayout;
  scrollTop: number;
  viewportHeight: number;
  viewportWorldHeight: number;
  scrollSyncFactor?: number;
}) {
  const safeHeight = Math.max(1, viewportHeight);
  const anchorDocY = layout.topDocY + layout.height * 0.5;
  return (
    (0.5 - anchorDocY / safeHeight) * viewportWorldHeight
    + (scrollTop / safeHeight) * viewportWorldHeight * scrollSyncFactor
  );
}

export function getScrollOverlayProgress() {
  const scroller = getHomeScroller();
  const banner = document.querySelector<HTMLElement>(".home-hero");
  const footer = document.querySelector<HTMLElement>("#contact");
  if (!scroller || !banner) return 0;

  const viewportHeight = Math.max(1, scroller.clientHeight);
  const scrollTop = scroller.scrollTop;
  const bannerLayout = readSectionLayout(banner);
  const bannerBottomInViewport = bannerLayout.topDocY - scrollTop + bannerLayout.height;
  const reveal = THREE.MathUtils.clamp(
    (viewportHeight - bannerBottomInViewport) / Math.max(1, viewportHeight * 0.75),
    0,
    1,
  );
  const footerDistance = footer
    ? THREE.MathUtils.clamp((readSectionLayout(footer).topDocY - scrollTop) / viewportHeight, 0, 1)
    : 1;
  return reveal * footerDistance;
}
