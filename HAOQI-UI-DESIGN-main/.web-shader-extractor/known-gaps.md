# Known Gaps

| Gap | Severity | Unknown Class | Evidence | Impact | Next Step |
|---|---|---|---|---|---|
| Live weather provider | P3 | external | redacted request log and fixed chrome screenshots; production changed between `30°C` and `38°C` during the interaction audit | The local footer reports the captured `31°C` fallback instead of querying live weather. No credential was copied into the client. | Supply an authorized server-side weather credential/proxy and replace the fallback. |
| Frozen intermediate baseline directory | P3 | process | immutable source evidence under `reconstruction/evidence/`; editable code under `src/` | No user-visible effect. The recovery project itself became the iterative baseline, so `capture-baseline/` and `editable-project/` are not separate code copies. | If process separation is required, tag/archive the current verified project before future feature work. |

## Fidelity Tier

`PIPELINE_REPLAY`

## Non-Blocking Assumptions

- Production and replay use the same `Math.random()`-seeded GPU sticker lifecycle, so single-frame coordinates are intentionally not used as a visual gate.
- The replay uses `31°C` as a static, credential-free fallback while the public target remains live.
- Persistent surface-2 premultiplied-alpha behavior remains labeled PARTIAL because that renderer option was not directly logged; surface-1 is SOURCE (`true`).
