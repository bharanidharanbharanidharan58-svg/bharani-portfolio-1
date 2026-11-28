# Scroll and pointer dynamics recovery

Target: `https://haoqi.design/`
Editable replay: repository root
Evidence date: 2026-07-15

## Why this audit was reopened

The first completion audit proved the static route geometry, major WebGL surfaces and package integrity, but it did not use sufficiently strict fixed-input comparisons for scroll velocity, pointer paths and interaction timing. This round re-opened those gates and traced the production bundle before changing any constants.

The durable source reference is `reconstruction/evidence/source/slices/7758f29a8aeb1c60.pretty.js`. Fixed-input production and replay frames are stored under `reconstruction/evidence/screenshots/production/` and `reconstruction/evidence/screenshots/local/`.

## Recovered scroll system

| System | Production fact | Editable implementation |
|---|---|---|
| Smooth scroll | Lenis `1.3.23`, `lerp: 0.1`, `smoothWheel: true`, `syncTouch: false`, anchors enabled | `ReactLenis` in `HomePage.tsx` with the same options |
| Model Y binding | Section anchor converted from document pixels to viewport world units; banner uses `scrollSyncFactor: 0.72` | `scrollSyncedWorldYFromAnchorDocY` in `siteMotion.ts` |
| Hello model | position `[-0.1, 0, 2]`, before/after rotations `[0,240,0]` / `[0,90,0]`, local rotation `[0,4,0]`, scale desktop/mobile `22/19` | `WebGLBackground.tsx` |
| Cursor model | desktop/mobile position `[11.6,-4.2,-3]` / `[6.6,-5.6,-3]`, 45° axis tilt, `0 -> 720°`, scale `0.1` | `WebGLBackground.tsx` |
| Contact model | before rotation `[-180,0,0]`, scale `19`, footer-section anchor | `WebGLBackground.tsx` |
| Camera | horizontal-FOV conversion from 60° desktop / 38° mobile; Z range `24 -> 32`; ready easing from `+8`; pointer strength `1.4`, lag `0.18`, rotation `0.12`, leave lag `0.05` | `WebGLBackground.tsx` |
| Work curl | absolute scroll velocity / `800`, attack `0.025s`, release `0.175s`, maximum curl `0.06` | `WorkImageLayers.tsx` |
| Work polarity | reset outside the actual viewport; `0.8s` ease-in-out-cubic while intersecting; instant only for reduced motion, not merely mobile width | `WorkImageLayers.tsx` |
| Hyperspace | eight viewport-height journey, four two-viewport stages, scroll-driven ray travel and rings | `HomePage.tsx` + `HyperspaceVisual.tsx` |

## Recovered pointer system

| System | Production fact | Editable implementation |
|---|---|---|
| Camera parallax | normalized pointer with enter/leave damping and camera look-at rotation | `WebGLBackground.tsx` |
| Fluid solver | half-resolution advection/divergence/pressure/gradient chain; pointer velocity splats; disabled for mobile/reduced motion | `InteractivePostProcess.tsx` |
| Lens flare | six rays, threshold/gate/hotspot pipeline, theme tail colors and section gating | `InteractivePostProcess.tsx` |
| Solid-scroll pointer trail | 16px display cells, 14-cell history, `#c0fe04`, exact screen-cell anchoring | `InteractivePostProcess.tsx` |
| Work hover | 420ms cosine-eased dotted expansion using the hover texture | `WorkImageLayers.tsx` |
| Sticker click burst | primary pointer gesture, 4px mouse cancellation threshold, 600ms duration cap, 12 delayed one-shot particles, source wind/fall/fade lifecycle | `WebGLBackground.tsx` |
| Navigation hover | 8px hit padding, dotted focus frame, current-theme help panel and scramble timing | `SiteChrome.tsx` |

## Additional dynamic surfaces recovered in this round

- The About portrait is a GPU work layer backed by `/img/m3.png`; its negative-to-positive polarity follows the same viewport transition as the work images.
- The lime signature is path-length timed: base delay `0.5s`, duration `pathLength / 720`, then `0.03s` between paths; observer threshold `0.15`, bottom root margin `-8%`.
- The fixed viewport grid is an SVG with `mix-blend-difference`, 24px gaps around intersections and 12px cross markers. Desktop uses 56px gutters and three columns from 1280px upward; mobile/tablet use 16px gutters and two columns. Horizontal anchors are `h/3` and `2h/3 + 12px`.
- TikTok Sans uses the variable width axis. Hero and hyperspace headlines require `"wdth" 120`; the brand requires `"wdth" 120, "wght" 700`.
- Mobile menu opening and closing reuse the same 0.8s radial masked-dot shader as the route transition. Its transparent navigation layer sits above the transition canvas while the badge/header remain above both.

## Fixed-input comparisons

| Scenario | Input lock | Production | Replay | Result |
|---|---|---|---|---|
| Work pointer trail | 1280×720, scroll `1750`, 48 pointer steps `(80,680) -> (1100,460)`, 16ms/step | `dynamics-target-work-pointer-trail-slow.png` | `dynamics-v3-work-pointer-trail-slow.png` | same cells and card geometry |
| Work scroll curl | settled load, direct `1750 -> 1900`, frame at 32ms / 400ms | `dynamics-target-work-curl-settled-32.png` | `dynamics-v3-work-curl-settled-32.png` | same curl polarity and relaxation |
| Fluid path | settled load, scroll `0`, 36 steps `(90,610) -> (1100,250)`, 16ms/step | `dynamics-target-fluid-path-32.png` | `dynamics-v3-fluid-path-32.png` | same band response and model parallax |
| Portrait/signature | desktop scroll anchors `180 / 700 / 1500` | `dynamics-target-signature-*.png` | `dynamics-v5-signature-*.png` | source timing and polarity restored |
| Click burst | settled desktop, primary click `(640,360)`, frame `120 / 700ms` | `dynamics-target-click-burst-*.png` | `dynamics-v6-click-burst-*.png` | same delayed 12-particle behavior; coordinates random by design |
| Theme hover | settled desktop, hover THEME, frame `120 / 800ms` | `dynamics-target-theme-hover-*.png` | `dynamics-v10-theme-hover-800.png` | exact panel box, theme palette and dotted frame |
| Viewport grid | 390, 768, 1024, 1280 and 1440 widths | live SVG path capture | generated `ViewportGrid` paths | path formulas and 390/1280 paths exact |
| Mobile section sweep | 390×844, scroll `900 / 1800 / 3900 / 6200 / 8500 / 10457` | `mobile-target-*.png` | `mobile-v8-*` / `mobile-v9-*` | total height and every section anchor exact; no console errors |
| Mobile menu | 390×844, open frames `200 / 500 / 800ms` | `mobile-target-menu-*.png` | `mobile-v13-menu-*.png` | same radial-dot cover, retained pre-cover grid and four-line hamburger timing |

Production and replay sticker coordinates are intentionally not pixel-identical because both use `Math.random()`. Fluid integration is also continuous, so comparisons lock the pointer path and frame interval while evaluating structure and response rather than demanding identical solver history after navigation/load jitter.

## Geometry proof

- Mobile `390×844`: production and replay scroll height `11301.078px`.
- Mobile section anchors: hero `0`, About `844`, Work `1584`, hyperspace `3705.078`, Contact `10457.078` in both.
- Desktop `1280×720`: hero headline line boxes now match the production variable-font widths; `I BRING` is `288.1328125px` in both.
- Desktop brand box: production `151.96875×40px`; replay `152.0078125×40px` (subpixel font rasterization delta `0.039px`).
- Desktop help panel: replay `x=834.671875, y=96, w=389.328125, h=232`, matching the production grid column.

## Remaining external difference

The replay keeps a credential-free `31°C` fallback. Production weather changes over time and was observed at `30°C` and `38°C` during this evidence run. Restoring the exposed client credential is intentionally out of scope; a newly authorized server-side proxy is required for live parity.
