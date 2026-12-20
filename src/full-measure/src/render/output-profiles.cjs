const { INNER_CADENCE_23976, rational } = require("./temporal-sampling.cjs");

// The user-approved desktop default is explicit, not a reinterpretation of
// API calls or receipts which historically omitted an output profile.
const DEFAULT_DESKTOP_OUTPUT_PROFILE_ID = "slow-burn-hevc28";
const AAC_DELIVERY = Object.freeze({ mode: "aac-encode", codec: "aac", bitrate: "320k" });

function deliveryVariant(id, label, video, native = false) {
  return Object.freeze({
    id, label, container: "mp4",
    ...(native ? { nativeCadence: INNER_CADENCE_23976 } : {}),
    video: Object.freeze({ ...video }), audio: AAC_DELIVERY, movflags: "+faststart",
  });
}

const H264_28 = {
  encoder: "libx264", codec: "h264", preset: "medium", crf: 28,
  profile: "high", pixelFormat: "yuv420p", threads: 4,
};
const HEVC_28 = {
  encoder: "libx265", codec: "hevc", preset: "medium", crf: 28,
  pixelFormat: "yuv420p", tag: "hvc1", threads: 4,
  x265Params: "pools=4:frame-threads=1:log-level=error",
};
const HEVC_23 = { ...HEVC_28, crf: 23 };
const AV1_34 = { encoder: "libsvtav1", codec: "av1", preset: "8", crf: 34, pixelFormat: "yuv420p", threads: 4 };
const AV1_28 = { ...AV1_34, crf: 28 };
const AV1_GRAIN = { ...AV1_34, preset: "6", crf: 30, svtAv1Params: "film-grain=8:film-grain-denoise=1" };

const OUTPUT_PROFILES = Object.freeze({
  master: Object.freeze({
    id: "master",
    label: "Master",
    container: "mp4",
    video: Object.freeze({ encoder: "libx264", codec: "h264", preset: "medium", crf: 19, profile: "high", level: "4.2", pixelFormat: "yuv420p" }),
    audio: Object.freeze({ mode: "preserve-portable-source", codec: "source-or-aac", bitrate: "320k" }),
    movflags: "+faststart",
  }),
  delivery: Object.freeze({
    id: "delivery",
    label: "Delivery 1080p30",
    container: "mp4",
    video: Object.freeze({ encoder: "libx264", codec: "h264", preset: "medium", crf: 23, profile: "high", level: "4.2", pixelFormat: "yuv420p" }),
    audio: Object.freeze({ mode: "aac-encode", codec: "aac", bitrate: "320k" }),
    movflags: "+faststart",
  }),
  efficient: Object.freeze({
    id: "efficient",
    label: "Efficient HEVC 1080p30 (experimental)",
    container: "mp4",
    // Initial empirical HEVC transport point. This is downstream transport evidence,
    // not creative authority and not a permanent compatibility claim.
    video: Object.freeze({ encoder: "libx265", codec: "hevc", preset: "medium", crf: 25, profile: "main", level: "4.1", pixelFormat: "yuv420p" }),
    audio: Object.freeze({ mode: "aac-encode", codec: "aac", bitrate: "320k" }),
    movflags: "+faststart",
  }),
  "slow-burn": Object.freeze({
    id: "slow-burn",
    label: "Slow Burn · HEVC 23.976 (experimental)",
    container: "mp4",
    nativeCadence: INNER_CADENCE_23976,
    video: Object.freeze({ encoder: "libx265", codec: "hevc", preset: "medium", crf: 26, profile: "main", level: "4.1", pixelFormat: "yuv420p", tag: "hvc1" }),
    audio: Object.freeze({ mode: "aac-encode", codec: "aac", bitrate: "320k" }),
    movflags: "+faststart",
  }),
  "slow-burn-hevc28": deliveryVariant("slow-burn-hevc28", "Slow Burn · HEVC 28 · 23.976", HEVC_28, true),
  "slow-burn-h26428": deliveryVariant("slow-burn-h26428", "Slow Burn · H.264 28 · 23.976", H264_28, true),
  "slow-burn-hevc23": deliveryVariant("slow-burn-hevc23", "Slow Burn · HEVC 23 · 23.976", HEVC_23, true),
  "slow-burn-av1-28": deliveryVariant("slow-burn-av1-28", "Slow Burn · AV1 28 · 23.976 (experimental)", AV1_28, true),
  "slow-burn-av1-grain": deliveryVariant("slow-burn-av1-grain", "Slow Burn · AV1 grain · 23.976 (changes grain)", AV1_GRAIN, true),
  "h26428": deliveryVariant("h26428", "H.264 28 · 30", H264_28),
  "hevc28": deliveryVariant("hevc28", "HEVC 28 · 30", HEVC_28),
  "hevc23": deliveryVariant("hevc23", "HEVC 23 · 30", HEVC_23),
  "av1-34": deliveryVariant("av1-34", "AV1 34 · 30 (experimental)", AV1_34),
  "av1-28": deliveryVariant("av1-28", "AV1 28 · 30 (experimental)", AV1_28),
  "av1-grain": deliveryVariant("av1-grain", "AV1 grain · 30 (changes grain)", AV1_GRAIN),
  "slow-burn-av1": Object.freeze({
    id: "slow-burn-av1",
    label: "Slow Burn · AV1 23.976 (experimental)",
    container: "mp4",
    nativeCadence: INNER_CADENCE_23976,
    video: Object.freeze({ encoder: "libsvtav1", codec: "av1", preset: "8", crf: 34, pixelFormat: "yuv420p", threads: 4 }),
    audio: Object.freeze({ mode: "aac-encode", codec: "aac", bitrate: "320k" }),
    movflags: "+faststart",
  }),
});

function getOutputProfile(profileId = "delivery") {
  const normalized = String(profileId || "delivery").trim().toLowerCase();
  const profile = Object.hasOwn(OUTPUT_PROFILES, normalized) ? OUTPUT_PROFILES[normalized] : null;
  if (!profile) throw new Error(`Unknown output profile: ${profileId}. Expected master, delivery, or efficient, or another registered export profile: ${Object.keys(OUTPUT_PROFILES).join(", ")}.`);
  return profile;
}

function outputCadence(profile, renderFps) {
  const cadence = profile.nativeCadence || `${renderFps}/1`;
  const { numerator, denominator } = rational(cadence);
  return Object.freeze({ cadence, fps: numerator / denominator });
}

function videoEncodingArgs(profile) {
  const video = profile.video;
  const args = ["-c:v", video.encoder, "-preset", video.preset, "-crf", String(video.crf)];
  if (video.profile) args.push("-profile:v", video.profile);
  if (video.level) args.push("-level", video.level);
  args.push("-pix_fmt", video.pixelFormat);
  if (video.tag) args.push("-tag:v", video.tag);
  if (video.threads) args.push("-threads", String(video.threads));
  if (video.x265Params) args.push("-x265-params", video.x265Params);
  if (video.svtAv1Params) args.push("-svtav1-params", video.svtAv1Params);
  return args;
}

function resolveProfileAudioPlan(profile, sourceAudioPlan) {
  if (profile.audio.mode === "aac-encode") {
    return {
      mode: "delivery-aac-encode",
      codec: "aac",
      statement: `Encoded to AAC ${profile.audio.bitrate} for portable delivery.`,
      ffmpegArgs: ["-c:a", "aac", "-b:a", profile.audio.bitrate],
    };
  }
  return sourceAudioPlan;
}

function transportReceipt(profile, audioPlan) {
  return {
    profileId: profile.id,
    container: profile.container,
    ...(profile.nativeCadence ? { nativeCadence: profile.nativeCadence } : {}),
    video: {
      codec: profile.video.codec,
      encoder: profile.video.encoder,
      preset: profile.video.preset,
      crf: profile.video.crf,
      ...(profile.video.profile ? { profile: profile.video.profile } : {}),
      ...(profile.video.level ? { level: profile.video.level } : {}),
      pixelFormat: profile.video.pixelFormat,
      ...(profile.video.tag ? { tag: profile.video.tag } : {}),
      ...(profile.video.threads ? { threads: profile.video.threads } : {}),
      ...(profile.video.x265Params ? { x265Params: profile.video.x265Params } : {}),
      ...(profile.video.svtAv1Params ? { svtAv1Params: profile.video.svtAv1Params } : {}),
    },
    audio: {
      mode: audioPlan.mode,
      codec: audioPlan.codec,
      bitrate: profile.audio.mode === "aac-encode" ? profile.audio.bitrate : null,
    },
    movflags: profile.movflags,
  };
}

module.exports = { DEFAULT_DESKTOP_OUTPUT_PROFILE_ID, OUTPUT_PROFILES, getOutputProfile, outputCadence, videoEncodingArgs, resolveProfileAudioPlan, transportReceipt };
