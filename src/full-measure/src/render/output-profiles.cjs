const { INNER_CADENCE_23976, rational } = require("./temporal-sampling.cjs");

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
  const profile = OUTPUT_PROFILES[normalized];
  if (!profile) throw new Error(`Unknown output profile: ${profileId}. Expected master, delivery, or efficient, slow-burn, or slow-burn-av1.`);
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
    },
    audio: {
      mode: audioPlan.mode,
      codec: audioPlan.codec,
      bitrate: profile.audio.mode === "aac-encode" ? profile.audio.bitrate : null,
    },
    movflags: profile.movflags,
  };
}

module.exports = { OUTPUT_PROFILES, getOutputProfile, outputCadence, videoEncodingArgs, resolveProfileAudioPlan, transportReceipt };
