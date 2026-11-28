# Editable implementation status

Last verified: 2026-07-15

## Recovered application

| Surface | Evidence used | Editable implementation | Status |
| --- | --- | --- | --- |
| Global shell | server HTML, production CSS, desktop/mobile screenshots | `SiteChrome.tsx`, theme persistence, sound, responsive menu, scroll indicators, Awwwards badge | Implemented |
| Home hero/about | production DOM, route metrics, three viewport baselines | semantic React sections and exact responsive grid/spacing | Implemented |
| Selected work | hydrated DOM, all image pairs, hover captures | ten-card responsive work grid with local assets and route links | Implemented |
| Fluid field | target-bound Three.js bundle and five intermediate shaders plus output | low-resolution vignette → swirl → sine → shatter → bokeh graph | Implemented |
| Glass models | GLTF assets and production shader source | merged centered geometry, half-resolution screen-space RGB refraction, tint, specular/fresnel, light/dark palettes | Implemented |
| GPU particles | atlas/instancing source, twelve PNGs and click runtime probes | power-of-two atlas, source lifecycle/wind/fade equations and click bursts inside the refracted scene | Implemented |
| Lens flare | exact post-pass source and fixed light/dark comparisons | six-ray half-resolution flare, source cadence, threshold/gate and theme tail colors | Implemented |
| Hyperspace | cursor geometry, exact polar ray fragment shader, scroll formulas | 3D cursor expansion, ray field, four copy stages and seven journey rings | Implemented |
| Contact | exact model, DOM and scramble module | section-coupled glass model, source-shaped text/footer grid and ASCII reveal | Implemented |
| Project routes | exact hydrated article subtrees and 40 recovered images | six direct routes with localized media and production CSS | Implemented |
| Intro | source transition modules plus four timed production screenshots | exact radial mask, 16px masked-dot shader, progress rail and source easing/timing | Implemented |
| Route transitions | target source plus cover/hold/reveal production frames | shared dot-grid canvas, measured route hold, source titles and bidirectional reveal | Implemented |
| 404 route | production status, DOM, computed geometry and fixed screenshot | exact standard error group/title, shared chrome and deployment-level 404 response | Implemented |

## Geometry verification

The editable home currently matches the production document metrics at the three captured viewports:

| Viewport | Production height | Local height | Key matching offsets |
| --- | ---: | ---: | --- |
| `1440×900` | `12,319` | `12,319` | work `1,587`, hyperspace `4,219`, contact `11,419` |
| `768×1024` | `14,711` | `14,711` | section sequence and eight-screen journey |
| `390×844` | `11,301` | `11,301` | work `1,584`, hyperspace `3,705`, contact `10,457` |

Fully loaded project-route heights and media dimensions also match production. Browser checks found no page errors and no failed local media requests.

Entry and route-transition timing is separately documented in `07-intro-and-route-transition.md`. Fixed frames at 1500ms entry and 400/1100/1300/1600ms navigation confirm the recovered dot-grid mask, full-cover hold and reveal cadence.

## Known residual differences

- Production and replay both seed stickers with `Math.random()`, so single-frame particle coordinates are expected to differ even though the atlas, spawn, drift, fade, reset and click-burst lifecycle are source-matched.
- Production weather uses a live service; the editable shell intentionally displays the captured `31°C` value and does not ship the recovered client credential.

The remaining difference is external/nondeterministic rather than an unresolved visual implementation gap. See `08-completion-audit.md` for the final gate record.
