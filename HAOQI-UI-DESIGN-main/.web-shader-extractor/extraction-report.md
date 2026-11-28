# Extraction Report

## Source

- URL: `https://haoqi.design/`
- Captured at: `2026-07-15T04:12:49+08:00`
- Permission boundary: public production deployment, with explicit owner authorization to reconstruct the lost source

## Target Visual

The recovered target is the full personal portfolio: a fixed fluid/glass WebGL home background, scroll-coupled 3D word models, a sticky hyperspace sequence, randomized sticker particles, responsive editorial DOM sections, fixed navigation chrome, theme/sound controls, six long-form project routes and the shared production 404 shell.

## Target Surface Group

- Locked target: `surface-2` — `div.fixed.-z-1 canvas`
- Backend/owner: main-thread WebGL2, Three.js r184
- Boundary: full-viewport persistent background behind the home scroll container
- Secondary surface: short-lived intro/route-transition `surface-1`, source-traced and replayed by `ScreenTransition.tsx`

## Evidence Summary

- Public HTML, CSS and target-bound JavaScript chunks are preserved in `reconstruction/evidence/source/`.
- Canvas ownership/backend and ablation evidence are preserved in `reconstruction/evidence/runtime/` and `reconstruction/evidence/screenshots/`.
- Exact public models, fonts, stickers, work images, music and article media are recovered under `public/`.
- Module-by-module analysis is preserved in `reconstruction/analysis/00-project-map.md` through `09-scroll-pointer-dynamics.md`.
- Fixed desktop/mobile, light/dark, hyperspace, footer and route comparisons are listed in `.web-shader-extractor/qa-report.md`.

## Replay Route

`PIPELINE_REPLAY`

## Captured Facts

- Surface: fixed `surface-2` is the persistent background; ablation removes the GPU visual while preserving DOM.
- Runtime/backend: Three.js r184, React Three Fiber, main-thread WebGL2.
- Render graph: vignette -> swirl -> sine -> shatter -> bokeh -> output -> GPU stickers/non-glass FBO -> screen-space glass models -> six-ray lens flare.
- Resources: three source GLTF/GLB models, 12 sticker PNGs, exact fonts, work media and article media.
- Timing: Three.Clock elapsed seconds, requestAnimationFrame, Lenis `1.3.23`, damped pointer/camera response, scroll-normalized transforms, work-layer velocity attack/release and path-length SVG writing.
- Inputs: pointer, `.home-scroller` scroll, resize/FOV targets, theme, route and section bounds.
- Output/composite: sRGB custom shader path, no tone mapping on shader materials, fixed GPU canvas behind DOM; exact premultiplied-alpha option is PARTIAL.
- Transition: source radial mask plus 16px masked-dot sampling, exact renderer flags, palette, 0.8s easing and route hold/reveal sequence.
- DOM overlay: fixed responsive SVG grid with mix-blend-difference, exact gap/cross paths, variable-font width axes and the same radial transition reused behind the mobile menu.

## Baseline

- Path: `src/components/WebGLBackground.tsx`, `src/components/HyperspaceVisual.tsx`, `src/components/ScreenTransition.tsx`, `src/pages/HomePage.tsx`
- Status: source-to-replay verified. The editable project was used as the iterative baseline because the original source repository no longer existed.

## Editable Project

- Path: repository root (`/Users/duanhangyu/Documents/Hanqi website`)
- Status: Vite/React/TypeScript production project; typecheck, build, dependency audit, browser runtime, responsive screenshots, theme/keyboard interaction and all recovered routes pass.

## Known Gaps

- Live weather integration remains credential-free and uses the captured static fallback.
- Baseline/editable separation is a process note with no user-visible effect.
- See `.web-shader-extractor/known-gaps.md` for evidence and next steps.

## Deferred Work

- Add an authorized server-side weather integration only if live weather is required; never restore the leaked client credential from production evidence.
