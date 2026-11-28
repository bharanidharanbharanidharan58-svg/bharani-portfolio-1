# QA Report

## Interaction gate refresh (2026-07-15)

The earlier package gate was re-opened after a stricter review found missing scroll/pointer timing. The follow-up source trace restored exact Lenis behavior, scroll-synced model/camera transforms, fluid and lens post-processing, GPU work curl/polarity/hover, portrait/signature timing, sticker click bursts, the viewport SVG grid, variable-font width axes, header hover geometry and the mobile menu radial transition. Full evidence and formulas are in `reconstruction/analysis/09-scroll-pointer-dynamics.md`.

The refreshed mobile sweep used production and replay at the same `390×844` viewport and scroll positions `900 / 1800 / 3900 / 6200 / 8500 / 10457`. Both reported `11301.078px` total height, identical major section anchors and zero console errors. Desktop pointer/scroll scenarios used identical paths, intervals and scroll jumps; randomized sticker coordinates were treated as nondeterministic while lifecycle and spatial behavior were gated.

## Source -> Baseline

| Level | Result | Evidence | Notes |
|---|---|---|---|
| Build | passed | `npm run typecheck`, `npm run build` | Vite production build succeeds; the only build note is a non-blocking chunk-size warning. |
| GPU | passed | `src/components/WebGLBackground.tsx`, browser console | WebGL2 canvases render at desktop/mobile sizes with zero runtime errors. |
| Structural | passed | `reconstruction/analysis/00-project-map.md`, `reconstruction/analysis/02-home-route.md` | Home section order, fixed chrome, scroll spans and article routes match the source. |
| Visual | passed | fixed screenshots below | Layout, assets, fluid bands, glass geometry/refraction, six-ray flare composite, hyperspace and responsive states match. |
| Temporal | passed | `reconstruction/analysis/03-webgl-background.md`, `07-intro-and-route-transition.md` | Continuous shader time, GPU particle lifecycle, damped pointer, scroll model transforms, hyperspace travel and the source-traced entry/route transition are restored. |
| Interaction | passed | Playwright theme/keyboard/scroll checks | `A -> L -> D -> A`, direct `L/D/A`, `S`, `T/B`, menu and route navigation are functional. |

## Source -> Baseline Comparisons

| Scenario | Source Evidence | Baseline Evidence | Diff Or Difference Record | Viewport/DPR/Backend | Time/Input/Scroll/Route |
|---|---|---|---|---|---|
| Settled home top | `reconstruction/evidence/screenshots/home-1440x900-top-settled.png` | `reconstruction/evidence/screenshots/local/glass-lens-flare-v1-1440x900.png` | Hero grid, line breaks, fixed chrome, model bounds, diagonal fluid bands, dotted caustics and six-ray highlights align. Sticker coordinates are runtime-randomized in both builds. | 1440x900 / 1 / WebGL2 | settled, pointer center, scroll 0, `/` |
| Hyperspace statements | `reconstruction/evidence/screenshots/home-1440x900-manifesto.png` | `reconstruction/evidence/screenshots/local/local-v10-hyper-statements-1440x900.png` | Polar rays, cyan/blue/magenta palette, copy grid and journey rings align. Ring count/position changes continuously with exact scroll phase. | 1440x900 / 1 / WebGL2 | hyperspace local ~4.5vh, `/` |
| Contact/footer | `reconstruction/evidence/screenshots/home-1440x900-contact.png` | `reconstruction/evidence/screenshots/local/final-preview-contact-1440x900.png` | Contact geometry, dotted flare/refraction, background palette, footer links and typography align. Source frame caught the scramble mid-animation; replay evidence is post-settle. | 1440x900 / 1 / WebGL2 | max scroll, pointer center, `/` |
| Dark theme | `reconstruction/evidence/screenshots/home-1440x900-dark.png` | `reconstruction/evidence/screenshots/local/glass-lens-flare-dark-v1-1440x900.png` | Navy background, white DOM, blue glass/cursor palette and theme-specific flare tail align. | 1440x900 / 1 / WebGL2 | theme D, scroll 0, `/` |
| Mobile home top | `reconstruction/evidence/screenshots/home-mobile-390x844-top.png` | `reconstruction/evidence/screenshots/local/final-webgl-mobile-light-390x844.png` | Header, headline, model/cursor placement, biography grid, glass highlights and viewport height align. Sticker coordinates are intentionally nondeterministic. | 390x844 / 1 / WebGL2 | settled, scroll 0, `/` |
| Sticker click burst | target-bound atlas/lifecycle source | `reconstruction/evidence/screenshots/local/final-click-sticker-burst-1440x900.png` | Twelve delayed one-shot instances spawn at the pointer plane, fall with source wind/fade rules and appear refracted inside the glass. | 1440x900 / 1 / WebGL2 | pointer click at viewport center, `/` |
| Fixed-input pointer trail | `reconstruction/evidence/screenshots/production/dynamics-target-work-pointer-trail-slow.png` | `reconstruction/evidence/screenshots/local/dynamics-v3-work-pointer-trail-slow.png` | Same 16px cells after 48 locked pointer steps. | 1280x720 / 1 / WebGL2 | scroll 1750, 16ms/step, `/` |
| Fixed-input work curl | `reconstruction/evidence/screenshots/production/dynamics-target-work-curl-settled-32.png` | `reconstruction/evidence/screenshots/local/dynamics-v3-work-curl-settled-32.png` | Same velocity attack, curl direction and relaxation after a `1750 -> 1900` jump. | 1280x720 / 1 / WebGL2 | 32ms and 400ms frames, `/` |
| Fixed-input fluid path | `reconstruction/evidence/screenshots/production/dynamics-target-fluid-path-32.png` | `reconstruction/evidence/screenshots/local/dynamics-v3-fluid-path-32.png` | Same fluid band displacement and camera/model response after 36 locked pointer steps. | 1280x720 / 1 / WebGL2 | scroll 0, 16ms/step, `/` |
| Portrait/signature | `reconstruction/evidence/screenshots/production/dynamics-target-signature-700.png` | `reconstruction/evidence/screenshots/local/dynamics-v5-signature-700.png` | GPU polarity and exact path-length writing cadence restored. | 1280x720 / 1 / WebGL2+SVG | fixed scroll anchors, `/` |
| Header hover | `reconstruction/evidence/screenshots/production/dynamics-target-theme-hover-800.png` | `reconstruction/evidence/screenshots/local/dynamics-v10-theme-hover-800.png` | Help panel grid box, current-theme palette, hit padding and dotted frame align. | 1280x720 / 1 / DOM | settled + THEME hover, `/` |
| Mobile menu transition | `reconstruction/evidence/screenshots/production/mobile-target-menu-500.png` | `reconstruction/evidence/screenshots/local/mobile-v13-menu-500.png` | The same radial masked-dot cover is reused for menu opening; the grid remains visible before cover, the four hamburger strokes preserve source delays, and list/bottom controls share source scramble timing. | 390x844 / 1 / WebGL2+DOM | 200/500/800ms, `/` |
| Mobile hyperspace | `reconstruction/evidence/screenshots/home-mobile-390x844-manifesto.png` | `reconstruction/evidence/screenshots/local/local-v10-hyper-statements-390x844.png` | Responsive copy columns, ray origin and ring geometry align; frames are at different ring phases. | 390x844 / 1 / WebGL2 | statements stage, `/` |
| Article route | `reconstruction/evidence/screenshots/routes/adrive-top-1440x900.png` | `reconstruction/evidence/screenshots/local-adrive-v0-1440x900.png` | Article box width, content inset, title/media order and lazy-loaded dimensions match. All six recovered routes were scrolled through without failed images. | 1440x900 / 1 / DOM | route `/adrive` |
| Entry loading | `reconstruction/evidence/screenshots/home-intro-1500ms.png` | `reconstruction/evidence/screenshots/local/intro-v6-1500.png` | Overlay palette, 140px progress rail/fill, Awwwards badge and scroll rail align before the WebGL reveal. | 1440x900 / 1 / WebGL2 | 1500ms, `/` |
| Route cover/hold/reveal | `reconstruction/evidence/screenshots/route-target-1100.png`, `route-target-1300.png`, `route-target-1600.png` | `reconstruction/evidence/screenshots/local/route-local-1100.png`, `route-local-1300.png`, `route-local-1600.png` | Exact dot cells, radial extent, solid hold and reveal cadence align; recovered article is stable after the canvas unmounts. | 1440x900 / 1 / WebGL2 | `/` → `/adrive` |
| 404 route | `reconstruction/evidence/screenshots/route-404-target-light-1440x900.png` | `reconstruction/evidence/screenshots/local/route-404-local-v2-1440x900.png` | Standard 404 group has the same title, copy, desktop x/y/width/height and shell visibility; no route scroll rail is rendered. | 1440x900 / 1 / DOM | unmatched path, light |

## Baseline -> Editable

The lost source was reconstructed directly as the editable Vite project while immutable production HTML, bundle slices, runtime logs and screenshots were preserved under `reconstruction/evidence/`. There is therefore no second code directory representing a frozen intermediate baseline; this process-only divergence is recorded as P3.

| Level | Result | Evidence | Notes |
|---|---|---|---|
| Build | passed | `npm run typecheck`, `npm run build` | Editable project produces `dist/`. |
| Structural | passed | `src/`, `public/`, `vercel.json` | Component, route and static-asset boundaries are deployable. |
| Visual | passed | comparison table above | Editable project is the verified replay implementation. |
| Temporal | passed | `src/components/WebGLBackground.tsx`, `src/components/HyperspaceVisual.tsx`, `src/components/ScreenTransition.tsx` | Core GPU, particle, post-composite, scroll, entry and route timelines are editable. |
| Interaction | passed | Playwright automated interaction result | Theme order, direct shortcuts, scroll edges, menu and internal routes work. |
| Regression | passed | `npm audit --audit-level=high` | 0 vulnerabilities; browser console reports 0 errors. |

## Issues

| Severity | Category | Symptom | Return State | Status |
|---|---|---|---|---|
| P3 | External weather | Local chrome uses the captured 31°C fallback instead of a live weather request. | PROJECT_VERIFY | documented, external/non-blocking |
| P3 | Process | Baseline and editable replay share the repository root because recovery was performed directly into the new project. | PROJECT_VERIFY | documented, non-blocking |

## Repair Rounds

| Round | Hypothesis | Change | Result |
|---|---|---|---|
| 1 | Full viewport visuals belong to a persistent WebGL surface. | Locked `surface-2` through ablation/runtime trace; recovered all public assets. | Correct owner/backend and effect boundary established. |
| 2 | Source DOM/CSS can recover the editorial layout exactly. | Rebuilt the 12-column home, work grid, fixed chrome and six article routes from hydrated DOM/CSS. | Desktop/tablet/mobile scroll heights and key offsets match. |
| 3 | Missing diagonal bands are a render-graph wiring error. | Restored shatter between sine and bokeh after source audit. | Major cream/blue production bands reproduced. |
| 4 | Model mismatch comes from mesh/material decomposition and absent screen-space refraction. | Merged recovered meshes, restored source FOV/scales/tints and added a drawing-buffer refraction target. | Hello/cursor/contact bounds and glass gradients converge on source. |
| 5 | Hyperspace density is driven by source scroll travel, not elapsed time. | Ported the polar ray shader, cursor GLTF, travel formula and seven-ring algorithm. | Desktop/mobile hyperspace structure matches. |
| 6 | Remaining product gaps are interaction/responsive details. | Added scramble timing, theme modes/order, keyboard controls, hover hint, menu fixes and route/lazy-image tests. | 0 console errors; no P0/P1/P2 issues remain. |
| 7 | The foreground canvas is a reusable source transition rather than a disposable loading color. | Ported the radial mask, 16px masked-dot shader, exact cubic inversion, renderer flags, progress timing and route cover/hold/reveal sequence. | Entry and route frames converge at fixed times; six production article titles restored. |
| 8 | Unknown-path handling is part of the shared production shell. | Recovered the Next-style 404 title, horizontal error group, desktop geometry, chrome visibility and Vercel 404 routing. | Source/local error-group bounding boxes are identical and known article routes still resolve directly. |
| 9 | The remaining glass speckles come from scene composition rather than an unknown material. | Restored the source half-resolution half-float FBO, front-face glass state, GPU sticker atlas/click lifecycle and six-ray lens-flare pass. | Desktop light/dark and mobile fixed frames now reproduce the caustic dots, star cores, chromatic sticker refraction and particle interaction. |
| 10 | The prior interaction gate was too coarse to expose velocity and pointer-path mismatches. | Re-traced scroll, camera, work-layer and pointer post-process source; added Lenis, exact velocity/polarity, fluid/trail/flare and fixed-input comparisons. | Scroll curl, parallax, fluid response and pointer cells converge under locked inputs. |
| 11 | Residual mobile/header mismatch came from missing non-canvas overlays and font axes. | Recovered the fixed SVG grid, `wdth` font settings, themed hover panel and mobile radial menu transition. | Desktop headline/header geometry and the full 390×844 section/menu sweep converge. |

## Truth Audit

| Check | Result | Evidence |
|---|---|---|
| Critical facts have SOURCE/PARTIAL/GUESS labels | passed | `.web-shader-extractor/replay-manifest.json` |
| Leaf facts and wiring facts were audited separately | passed | `.web-shader-extractor/replay-manifest.json` |
| No fitted value is labeled SOURCE | passed | Source constants are tied to the prettified target bundle; local-only substitutions are GUESS/PARTIAL. |
| Known gaps state the blocking unknown and required evidence | passed | `.web-shader-extractor/known-gaps.md`; blocking unknowns are empty. |

## Gate Decisions

| Gate | Decision | Required Artifact | Evidence |
|---|---|---|---|
| TARGET_LOCK_GATE | passed | `scout-card.json` | `surface-2` locked through direct ablation/runtime evidence. |
| REPLAY_READY_GATE | passed | `replay-manifest.json` | Runtime, render graph, resources, timing, inputs and composite are recorded. |
| BASELINE_VERIFY | passed | `qa-report.md` | Source/replay screenshots and browser checks above. |
| PROJECT_VERIFY | passed | `qa-report.md` | Typecheck/build/audit/routes/interactions pass. |

## Plateau

- Rounds without progress: 0
- Decision: package the verified editable project; retain only external/process notes as explicit known gaps.

## Known Gaps

- See `.web-shader-extractor/known-gaps.md`.

## Final Status

`DONE_PROJECTIZED` — refreshed scroll/pointer/mobile interaction gates passed.
