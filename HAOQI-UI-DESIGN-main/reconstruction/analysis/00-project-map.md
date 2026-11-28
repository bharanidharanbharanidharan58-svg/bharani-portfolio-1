# Project reconstruction map

Captured: 2026-07-15 (Asia/Shanghai)

## Known production facts

- `SOURCE`: canonical origin is `https://haoqi.design/` and the root route returns HTTP 200.
- `SOURCE`: response headers identify Next.js on Vercel (`x-powered-by: Next.js`, RSC vary headers).
- `SOURCE`: page title is `HAOQI©2026`; description is `Digital Product Designer & Builder © 2026`.
- `SOURCE`: the root server HTML contains fixed global navigation, home content, selected-work grid, contact footer, Awwwards badge, an intro/loading overlay, and two full-viewport canvases.
- `SOURCE`: public internal routes linked from the home HTML include `/reunimos`, `/inspire_mono`, `/wasm_design_utils`, `/adrive`, `/shore_icon`, and `/teambition`.
- `SOURCE`: the root page uses a short-lived foreground WebGL2 transition canvas and a persistent background WebGL2 canvas. Both are main-thread Three.js r184 renderers; the background target is locked by direct canvas ablation and renderer-source tracing.

## Visible home content modules

1. Persistent fixed header: brand, Work, Contact, theme, sound, local time, pointer coordinates.
2. Intro/loading layer: center progress bar and full-screen canvas transition.
3. Hero: small design/engineering descriptor, systems statement, biography, oversized headline.
4. Biography/signature section: animated inline SVG signature plus two large text paragraphs.
5. Selected work grid: ten visible project/event cards with mixed internal/external destinations.
6. Sticky manifesto transition: “Innovate / with / purpose”.
7. Full-screen contact footer with email and social links.
8. Awwwards badge.
9. Persistent background visual canvas.

## Recovery strategy

- Preserve production HTML, CSS, chunk, font, image, video, and audio URLs as evidence.
- Recover exact authored copy, SVG paths, tokens, breakpoints, and asset dimensions from public responses.
- Use browser runtime evidence for actual computed styles, hydrated DOM, canvas context/backend, interactions and animation timing.
- Rebuild editable components rather than shipping copied minified bundles, but keep exact public media and shader facts whenever they can be extracted authoritatively.
- Validate at 1440×900 desktop and representative mobile/tablet sizes, then expand across internal route templates.

## Current unknowns

- Full project-route content, per-route media inventories and shared route-template boundaries.
- Exact theme-switch, sound-button, hover and route-transition choreography.
- Responsive layout and WebGL tuning below the desktop reference viewport.
- Whether every internal route retains the persistent renderer or selectively replaces it.
