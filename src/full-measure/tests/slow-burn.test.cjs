const test = require("node:test");
const assert = require("node:assert/strict");
const { getOutputProfile } = require("../src/render/output-profiles.cjs");
const { resolveOutputCadence } = require("../src/render/output-cadence.cjs");
const { renderVideo } = require("../src/render/render.cjs");
test("daily and slow profiles retain delivery audio and differ only in encoder effort", () => {
  const daily = getOutputProfile("daily-toast"), slow = getOutputProfile("slow-burn");
  assert.equal(daily.video.crf, 28); assert.equal(daily.video.encoder, "libx264");
  assert.equal(daily.video.preset, "fast"); assert.equal(slow.video.preset, "medium");
  assert.deepEqual(daily.audio, getOutputProfile("delivery").audio);
  assert.deepEqual({...daily.video, preset: "medium"}, slow.video);
  assert.equal(getOutputProfile("delivery").video.crf, 23);
});
test("native film cadence retains exact rational and rejects decimal approximations", () => {
  assert.deepEqual(resolveOutputCadence("24000/1001"), { fps: 24000/1001, ratio: "24000/1001" });
  assert.deepEqual(resolveOutputCadence("30"), { fps: 30, ratio: "30/1" });
  for (const fps of ["23.976", -1, Infinity, "bogus"]) assert.throws(() => resolveOutputCadence(fps));
});
test("legacy calls cannot silently discard a requested profile", async () => {
  await assert.rejects(renderVideo({outputProfileId: "daily-toast"}), /KEEP a candidate/);
});
