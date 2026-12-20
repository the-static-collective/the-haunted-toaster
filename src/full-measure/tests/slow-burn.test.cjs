const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { DEFAULT_DESKTOP_OUTPUT_PROFILE_ID, OUTPUT_PROFILES, getOutputProfile, outputCadence, videoEncodingArgs, transportReceipt, resolveProfileAudioPlan } = require("../src/render/output-profiles.cjs");
const { applyTemporalSamplingToGraph, INNER_CADENCE_23976 } = require("../src/render/temporal-sampling.cjs");
const { renderVideo } = require("../src/render/render.cjs");
const { inspectAudio } = require("../src/render/analyze.cjs");
const generation = require("../src/generation/index.cjs");
const { resolveFfmpeg, runProcess } = require("../src/render/tooling.cjs");
const constraints = require("../constraints/open-field.v3.json");
const rendererProfile = require("../profiles/toaster-raster-4.json");

test("Slow Burn is opt-in and removes only the outer cadence conversion", () => {
  for (const id of ["slow-burn", "slow-burn-av1", DEFAULT_DESKTOP_OUTPUT_PROFILE_ID, "slow-burn-h26428", "slow-burn-hevc23", "slow-burn-av1-28", "slow-burn-av1-grain"]) {
    const profile = getOutputProfile(id);
    assert.deepEqual(outputCadence(profile, 30), {cadence:"24000/1001", fps:24000/1001});
    const result = applyTemporalSamplingToGraph("[stage]ass=lyrics.ass[vout]", INNER_CADENCE_23976, outputCadence(profile, 30).cadence);
    assert.equal(result.policy.ffmpegOuterFilter, null);
    assert.match(result.graph, /fps=fps=24000\/1001:round=down\[cadencedField\]/);
    assert.doesNotMatch(result.graph, /fps=30\/1/);
    assert.equal(transportReceipt(profile, resolveProfileAudioPlan(profile, {})).nativeCadence, INNER_CADENCE_23976);
  }
  assert.equal(outputCadence(getOutputProfile(), 30).cadence, "30/1");
  assert.ok(videoEncodingArgs(getOutputProfile("slow-burn")).includes("hvc1"));
  assert.ok(!videoEncodingArgs(getOutputProfile("slow-burn-av1")).includes(undefined));
  assert.deepEqual(videoEncodingArgs(getOutputProfile()), ["-c:v","libx264","-preset","medium","-crf","23","-profile:v","high","-level","4.2","-pix_fmt","yuv420p"]);
});

test("the desktop default and all selectable profiles match the actual registry", async () => {
  const html = await fs.readFile(path.join(__dirname, "../src/renderer/index.html"), "utf8");
  const select = html.match(/<select id="outputProfile"[^>]*>([\s\S]*?)<\/select>/)[1];
  const options = [...select.matchAll(/<option value="([^"]+)"([^>]*)>/g)];
  assert.deepEqual(options.map(m=>m[1]).sort(), Object.keys(OUTPUT_PROFILES).sort());
  assert.deepEqual(options.filter(m=>/\bselected\b/.test(m[2])).map(m=>m[1]), [DEFAULT_DESKTOP_OUTPUT_PROFILE_ID]);
  const profile = getOutputProfile(DEFAULT_DESKTOP_OUTPUT_PROFILE_ID);
  assert.equal(profile.video.crf,28);
  assert.equal(profile.video.codec,"hevc");
  assert.deepEqual(videoEncodingArgs(profile), [
    "-c:v","libx265","-preset","medium","-crf","28","-pix_fmt","yuv420p","-tag:v","hvc1","-threads","4",
    "-x265-params","pools=4:frame-threads=1:log-level=error",
  ]);
  assert.equal(getOutputProfile().id,"delivery");
  assert.equal(getOutputProfile("slow-burn").video.crf,26);
  assert.throws(()=>getOutputProfile("__proto__"), /Unknown output profile/);
  assert.equal(getOutputProfile("av1-grain").video.svtAv1Params,"film-grain=8:film-grain-denoise=1");
});

test("accepted timeline renders directly to standard HEVC and AV1 MP4 at native cadence", async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), "haunted-slow-burn-"));
  try {
    const audioPath = path.join(temp,"song.wav");
    await runProcess(resolveFfmpeg(), ["-y","-hide_banner","-loglevel","error","-f","lavfi","-i","sine=frequency=220:duration=3:sample_rate=48000","-c:a","pcm_s16le",audioPath]);
    const analysis = await inspectAudio(audioPath);
    const musical = {
      schema:generation.ANALYSIS_SCHEMA,
      durationSeconds:analysis.duration,
      sections:analysis.sections.map(s=>({startSeconds:s.start,endSeconds:s.end,energy:s.energy,label:s.label})),
      phrases:[],transients:[],
    };
    const {score} = generation.createVisualScore({seed:"slow-burn-proof", constraints, overrides:{topology:"quad-mirror",temporalDensity:"frozen"}});
    const timeline = generation.resolve(musical, score, constraints, rendererProfile);
    for (const id of ["delivery", DEFAULT_DESKTOP_OUTPUT_PROFILE_ID, "slow-burn-h26428", "slow-burn-av1"]) {
      const outputPath = path.join(temp,id+".mp4");
      const result = await renderVideo({audioPath,outputPath,analysis,presetId:"openField",width:640,height:360,fps:30,visualScore:score,resolvedTimeline:timeline,lyrics:"[00:00.250]Slow burn",outputProfileId:id});
      assert.equal(result.receipt.validation.accepted,true);
      assert.equal(result.receipt.canonicalExecution.timelineHash,timeline.timelineHash);
      assert.equal(result.receipt.render.videoCodec,getOutputProfile(id).video.codec);
      assert.equal(result.receipt.render.sourceAudioHandling.codec,"aac");
      if(id!=="delivery") {
        assert.equal(result.receipt.output.video.frameRate,"24000/1001");
        assert.equal(result.receipt.render.framesPerSecond,24000/1001);
      }
      assert.equal(result.receipt.render.transportEncoding.profileId,id);
      await runProcess(resolveFfmpeg(), ["-v","error","-xerror","-i",outputPath,"-f","null","-"]);
      console.log(id, result.receipt.output.sizeBytes, "bytes", result.receipt.render.framesPerSecond, "fps", result.receipt.validation.durationDeltaMilliseconds, "ms");
    }
    // The default must work for the ordinary one-click path too; no KEEP
    // requirement from the optional score-driven pipeline.
    for (const id of [null, DEFAULT_DESKTOP_OUTPUT_PROFILE_ID]) {
      const outputPath = path.join(temp, id ? "ordinary-film.mp4" : "ordinary-original.mp4");
      const result = await renderVideo({audioPath,outputPath,analysis,presetId:"openField",width:640,height:360,fps:30,lyrics:"[00:00.250]Slow burn", ...(id ? { outputProfileId:id } : { encoderPreset:"ultrafast", crf:28 })});
      assert.equal(result.receipt.validation.accepted,true);
      assert.equal(result.receipt.canonicalExecution,undefined);
      if (id) {
        assert.equal(result.receipt.render.transportEncoding.profileId,id);
        assert.equal(result.receipt.output.video.frameRate,"24000/1001");
        assert.equal(result.receipt.render.videoCodec,"hevc");
        assert.equal(result.receipt.render.temporalSampling.outerCadence,"24000/1001");
      } else {
        assert.equal(result.receipt.render.transportEncoding,undefined);
        assert.equal(result.receipt.render.framesPerSecond,30);
        assert.equal(result.receipt.render.videoCodec,"h264");
      }
      await runProcess(resolveFfmpeg(), ["-v","error","-xerror","-i",outputPath,"-f","null","-"]);
      console.log(id || "implicit legacy",result.receipt.output.sizeBytes,"bytes",result.receipt.render.framesPerSecond,"fps",result.receipt.validation.durationDeltaMilliseconds,"ms");
    }
    // The desktop's actual 1080p default, with no resolved score supplied.
    const hdPath = path.join(temp,"slow-burn-1080p.mp4");
    const hd = await renderVideo({audioPath,outputPath:hdPath,analysis,presetId:"openField",fps:30,outputProfileId:DEFAULT_DESKTOP_OUTPUT_PROFILE_ID});
    assert.equal(hd.receipt.validation.accepted,true);
    assert.equal(hd.receipt.output.video.width,1920);
    assert.equal(hd.receipt.output.video.height,1080);
    assert.equal(hd.receipt.output.video.frameRate,"24000/1001");
    assert.equal(hd.receipt.render.videoCodec,"hevc");
    await runProcess(resolveFfmpeg(), ["-v","error","-xerror","-i",hdPath,"-f","null","-"]);
    console.log("1080p desktop default", hd.receipt.output.sizeBytes, "bytes", hd.receipt.validation.durationDeltaMilliseconds,"ms");
  } finally { await fs.rm(temp,{recursive:true,force:true}); }
});
