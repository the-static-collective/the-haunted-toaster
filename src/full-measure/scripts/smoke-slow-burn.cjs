const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const generation = require('../src/generation/index.cjs');
const { inspectAudio } = require('../src/render/analyze.cjs');
const { renderVideo } = require('../src/render/render.cjs');
const { runProcess, resolveFfmpeg, resolveFfprobe } = require('../src/render/tooling.cjs');
async function main() {
  const dir=path.resolve(__dirname,'../test-artifacts/slow-burn'); await fs.mkdir(dir,{recursive:true});
  const audioPath=path.join(dir,'source.wav');
  await runProcess(resolveFfmpeg(),['-y','-v','error','-f','lavfi','-i','sine=frequency=220:duration=3:sample_rate=48000',audioPath]);
  const analysis=await inspectAudio(audioPath);
  const constraints=require('../constraints/wire-orchard.v3.json');
  const profile=require('../profiles/toaster-raster-4.json');
  const fixture={schema:'haunted-toaster/audio-analysis-fixture/v1',durationSeconds:3,sections:[{startSeconds:0,endSeconds:3,energy:0.5,label:'Proof'}],phrases:[],transients:[]};
  const {score}=generation.createVisualScore({seed:'slow-burn-027-proof',constraints,overrides:{topology:'circle',temporalDensity:'section'}});
  const timeline=generation.resolve(fixture,score,constraints,profile);
  const before=JSON.stringify({score,timeline}); const results=[];
  for(const [outputProfileId,fps] of [['daily-toast',30],['slow-burn',30],['delivery',30],['daily-toast','24000/1001']]) {
    const outputPath=path.join(dir,`${outputProfileId}-${String(fps).replace('/','-')}.mp4`);
    const result=await renderVideo({audioPath,outputPath,presetId:'wireOrchard',title:'SLOW BURN',artist:'The Static Collective',lyrics:'[00:00.200]Let it find us',width:640,height:360,fps,outputProfileId,analysis,visualScore:score,resolvedTimeline:timeline});
    assert.equal(result.receipt.validation.accepted,true);
    assert.equal(result.receipt.canonicalExecution.timelineHash,timeline.timelineHash);
    assert.equal(JSON.stringify({score,timeline}),before);
    assert.equal(result.receipt.render.transportEncoding.profileId,outputProfileId);
    assert.ok(result.receipt.render.performance.pipelineSeconds>0);
    const {stdout}=await runProcess(resolveFfprobe(),['-v','error','-select_streams','v:0','-show_entries','stream=avg_frame_rate','-of','json',outputPath]);
    const observed=JSON.parse(stdout).streams[0].avg_frame_rate;
    assert.equal(observed,fps==='24000/1001'?fps:'30/1');
    await runProcess(resolveFfmpeg(),['-v','error','-i',outputPath,'-f','null','-']);
    results.push({outputProfileId,observed,bytes:result.receipt.output.sizeBytes,timelineHash:timeline.timelineHash,performance:result.receipt.render.performance});
  }
  await fs.writeFile(path.join(dir,'proof.json'),JSON.stringify(results,null,2)); console.log(JSON.stringify(results,null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1});
