// Reproducible, offline comparison of a single deterministic check, not an
// AI-agent outcome or production-system benchmark.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
const [v1Root,fixturePath='benchmarks/kairo-security-paths.json']=process.argv.slice(2);
try{
  if(!v1Root)throw new Error('Usage: npm run benchmark:parity -- <PES1 checkout> [fixture]');
  const fixture=JSON.parse(fs.readFileSync(fixturePath,'utf8'));
  const expected=new Set(fixture.targeted),files=[...fixture.targeted,...fixture.baseline];
  const median=values=>{const ordered=[...values].sort((a,b)=>a-b);return (ordered[4]+ordered[5])/2;};
  const run=(script,args,cwd)=>{
    const timings=[];let detected=null;
    for(let i=0;i<10;i++){
      const before=performance.now(),r=spawnSync(process.execPath,[script,...args,...files],{cwd,encoding:'utf8'});
      timings.push(performance.now()-before);
      if(r.status!==0)throw new Error(r.stderr||'Benchmark failed');
      const current=JSON.parse(r.stdout).sensitivePaths;
      if(detected&&JSON.stringify(current)!==JSON.stringify(detected))throw new Error('Non-deterministic classification');
      detected=current;
    }
    const hits=new Set(detected),tp=files.filter(p=>expected.has(p)&&hits.has(p)).length,fp=files.filter(p=>!expected.has(p)&&hits.has(p)).length;
    return {runs:10,correct:tp+fixture.baseline.length-fp,total:files.length,targetedDetected:tp,targetedExpected:expected.size,falsePositives:fp,medianMs:Number(median(timings).toFixed(2)),missed:fixture.targeted.filter(p=>!hits.has(p))};
  };
  console.log(JSON.stringify({product:fixture.product,sourceCommit:fixture.commit,rubric:fixture.rubric,scope:'path-only deterministic classification',v1:run(path.resolve(v1Root,'scripts/security-classify.mjs'),[],v1Root),
    v2:run(path.resolve('scripts/security-review.mjs'),['classify'],process.cwd()),modelCalls:0,externalProductChanges:false,realAgentOutcomeProven:false},null,2));
}catch(error){console.error(error.message);process.exitCode=1;}
