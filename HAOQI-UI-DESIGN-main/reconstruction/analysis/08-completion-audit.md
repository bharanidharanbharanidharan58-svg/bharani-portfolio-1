# Completion audit

> Superseded for interaction timing by `09-scroll-pointer-dynamics.md`. The original package audit below remains valid for routes, assets and build integrity; the later audit re-opened and repaired the stricter scroll/pointer/mobile-menu gates before the follow-up commit.

Target: `https://haoqi.design/`  
Editable replay: repository root  
Initial verification date: 2026-07-15

## Outcome

The lost production site has been reconstructed as an editable Vite/React/TypeScript project. The repository contains the home experience, both WebGL surfaces, responsive DOM layout, fixed chrome and controls, six complete project routes, production 404 shell, local fonts/models/audio/images and deployment routing.

The final surface-2 repair removed the last visible implementation gap. The replay now uses the production half-resolution half-float refraction FBO, front-face glass material state, power-of-two GPU sticker atlas and lifecycle, pointer click bursts, and the source six-ray lens-flare composite. The production and replay both randomize sticker positions at runtime, so particle coordinates are not a deterministic screenshot gate.

## Visual and geometry gates

| Gate | Production | Replay | Result |
|---|---:|---:|---|
| Desktop home height (`1440×900`) | `12,319` | `12,319` | pass |
| Tablet home height (`768×1024`) | `14,711` | `14,711` | pass |
| Mobile home height (`390×844`) | `11,301` | `11,301` | pass |
| Desktop work / hyperspace / contact offsets | `1,587 / 4,219 / 11,419` | `1,587 / 4,219 / 11,419` | pass |
| Mobile work / hyperspace / contact offsets | `1,584 / 3,705 / 10,457` | `1,584 / 3,705 / 10,457` | pass |
| Desktop light glass/flare | fixed source frame | `glass-lens-flare-v1-1440x900.png` | pass |
| Desktop dark glass/flare | fixed source frame | `glass-lens-flare-dark-v1-1440x900.png` | pass |
| Mobile glass/flare | fixed source frame | `final-webgl-mobile-light-390x844.png` | pass |
| GPU pointer burst/refraction | source lifecycle | `final-click-sticker-burst-1440x900.png` | pass |
| Entry dot reveal | timed source frames | timed local frames at `1500/1900/2100/2550ms` | pass |
| Route cover/hold/reveal | timed source frames | local `1100/1300/1600ms` frames | pass |
| Production 404 group | exact DOM boxes/title | exact DOM boxes/title | pass |

The mobile WebGL replay produced 181 animation frames over a 1.505-second browser sample on the verification machine, with no console errors.

## Route and media gates

| Route | Recovered title | Fully loaded replay height | Media |
|---|---|---:|---|
| `/reunimos` | `Reunimos™` | `1,862` | pass |
| `/inspire_mono` | `Inspire Mono` | `3,007` | pass |
| `/wasm_design_utils` | `Wasm design utils` | `3,000` | pass |
| `/adrive` | `aDrive 阿里云盘` | `11,038` | 14/14 decoded, dimensions match |
| `/shore_icon` | `Shore Icon` | `10,909` | 11/11 decoded, dimensions match |
| `/teambition` | `Teambition` | `900` | pass |
| unmatched path | `404: This page could not be found.` | `900` | pass |

Direct article entry does not replay the home intro. Internal navigation retains the source cover/hold/reveal sequence and swaps route/title only under the solid cover. The sole observed aborted request was the external Reunimos iframe while the automated test navigated away; there were no failed local assets or HTTP error responses in the replay test.

## Build, runtime and security gates

- `npm run typecheck`: pass.
- `npm run build`: pass; only Vite's informational large-chunk warning remains.
- `npm audit --audit-level=high`: 0 vulnerabilities.
- Browser console: 0 errors across home, six articles, transition and 404.
- Secret scan excluding dependencies/build output: no matches.
- All `.web-shader-extractor` JSON and `vercel.json`: valid JSON.
- Production evidence containing an exposed weather credential was deleted and replaced by a redacted note; no credential is present in editable source or evidence.

## Deliberate external difference

The chrome displays the captured `31°C` value instead of calling the production weather provider. Restoring a leaked browser credential would be unsafe. A future live implementation should use a newly authorized server-side credential or proxy; it is not required for visual, content, route or interaction parity.

## Run and package

```bash
npm install
npm run dev
```

Production package:

```bash
npm run build
npm run preview
```

`vercel.json` preserves filesystem assets, rewrites the six known SPA routes to the app shell, and returns the recovered shell with HTTP 404 for unknown paths.

## Durable evidence

- Source/runtime evidence: `reconstruction/evidence/`
- Module analyses: `reconstruction/analysis/00-project-map.md` through this file
- Shader replay manifest: `.web-shader-extractor/replay-manifest.json`
- Visual QA and repair rounds: `.web-shader-extractor/qa-report.md`
- Remaining external/process notes: `.web-shader-extractor/known-gaps.md`

Final gate: `DONE_PROJECTIZED`.
