# Persistent WebGL background recovery

Target: `.fixed.-z-1 canvas` (`surface-2`)  
Truth status: target attributed and locked

## Ownership and renderer

- `SOURCE`: main-thread WebGL2, created by Three.js revision 184.
- `SOURCE`: React Three Fiber supplies a perspective camera at `[0, 0, 22]` and a DPR range of `[1, 2]`.
- `SOURCE`: renderer attributes include alpha, depth and antialiasing; `powerPreference` is `high-performance` and `preserveDrawingBuffer` is false.
- `SOURCE`: hiding only this canvas removes the fluid field, all 3D models, stickers and section backgrounds while preserving the DOM grid and text.
- `SOURCE`: there are no Worker or OffscreenCanvas transfers for the target renderer.

## Scene assets and scroll coupling

| Key | Public asset | Principal configuration |
| --- | --- | --- |
| `hello` | `/model/hello.gltf` | position `[-0.1, 0, 2]`, scale `22` desktop, rotation interpolation from roughly 240° to 90°, scroll factor `0.72` |
| `cursor` | `/model/cursor.glb` | desktop position `[11.6, -4.2, -3]`, scale `0.1`, blue tint family, up to 720° scroll-driven rotation |
| `cnt` | `/model/cnt.gltf` | scale `19`, initial X rotation `-180°`, white/blue/steel tint family, footer section |

Twelve sticker textures at `/sticker_img/s_01.png` through `s_12.png` are packed into an instanced particle atlas. The recovered desktop particle settings include count `12`, fall distance `48`, Z depth `4`, wind strength `1.8`, scale `1.4`, rotation speed `0.8` and fall speed `1.8`.

The editable replay now uses the same power-of-two canvas atlas, per-instance `uvRect` attribute, 2048-instance pool, spawn/fade/reset equations, depth sorting and pointer-click one-shot burst. Both the continuous particles and click bursts stay inside the R3F scene, so the refraction FBO sees them before the glass pass just as production does. Particle coordinates remain intentionally nondeterministic because both implementations seed them with `Math.random()`.

## Pointer and camera behavior

- `SOURCE`: camera parallax is enabled with strength `1.4`, lag `0.18`, rotation contribution `0.12` and leave-lag `0.05`.
- `SOURCE`: the cursor light is exponentially damped toward pointer-derived coordinates with factor `exp(-6 × delta)` on the Z=0 plane.
- `SOURCE`: render targets use half resolution and half-float textures for the refractive glass pass.

## Refractive model pass

The scene first renders non-glass geometry into an off-screen target and then samples that texture through a custom transparent refraction material on layer 10.

Core optical constants recovered from the target-bound source:

- refraction power `0.72`
- chromatic aberration `0.14`
- specular strength `1.2`
- spectral loop count `3`
- light Z `0.5`
- six spectral IOR channels

Light-theme glass uses cyan-to-white tints (`#009dff` → `#ffffff`), shininess `120`, fresnel power `1`, fresnel strength `0.24`, brightness `0.78`, contrast `0.9` and maximum alpha `0.92`. Dark-theme glass uses light-blue-to-steel tints (`#64c3ff` → `#8e9dc4`), shininess `100`, fresnel power `3`, fresnel strength `0.72`, brightness `0.6`, contrast `0.98` and maximum alpha `0.4`.

The final dense highlights are not a separate glass-noise approximation. The source renders the scene through a six-ray lens-flare pass after glass composition: intensity `0.7`, threshold `0.99`, gate `0.88`, hotspot power `32`, half-resolution flare target, two-frame cadence and light/dark tail colors `#ffa300`/`#1600ff`. Restoring this exact pass reproduced the dotted caustic lines and star cores on both the background and refractive geometry.

## Fluid background graph

The exact source constructs a low-resolution full-screen shader pipeline at resolution scale `0.3`:

1. Vignette/displacement pass.
2. Swirl/pinch pass.
3. Sine-wave distortion pass.
4. Voronoi “shatter” displacement pass, angle `-45°`, spread `0.9`, skew `0.9` and cell scale `16`.
5. Bokeh/lens pass.
6. Output composition and color-space conversion.

Important correction from the prettified bundle: the shatter pass is filtered out only from the list of pointer-following consumers. It remains in `prePasses` and therefore is part of every rendered frame. Restoring it reproduced the production background’s diagonal cream/blue fragments.

Light colors: base `#ffead6`, vignette `#6196ff`, output `#acffb9`, output mix `0.65`, edge `-0.16`. Dark colors: base `#2c4bd5`, vignette `#00000d`, output `#00344c`, output mix `0.95`, edge `-0.82`. The common effect center starts at `[0.5, -0.1]`.

## Intro surface distinction

`surface-1` is a separate foreground renderer used for the roughly three-second intro/route transition. It draws the expanding dot-grid reveal with pixel size `4`, radius scale `0.9` and light/dark colors `#FBFAF4` and `#0F1111`, then disposes its context. It is not required for the persistent background after the transition.

## Evidence and recovered source

- `reconstruction/evidence/runtime/target-binding.json`
- `reconstruction/evidence/screenshots/home-background-ablation-hidden.png`
- `reconstruction/evidence/screenshots/home-background-restored.png`
- `reconstruction/evidence/screenshots/local/glass-lens-flare-v1-1440x900.png`
- `reconstruction/evidence/screenshots/local/glass-lens-flare-dark-v1-1440x900.png`
- `reconstruction/evidence/screenshots/local/final-webgl-mobile-light-390x844.png`
- `reconstruction/evidence/screenshots/local/final-click-sticker-burst-1440x900.png`
- `reconstruction/evidence/source/target/1098c2541054fc77.js`
- `reconstruction/evidence/source/target/7758f29a8aeb1c60.js`
- `reconstruction/evidence/source/slices/7758f29a8aeb1c60.pretty.js`

The editable implementation should port the recovered shader code into named modules instead of depending on the minified production chunk.

## Editable replay status

`src/components/WebGLBackground.tsx` now implements the complete six-stage fluid graph, half-resolution half-float non-glass refraction capture, source front-face glass shader, GPU sticker atlas/lifecycle, six-ray lens-flare composite, merged-and-centered recovered GLTF geometry, responsive camera FOV, theme-specific tint pairs and section-coupled model transforms. `src/components/HyperspaceVisual.tsx` implements the recovered cursor expansion and polar ray shader; its time input follows the production formula `(localViewportProgress + 1) / 9` across the eight-screen journey.
