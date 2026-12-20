// Cadence is transport sampling; accepted score and timeline remain untouched.
function resolveOutputCadence(value = 30) {
  if (value === "24000/1001") return { fps: 24000 / 1001, ratio: "24000/1001" };
  const fps = Number(value || 30);
  if (!Number.isSafeInteger(fps) || fps < 1 || fps > 120) {
    throw new TypeError("Output cadence must be an integer 1–120 or 24000/1001.");
  }
  return { fps, ratio: `${fps}/1` };
}
module.exports = { resolveOutputCadence };
