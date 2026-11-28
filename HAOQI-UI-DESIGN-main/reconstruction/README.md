# haoqi.design reconstruction ledger

This directory is the durable evidence and decision log for rebuilding the public production site at `https://haoqi.design/`.

## Working rules

- Production observations are evidence; inferred implementation details are labelled `GUESS` until corroborated.
- Large captures live under `evidence/`; module summaries live under `analysis/`.
- The editable application lives at the repository root. Raw shader/canvas replay work, if required, stays separate until its baseline is verified.
- Every visual milestone is checked against source screenshots at matching viewports.

## Module order

1. Global shell, typography, tokens, header, theme, pointer and transitions.
2. Home route structure, work grid, contact/footer, scroll choreography.
3. Shared canvas/WebGL surfaces and their coupling to DOM/scroll/pointer.
4. Internal project route template and route-specific content/assets.
5. Mobile/tablet responsive behavior.
6. Multi-viewport visual regression and interaction QA.

## Current state

The repository began as an empty Git repository. It now contains an editable Vite/React/TypeScript reconstruction with all seven public routes, localized production media, responsive layouts, theme and sound controls, ASCII text reveals, and a source-traced Three.js visual layer.

The home document has the same measured scroll height and key section offsets as production at `1440×900`, `768×1024`, and `390×844`. All six project routes load without broken media; their fully loaded article heights match production. The source-traced WebGL dot-grid entry and route transitions are documented in `analysis/07-intro-and-route-transition.md`. The final WebGL repair also restores the source GPU sticker atlas, half-resolution refraction target and six-ray lens-flare composite. Remaining differences are limited to intentionally nondeterministic particle coordinates and the credential-free `31°C` weather fallback; the completion record is in `analysis/08-completion-audit.md`.
