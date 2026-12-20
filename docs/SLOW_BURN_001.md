# Slow Burn 001 — native film cadence export

Status: experimental branch; not a release.

The user wants film feel, smaller playable files and no custom decoder.
This is an explicit downstream transport option; the accepted score,
timeline, color, grain, rain, camera, topology, ASS cue times, source audio
handling and default Delivery path are not changed by Slow Burn. On existing
score-driven renders, the renderer produces an internal 24000/1001 field
and repeats it at 30 fps before typography. Slow Burn outputs that existing
internal cadence directly at the typography seam. Typography may consequently
land on a different display frame; semantic cue times and subtitle sidecars
remain unchanged. Upstream visual computation remains at the prior render
rate. This is not a screen recording or a second renderer.

## Export
After choosing a song, generate six visions and KEEP one. In the render
slate, choose Delivery (unchanged), Slow Burn HEVC or Slow Burn AV1.
Slow Burn filenames have distinct suffixes. Standard MP4, 1080p in the
UI, 4:2:0 and AAC 320k. HEVC uses CRF 26 (an unmeasured midpoint between
CRF 23 and 28), medium, hvc1. AV1 uses SVT preset 8, CRF 34, four
threads (the prior sample setting), without synthesized grain. A build
without the encoder will fail visibly; it will not silently switch codecs.
The existing FULL_MEASURE_FFMPEG environment override can select an
appropriate FFmpeg build. No default profile changed.

The receipt adds the native transport cadence and observed ffprobe
frame rates for Slow Burn. Codec and native rate are validated before
acceptance; normal duration and witness-window checks still apply. On
the legacy path, a request for Slow Burn without an accepted timeline
is refused rather than silently rendering conventional H.264.

## Rosemary evidence
Measured four aligned 3-second windows (360 frames per profile) of a
207-second 1080p30 H.264 export, source 1,047,386,946 bytes.
Reference self SSIM exactly 1.0 in each window. The following full
sizes and times are estimates from samples, not full-file measurements.

| Profile | Estimated GB | Mean SSIM | Min SSIM | Encode min |
|---|---:|---:|---:|---:|
| HEVC23 | 0.940 | .9490 | .9191 | 24.66 |
| HEVC28 | 0.482 | .9075 | .8624 | 20.81 |
| AV1-28 | 1.428 | .9606 | .9391 | 8.83 |
| AV1-34 | 0.978 | .9435 | .9138 | 8.54 |
| H26428 | 0.456 | .8992 | .8507 | 10.24 |
| AV1 grain (separate run) | 1.241 | .9523 | .9265 | 29.12 |

HEVC23 in the separate grain run took an estimated 44.9 min, indicating
timing differences between runs. None of the tested profiles beat
HEVC23 on both size and the original per-window SSIM screen. Grain
synthesis at the tested configuration made the sample about 32% larger
than HEVC23, so not adopted in this phase. Native cadence has about 20%
fewer output frames than 30 FPS; file-size savings are not necessarily
proportional. No claim of a visual win or Rosemary-specific native savings.

## Local proof
Node 24.24 / system FFmpeg 7.1.6; source files retrieved from main commit
3652c2a96b6b287cda316d1c92daadf7c7417eaf through the GitHub connector.
Full clone failed TLS verification. No CI request, no tag, no release.

- node --test tests/output-profiles.test.cjs tests/slow-burn.test.cjs:
  7 passed. First attempt on a 320x180 fixture failed the existing minimum
  wave geometry; rerun at 640x360 passed the actual production renderer
  on the same synthetic accepted timeline, encoded and fully decoded.
  Delivery 330669 B at 30 fps, HEVC Slow Burn 148008 B at 24000/1001,
  AV1 Slow Burn 137256 B at 24000/1001. These are synthetic witnesses
  at unlike quality settings, not a matched-quality compression win.
- node --test tests/temporal-sampling.test.cjs tests/render.test.cjs:
  14 passed.
- node --check src/renderer/app.js, src/render/render.cjs,
  src/render/render-base.cjs: passed individually.
- node scripts/build-ui-witness.cjs: succeeded locally from production source.
- Browser screenshot run could not launch: Chromium executable missing.
  JSDOM, Playwright, and packaged Electron dependencies not available;
  full npm verify, UI integration test, screenshot baselines, Windows
  package, VLC and YouTube upload are pending. Do not promote until checked.
- UI impact: visual + behavioral
- browser witness: FAIL (Chromium binary missing; build only succeeded)
- visual delta: expected, not inspected
- packaged witness required: yes
- packaged witness: FAIL (not run; dependencies unavailable)
- GitBook ontology changed: no

No original media or canonical artifacts committed. No change to score,
timeline or renderer profile definitions. Transport receipt and
export cadence extend only opt-in profiles. The new integration test
and source patch require browser and packaged review before release.

Next: compare one actual Rosemary native render against Delivery using
the same accepted score/timeline, image and audio, viewing and uploading
short specimens before choosing a mixtape-season default. Next research
phase: experimentally design a coherent texture operator with its own
canonical policy/version and perceptual witness; do not silently denoise
or replace existing authored grain.
