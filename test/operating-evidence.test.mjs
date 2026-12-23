import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkOperatingEvidence } from '../scripts/operating-evidence.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const budgetCeiling = JSON.parse(fs.readFileSync(path.join(root,'.engineering/pes-v2.json'), 'utf8')).budgets;
const baselineSha = 'a'.repeat(40);
const candidateSha = 'b'.repeat(40);
const fixturePath = 'test/fixtures/noorpath-package.mjs';
const fixtureSha256 = createHash('sha256').update(fs.readFileSync(path.join(root, fixturePath))).digest('hex');

// Synthetic records exercise the checker only. They are NOT actual product
// test logs, fresh proof, approval or a claimed takeover.
function packet() {
  const template = JSON.parse(fs.readFileSync(path.join(root,'delivery/templates/operating-evidence.json'), 'utf8'));
  return {
    ...template, id:'PACKET-TEST', runId:'RUN-TEST', artifactVersion:'1',
    objectiveId:'OBJ-TEST', sliceId:'VS-TEST', builderId:'builder-a',
    baselineSha, candidateSha, liveFailureIds:['DEFECT-TEST'],
    stopCondition:'Stop before a budget cap, missing approval or repeated failure without new evidence.',
    reusedEvidenceIds:['FIXTURE-TEST'],
    regressions:[{
      id:'DEFECT-TEST', sourceKind:'live', sourceSha:baselineSha, sourceEvidenceId:'SYNTHETIC-LIVE-TEST',
      observedFailure:'Synthetic example incorrect suggestion', expectedBehavior:'Synthetic example blocks suggestion',
      testPath:'test/operating-evidence.test.mjs', fixturePath, fixtureSha256, replayCommand:'npm test', rubricId:'RUBRIC-TEST',
      baseline:{commitSha:baselineSha,fixtureSha256,rubricId:'RUBRIC-TEST',status:'fail',evidenceId:'SYNTHETIC-BASELINE'},
      candidate:{commitSha:candidateSha,fixtureSha256,rubricId:'RUBRIC-TEST',status:'pass',evidenceId:'SYNTHETIC-CANDIDATE'}
    }],
    takeover:{
      ...template.takeover, workflow:'Regression evidence shadow rehearsal', outcome:'Reviewer has complete evidence',
      criteria:[{id:'CRIT-1',measure:'Covered observed failures',expected:'100% declared inventory',evidenceId:null}]
    }
  };
}
const evaluate = value => checkOperatingEvidence(value,{budgetCeiling,root});
const blocked = value => assert.equal(evaluate(value).structurallyComplete, false);
test('complete packet is review-ready but never proof or authority', () => {
  const r=evaluate(packet());
  assert.equal(r.structurallyComplete,true);
  assert.equal(r.recordedTakeoverVerdict,'pending');
  assert.equal(r.takeoverAuthorized,false);
  assert.equal(r.productionProofVerified,false);
  assert.equal(r.independentApprovalVerified,false);
  assert.deepEqual(r.evidenceFloor,{declared:1,distinctRegressionReferences:3,structurallySatisfied:true,independentEvidenceVerified:false});
});
test('inventory mismatch, duplicates and baseline/candidate mismatch block', () => {
  const a=packet(); a.liveFailureIds.push('MISSING'); blocked(a);
  const b=packet(); b.regressions.push(structuredClone(b.regressions[0])); blocked(b);
  const c=packet(); c.regressions[0].candidate.fixtureSha256='f'.repeat(64); blocked(c);
  const d=packet(); d.regressions[0].baseline.status='pass'; blocked(d);
  const e=packet(); e.regressions[0].candidate.commitSha=baselineSha; blocked(e);
  const f=packet(); f.regressions[0].candidate.evidenceId=f.regressions[0].baseline.evidenceId; blocked(f);
  const g=packet(); g.regressions[0].candidate.evidenceId=' SYNTHETIC-BASELINE '; blocked(g);
});
test('regression and both results require identical nonempty rubric IDs', () => {
  const a=packet(); delete a.regressions[0].rubricId; blocked(a);
  const b=packet(); delete b.regressions[0].baseline.rubricId; blocked(b);
  const c=packet(); c.regressions[0].candidate.rubricId='OTHER-RUBRIC'; blocked(c);
  const d=packet(); d.regressions[0].rubricId=' '; blocked(d);
  const e=packet(); delete e.regressions[0].candidate.rubricId; blocked(e);
});
test('structural evidence floor requires distinct relevant references, not claimed reuse or duplicate IDs', () => {
  const a=packet(); a.budget.minEvidenceItems=999; blocked(a);
  const b=packet(); b.budget.minEvidenceItems=3;
  b.regressions[0].sourceEvidenceId=' SYNTHETIC-BASELINE ';
  b.reusedEvidenceIds=['UNRELATED-1','UNRELATED-2','UNRELATED-3'];
  b.takeover.criteria[0].evidenceId='TAKEOVER-UNRELATED';
  const low=evaluate(b);
  assert.equal(low.structurallyComplete,false);
  assert.equal(low.readyForIndependentReview,false);
  assert.deepEqual(low.evidenceFloor,{declared:3,distinctRegressionReferences:2,structurallySatisfied:false,independentEvidenceVerified:false});
  const c=packet(); c.budget.minEvidenceItems=3;
  assert.equal(evaluate(c).evidenceFloor.structurallySatisfied,true);
  const d=packet(); d.budget.minEvidenceItems=1.5; blocked(d);
  const e=packet(); e.regressions[0].baseline.rubricId='OTHER';
  assert.equal(evaluate(e).evidenceFloor.distinctRegressionReferences,0);
});
test('fixture digest and repo-local path are required', () => {
  const a=packet(); a.regressions[0].fixtureSha256='f'.repeat(64); blocked(a);
  const b=packet(); b.regressions[0].testPath='../outside-test.mjs'; blocked(b);
  const c=packet(); c.regressions[0].fixturePath='/etc/passwd'; blocked(c);
});
test('budget checker fails closed on omissions, nonnumeric/negative usage, overrun and spend', () => {
  const a=packet(); delete a.usage.tokens; blocked(a);
  const b=packet(); b.usage.tokens='0'; blocked(b);
  const c=packet(); c.usage.modelCalls=-1; blocked(c);
  const d=packet(); d.usage.toolCalls=11; blocked(d);
  const e=packet(); e.budget.maxSubAgents=1; blocked(e);
  const f=packet(); f.budget.maxFinancialCost=1; blocked(f);
  const g=packet(); g.budget.minEvidenceItems=0; blocked(g);
});
test('self-review, stale review and unsupported PASS cannot certify takeover', () => {
  const a=packet(); a.takeover.criteria[0].evidenceId='CRITERION-LOG';
  a.takeover.review={verdict:'pass',reviewerId:'builder-a',candidateSha,evidenceId:'QA-TEST'};
  blocked(a);
  const b=structuredClone(a); b.takeover.review.reviewerId='reviewer-b'; b.takeover.review.candidateSha=baselineSha; blocked(b);
  const c=structuredClone(a); c.takeover.review.reviewerId='reviewer-b'; c.takeover.criteria[0].evidenceId=null; blocked(c);
  const d=structuredClone(a); d.takeover.review.reviewerId='reviewer-b';
  const result=evaluate(d);
  assert.equal(result.structurallyComplete,true);
  assert.equal(result.recordedTakeoverVerdict,'pass');
  assert.equal(result.takeoverAuthorized,false);
  assert.equal(result.independentApprovalVerified,false);
});
test('malformed records and empty inventory without regression evidence hold review', () => {
  blocked(null);
  const a=packet(); a.regressions=[null]; blocked(a);
  const b=packet(); b.liveFailureIds=[]; b.regressions=[]; const result=evaluate(b); assert.equal(result.structurallyComplete,false); assert.equal(result.evidenceFloor.distinctRegressionReferences,0);
});
test('actual npm entry point reports complete pending-review packet and rejects template', t => {
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pes-operating-test-'));
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  const file=path.join(tmp,'packet.json');
  fs.writeFileSync(file, JSON.stringify(packet()));
  const invoke = file => spawnSync('npm',['run','--silent','operating-evidence:check','--',file],{cwd:root,encoding:'utf8'});
  const valid=invoke(file);
  assert.equal(valid.status,0,valid.stderr);
  assert.equal(JSON.parse(valid.stdout).takeoverAuthorized,false);
  fs.writeFileSync(file,JSON.stringify({...packet(), liveFailureIds:['UNRECORDED']}));
  const invalid=invoke(file);
  assert.equal(invalid.status,1);
  assert.equal(JSON.parse(invalid.stdout).structurallyComplete,false);
  const missing=invoke(path.join(tmp,'missing.json'));
  assert.equal(missing.status,2);
});
