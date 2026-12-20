# NEXTGEN-TOASTER-027 — Slow Burn

Experimental continuation of NEXTGEN-026 at 6a396536a28df824441be393df14f9fb6dc035c9. The human-tested Let It Find Us receipt reports d1ca7df6e5b58aeecfe25ac00704c785c62e97dd, GitHub's test merge with an identical source tree.

The desktop render controls now default to Daily Toast: H.264 CRF 28, fast preset, 30 fps. Slow Burn selects CRF 28 medium; Fine Toast retains delivery CRF 23 medium. Master CRF 19 and experimental HEVC CRF 25 remain available. Film output is explicit 24000/1001. Resolution stays 1080p in the desktop flow. Audio remains AAC 320k for delivery profiles.

API calls that omit a profile retain their previous delivery default. Legacy calls without an accepted timeline reject explicitly requested profiles rather than silently ignoring them. Choose and KEEP a candidate to use the new profiles.

Changing transport does not regenerate or mutate accepted score/timeline artifacts. Cadence changes sampling and output pixels, so pixel identity across frame rates is not claimed. Receipts add outputCadence and performance fields. pipelineSeconds measures FFmpeg's combined visual generation, encoding, and muxing pipeline; encodeOnlySeconds is null. elapsedSeconds remains the broader render duration. Output bytes already live in output.sizeBytes. No promise of a particular speedup or size saving is made.

Validation:
- npm --prefix src/full-measure run check: passed, 432 scripts at initial check.
- npm --prefix src/full-measure test: 1071 passed, 0 failed after installing bundled FFmpeg/ffprobe. Initial environment-only failures (missing bundled FFmpeg; system FFmpeg filter incompatibility) resolved by installing the pinned binaries.
- npm --prefix src/full-measure run smoke: legacy full render, image/audio-copy render, and kept candidate render passed.
- node src/full-measure/scripts/smoke-slow-burn.cjs: four real production renders and decode checks passed: daily/30, slow/30, delivery/30, daily/24000/1001. ffprobe confirmed exact frame rates; all four retained the same timeline hash and source objects.
- Focused profile/cadence/JSDOM checks passed, including default selection, IPC render payload, and no candidate regeneration.
- Chromium download was blocked (403); installed Chromium launcher has no executable. Headless Electron failed in this container. Screenshot baselines were not updated.

UI impact: visual + behavioral
browser witness: FAIL — runtime unavailable; generated witness build passed
visual delta: expected
packaged witness required: yes
packaged witness: pending Windows human test
GitBook ontology changed: no

Application version: 0.0.0-beta.27. Windows portable build is unsigned. No main merge, tag, release, or Actions execution is part of this slice. Publication uses a branch commit with [skip ci], without opening a PR. Generated build-info is prepared from that commit during packaging.

Build locally on Windows with Node 22+:

```powershell
npm --prefix src/full-measure ci
npm --prefix src/full-measure run prepare-build-info
npm run dist:win -- --publish never
```

Check the new profile and frame-rate selectors, render a known song, compare file size/render time and watch the whole output. Full-song production speed and visual acceptance remain machine-specific and require the user's test.
