# Design system recovery

Captured: 2026-07-15 (Asia/Shanghai)

This document records directly observed production values. `SOURCE` means the value was read from public HTML, CSS, a public asset or the hydrated browser. `PARTIAL` means the behavior is observed but its complete state machine has not yet been recovered.

## Typography

- `SOURCE`: primary sans family is `tiktok`, loaded from `/fonts/TikTokSans.ttf`.
- `SOURCE`: UI monospace family is `mono`, loaded from `/fonts/GeistMono[wght].ttf`.
- `SOURCE`: display monospace family is `tronica-mono`, loaded from `/fonts/DepartureMono-Regular.otf`.
- `SOURCE`: the body uses `tiktok`; small labels, counters and instrumentation use the mono families.

The recovered font binaries are stored under `public/fonts/` so the editable build does not depend on the production host.

## Color tokens

### Light theme

| Token | Value |
| --- | --- |
| `--label` | `0, 0, 0` |
| `--label-d` | `54, 54, 48` |
| `--background-deep` | `251, 250, 244` |
| `--line` | black at `0.10` alpha |
| `--background-elevated` | `#efede7` |

### Dark theme

| Token | Value |
| --- | --- |
| `--label` | `255, 255, 255` |
| `--label-d` | `230, 232, 232` |
| `--background-deep` | `15, 17, 17` |
| `--line` | white at `0.08` alpha |
| `--background-elevated` | `#191b1b` |

- `SOURCE`: text selection is neon green `#c0fe04`.
- `SOURCE`: the desktop light-theme body resolves to `rgb(251, 250, 244)`.
- `SOURCE`: the WebGL layer supplies the pale blue/cream fluid field, models and particles behind the otherwise transparent content grid.

## Layout primitives

- `SOURCE`: the page shell fills the viewport and delegates scrolling to an internal `overflow-y: auto` container with overscroll containment and hidden scrollbars.
- `SOURCE`: at `1440×900`, that container has a measured content height of `12,319px`.
- `SOURCE`: global vertical and horizontal rules form the visible editorial grid. Cross marks sit at major grid intersections.
- `SOURCE`: the header remains fixed over the page and contains brand, section links, theme, sound, local time and live pointer coordinates.
- `SOURCE`: CSS breakpoints are Tailwind-compatible values at `40rem`, `48rem`, `64rem`, `80rem` and `96rem`.

## Shared interaction language

- `SOURCE`: a dot-grid WebGL intro covers the viewport during initial loading and is removed after roughly three seconds.
- `SOURCE`: the background renderer responds to pointer position with damped camera parallax and cursor-following light movement.
- `PARTIAL`: nav labels, project-card labels and the contact headline use scramble/reveal animation. Exact timing variants still need route-level inspection.
- `SOURCE`: optional background audio is `/bgm.mp3`, loops at volume `0.35` after user activation.

## Evidence

- `reconstruction/evidence/source/site.css`
- `reconstruction/evidence/source/home.html`
- `reconstruction/evidence/runtime/home-layout-1440x900.json`
- `reconstruction/evidence/screenshots/home-1440x900-top-settled.png`
- `public/fonts/`
