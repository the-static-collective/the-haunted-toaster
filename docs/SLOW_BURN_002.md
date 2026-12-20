# Slow Burn 002 — the Rosemary default

Status: experimental desktop default on this branch, not a published binary.

## Human witness
The full Rosemary test receipt used HEVC CRF 28, medium, 4 threads,
x265 pools=4:frame-threads=1, MP4/hvc1, yuv420p, and exact 24000/1001.
The original 1,047,386,946 B became 511,462,800 B (51.17% saved),
video duration 207.040167 s, run elapsed 864.693 s (includes output
validation), copied AAC, full FFmpeg decode validated. The human viewer
said it was not worse than the appearance after YouTube processing and
asked for it as the new Toaster default. This is a human visual comparison,
not proof of an actual YouTube upload or matched objective quality.
The full receipt was for conversion of a completed 30 FPS MP4, not
the native renderer. No personal path or private source is retained here.

## Desktop behavior
The Export select starts at Slow Burn HEVC 28 / 23.976. That profile's
encoder arguments match the tested codec configuration. Film profiles
sample the existing field at the 24000/1001 typography seam and omit
the 30 FPS hold. Upstream visual computation is unchanged. No playback
speed change. Ordinary renders as well as accepted VisualScore renders
support the explicit profile; no KEEP gate for an ordinary render.
Existing implicit legacy/programmatic callers retain their historical
encoding defaults. The earlier HEVC 26 profile retains its ID and CRF.

All six tested codec choices are available at both film cadence and
standard 30 FPS in the desktop select. Master, Delivery, Efficient
HEVC 25 and Slow Burn HEVC 26 remain available. AV1 grain synthesis
explicitly changes grain and is experimental. Encoder failure is
visible; no silent substitution. H.264 28 is a compatibility alternative.
All use standard MP4; source audio is handled by each recorded profile.
On new direct renders the delivery AAC is encoded from song audio rather
than copied from a previously rendered MP4.

The actual native render may differ visually and in size from the
finished-file Rosemary conversion. It has not been measured on Rosemary
itself. No source media, accepted score, timeline, or creative operator
is altered by choosing a transport profile. Score/receipt provenance
remains exact. Receipts record requested transport, observed native
rate, video codec, and audio handling. Legacy explicit film runs
record their own temporal sampling without claiming an accepted score.

## Try without Actions
Download this branch's source ZIP (Code > Download ZIP), extract into a
new folder, and run the repository-root START_HAUNTED_TOASTER.bat.
Node.js 22+ is required; the existing launcher downloads Electron and
media-engine dependencies on first launch if necessary. For a local
Windows package after dependencies are installed, run npm run dist:win
from the repository root. These commands do not require GitHub Actions.
Keep the existing installed Toaster until the new source build is tested
on Windows. If the bundled FFmpeg lacks an encoder, an appropriate local
FFmpeg can be selected via FULL_MEASURE_FFMPEG; no automatic fallback.

## Verification
Local source from Slow Burn 001 commit 3b3d92ec16fad68f7eb491554968b52044e4971f.
Node 24.24 and system FFmpeg 7.1.6. Existing main unchanged.

- node --test tests/output-profiles.test.cjs tests/slow-burn.test.cjs
  tests/temporal-sampling.test.cjs tests/render.test.cjs — 21 passed.
  Production accepted-timeline and ordinary legacy paths encoded and
  decoded; exact film cadence, dimensions, codec, duration, and receipt
  assertions. A source-level test checks the default and all HTML
  option IDs against the registry. Implicit legacy behavior retained.
- node --check on changed render modules, renderer app, and focused
  tests — passed.
- node scripts/build-ui-witness.cjs — passed, selected option present.
- Chromium executable, JSDOM, Playwright and Electron are unavailable
  in the workspace. No full npm verify, browser screenshot comparison,
  packaged Windows proof, VLC or actual YouTube upload was run.
  The changed UI integration test is retained for a complete local run.
- UI impact: visual + behavioral
- browser witness: FAIL (generated HTML built; browser unavailable)
- visual delta: expected, not inspected
- packaged witness required: yes
- packaged witness: FAIL (not run; Electron dependencies unavailable)
- GitBook ontology changed: no

No main merge, tag, automatic release or workflow requested.
This is the requested desktop profile default, not a released binary.
