# Project-route recovery

Reference viewport: `1440×900`, DPR 1

## Shared route template

All six internal routes use the same article shell:

- fixed global header and bottom instrumentation;
- fixed Awwwards nominee badge at the left edge;
- internal full-height scroll container with hidden scrollbar;
- centered article, `max-width: 880px`, `24px` side padding, `72px` vertical padding on small screens and `96px` on desktop;
- article title block begins after `10vh` top padding;
- `TikTok Sans` for prose and headings, `Departure Mono`/`Geist Mono` for navigation, metadata, code and instrumentation;
- translucent elevated metadata card at the end of every article;
- no persistent WebGL canvas on project routes.

The exact hydrated article subtree for every route is preserved under `reconstruction/evidence/dom/routes/`. These fragments contain the authored prose, links, headings, code blocks, captions and media ordering without Next.js runtime scripts.

## Route inventory

| Route | Title | Date / period | Production height | Content type |
| --- | --- | --- | ---: | --- |
| `/reunimos` | Reunimos™ | May 31, 2026 / 2024–2026 | 1,862px | Chinese product essay plus live iframe preview |
| `/inspire_mono` | Inspire Mono | May 07, 2026 / 2025 | 3,007px | Chinese process note, font download and 15-image grid |
| `/wasm_design_utils` | Wasm design utils | May 31, 2026 / 2025 | 3,000px | Chinese API documentation and syntax-highlighted code |
| `/adrive` | aDrive 阿里云盘 | Jan 07, 2022 | 11,038px fully loaded | Long Chinese case study with 14 images |
| `/shore_icon` | Shore Icon | Mar 01, 2022 / 2022 | 10,909px fully loaded | Long Chinese icon-system essay with 11 images and code |
| `/teambition` | Teambition | May 31, 2026 / 2018–2020 | 898–900px | English work-in-progress note |

Unmatched paths use the production 404 title and standard horizontal `404 | This page could not be found.` group. Its desktop bounding boxes match production exactly (`h1: x579/y521.5/w69.3047/h49`; `h2: x668.3047/y521.5/w192.6875/h49`). The shared chrome and Awwwards badge remain, while the route scroll indicator is omitted. Vercel routing preserves the six SPA article entries and returns the recovered shell with HTTP 404 for unmatched paths.

The earlier shorter aDrive/Shore measurements were taken before below-the-fold lazy images had loaded. A production/local scroll-through confirmed identical natural dimensions, rendered image heights and final article heights.

## Localized media

- `public/blog/mono/`: `Cover.png` and `1.png`–`14.png`, all `1920×1080`.
- `public/blog/adrive/`: `ad1`–`ad14` in their original JPEG/PNG formats.
- `public/blog/shore/`: `icon01.png`–`icon11.png`.
- `public/fonts/InspireMono.zip`: the production downloadable font archive.
- Reunimos intentionally remains a live `<iframe>` to `https://www.reunimos.cc`; it is the product being demonstrated, not a lost local asset.

The 40 recovered route images total about 18.8 MB. They must be served locally in the editable build so the restored portfolio is not coupled to the temporary Vercel image host.

## Route-specific behavior

- `SOURCE`: article images open from a regular media grid and use the pointer as a zoom affordance. A full lightbox interaction still needs explicit replay testing.
- `SOURCE`: code blocks show a language label, line numbers, syntax highlighting and a `COPY` control.
- `SOURCE`: the footer metadata characters and link labels participate in the same scramble/glitch language as the home contact section.
- `SOURCE`: Reunimos embeds a responsive product preview with a fixed authored aspect at desktop.
- `SOURCE`: Inspire Mono provides `/fonts/InspireMono.zip` as a wide pill-shaped download control.

## Evidence

- `reconstruction/evidence/source/routes/`
- `reconstruction/evidence/dom/routes/`
- `reconstruction/evidence/screenshots/routes/`
- `reconstruction/evidence/screenshots/route-404-target-light-1440x900.png`
- `reconstruction/evidence/screenshots/local/route-404-local-v2-1440x900.png`
- `reconstruction/evidence/network/routes/`
