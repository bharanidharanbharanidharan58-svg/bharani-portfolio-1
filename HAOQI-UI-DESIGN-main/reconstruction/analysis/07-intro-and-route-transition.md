# Intro and route-transition recovery

Last verified: 2026-07-15

## Production evidence

- Target module: `reconstruction/evidence/source/target/59b607db4f3eb179.js` (`34841`, transition canvas; `29090`, easing).
- Entry frames: `home-intro-000ms.png`, `home-intro-500ms.png`, `home-intro-1500ms.png`, `home-intro-3000ms.png`.
- Route frames: `route-target-cover-400.png`, `route-target-1100.png`, `route-target-1300.png`, `route-target-1600.png`.
- Surface attribution: `route-surface1-restored.png` and `route-surface1-ablation-hidden.png`; hiding only the foreground canvas removes every dot while leaving the route and fixed chrome intact.
- Replay frames: `local/intro-v6-1500.png`, `local/intro-v5-1900.png`, `local/intro-v5-2100.png`, `local/route-local-1100.png`, `local/route-local-1300.png`, `local/route-local-1600.png`.

## Recovered canvas

The foreground transition is a transparent full-viewport WebGL canvas, not a CSS fade. Its renderer is created with `alpha: true`, `antialias: false`, `premultipliedAlpha: true`, `depth: false`, `stencil: false`, and a high-performance preference. The overlay is `#efede7` in light mode and `#191b1b` in dark mode.

The shader combines two source stages:

1. A radial mask uses viewport aspect, `uFeather = 0.8`, and a cover radius of `sqrt(max(aspect, 1/aspect)^2 + 1)`. Hole radius interpolates from the cover radius to zero. A `smoothstep(0.92, 1.0, progress)` terminal mix guarantees a fully solid covered frame.
2. A masked-dots stage samples that radial alpha at each `16 × DPR` pixel cell center and maps it to a dot radius of `0.8 × alpha`.

Both cover and reveal run for `0.8s` on the recovered `cubic-bezier(0.66, 0, 0.01, 1)` curve. `ScreenTransition.tsx` evaluates the exact cubic inversion and writes animated values to the live R3F `ShaderMaterial` uniforms.

## Entry timing

- The `140 × 6px` progress rail is centered in a `140 × 16px` wrapper.
- Fill width uses `520ms cubic-bezier(0.22, 1, 0.36, 1)`; opacity uses `250ms cubic-bezier(0.25, 1, 0.5, 1)`.
- The replay holds the initial zero state, reaches the source-matched partial fill at 1500ms, reaches 100% at 1700ms, and then runs the 0.8s dot-grid reveal.
- The navigation chrome is hidden during entry. The Awwwards badge and scroll indicator appear at the measured late-loading point and remain above the transition canvas.
- Entry loading only runs when the document initially boots on `/`; returning from a directly loaded article does not replay it.

## Route timing

Internal path changes use the same canvas in reverse:

1. Transparent → covered over 0.8s.
2. Hold the fully covered frame for 350ms, matching the measured production route-payload wait.
3. Swap the local route and its production title.
4. Covered → transparent over 0.8s, then unmount the transition canvas.

Hash-only navigation stays on the current route and scrolls without the full-screen transition. External links retain normal browser navigation.

## Verification result

At `1440 × 900`, local and production frames align at the key cover/hold/reveal moments. Browser checks confirmed the route does not change during cover, changes under the solid hold, ends on the correct recovered article, and leaves no transition canvas or console error after reveal.
