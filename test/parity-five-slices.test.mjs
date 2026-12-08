import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { adviseDeployment,validateDeploymentProfile } from '../src/deployment-advisor.mjs';
import { validateReleaseContract,validateRollbackContract } from '../src/release-controls.mjs';
import { normalizeChangedPath,classifyChangedPaths,scanText,scanFiles } from '../src/security-review.mjs';
import { inspectStarterPlan,generateStarter,STARTER_FILES } from '../src/starter-scaffold.mjs';
import { buildKnowledgeManifest,exportKnowledge,KNOWLEDGE_SOURCES } from '../src/knowledge-export.mjs';

const profile=()=>({
  stage:'pilot',deploymentMode:'advisor-recommended',approvedSelection:false,
  frontend:'nextjs',backend:'aspnet-container',database:'postgresql',
  monthlyBudgetUsd:0,previewDeploymentsRequired:true,backgroundJobsRequired:true,
  databaseRequirements:{connectionPooling:true},
  releasePolicy:{sameCertifiedSha:true,apiFirst:true,requireApiHealthCheck:true,
    requireEndToEndSmokeTest:true,requireRollbackPlan:true}
});
test('VS-08 deployment advisor deterministic, conservative and never provisions',()=>{
  const first=adviseDeployment(profile());
  assert.deepEqual(first,adviseDeployment(profile()));
  assert.equal(first.ok,true);assert.equal(first.nonProvisioning,true);
  assert.equal(first.selectionRecorded,false);assert.equal(first.recommendations.length,2);
  assert.ok(first.applications.some(x=>x.provider==='render'&&x.score>0));
  assert.match(first.warning,/not live price quotes/);
});
test('VS-08 rejects invalid or incompletely approved profiles',()=>{
  assert.ok(validateDeploymentProfile({...profile(),monthlyBudgetUsd:-20}).some(x=>x.includes('non-negative')));
  const p={...profile(),approvedSelection:true,deploymentMode:'single-provider'};
  assert.equal(adviseDeployment(p).ok,false);
  p.singleProvider='render';p.releasePolicy.requireRollbackPlan=false;
  assert.equal(adviseDeployment(p).ok,false);
});
const emptyCerts={schemaVersion:1,records:[]};
test('VS-09 release refuses missing certificate, SHA proof and human approvals',()=>{
  const contract={id:'REL-1',sliceId:'VS-1',commitSha:'a'.repeat(40),
    certificationBundleId:'CERT-1',steps:[],components:{},migrations:[],
    approvals:[{type:'release',status:'approved',actorType:'agent'}]};
  const result=validateReleaseContract({contract,certifications:emptyCerts});
  assert.equal(result.ok,false);assert.equal(result.authorized,false);
  assert.ok(result.errors.some(x=>x.includes('No stored certificate')));
  assert.ok(result.errors.some(x=>x.includes('human release approval')));
  assert.ok(result.errors.some(x=>x.includes('human production-enable approval')));
});
test('VS-09 fabricated certificate hash cannot authorize release',()=>{
  const contract={id:'REL-1',sliceId:'VS-1',commitSha:'a'.repeat(40),
    certificationBundleId:'C-1',steps:[],components:{},migrations:[],approvals:[]};
  const fake={bundleId:'C-1',sliceId:'VS-1',commitSha:'a'.repeat(40),status:'certified',certifiedHash:'0'.repeat(64)};
  const result=validateReleaseContract({contract,certifications:{records:[fake]}});
  assert.equal(result.ok,false);
  assert.ok(result.errors.some(x=>x.includes('certificate content hash mismatch')));
});
test('VS-09 malformed approval collections fail closed',()=>{
  const result=validateReleaseContract({contract:{
    id:'REL-1',sliceId:'VS-1',commitSha:'a'.repeat(40),
    certificationBundleId:'C-1',steps:[],components:{},migrations:[],approvals:{}},certifications:emptyCerts});
  assert.equal(result.ok,false);
});
test('VS-09 rollback requires recorded release and human recovery evidence',()=>{
  const rollback={id:'RB-1',releaseId:'REL-1',commitSha:'a'.repeat(40),
    actorType:'agent',initiatedBy:'automaton',reason:'failed checks',
    components:{},smokeTest:{passed:false}};
  const no=validateRollbackContract({rollback,releases:{records:[]}});
  assert.equal(no.ok,false);
  assert.ok(no.errors.some(x=>x.includes('existing recorded released contract')));
  assert.ok(no.errors.some(x=>x.includes('Human rollback initiator')));
});
test('VS-09 complete rollback evidence contract validates without deploying',()=>{
  const rollback={id:'RB-1',releaseId:'REL-1',commitSha:'a'.repeat(40),
    actorType:'human',initiatedBy:'operator',reason:'health regression',
    components:Object.fromEntries(['database','api','frontend'].map(x=>[x,{status:'restored',evidenceId:'EV-'+x}])),
    smokeTest:{passed:true,evidenceId:'EV-SMOKE'}};
  const result=validateRollbackContract({rollback,releases:{records:[{id:'REL-1',status:'released',commitSha:'a'.repeat(40)}]}});
  assert.equal(result.ok,true);assert.equal(result.authorized,false);assert.equal(result.requiresIndependentHumanVerification,true);assert.match(result.message,/no deployment performed/);
});
test('VS-10 flags sensitive paths without external security scanners',()=>{
  const result=classifyChangedPaths(['src/auth/login.cs','migrations/001.sql','docs/changelog.md','src/auth/login.cs']);
  assert.equal(result.reviewRequired,true);assert.equal(result.externalScannerInvoked,false);
  assert.equal(result.approvalGranted,false);
  assert.deepEqual(result.sensitivePaths,['migrations/001.sql','src/auth/login.cs']);
  assert.equal(classifyChangedPaths(['docs/changelog.md']).level,'baseline');
});
test('VS-10 secret patterns never expose raw credential values',()=>{
  const secret='verylongexamplepassword1029384756';
  const findings=scanText('password = "'+secret+'"');
  assert.ok(findings.some(x=>x.id==='credential-assignment'));
  assert.ok(!JSON.stringify(findings).includes(secret));
  assert.ok(scanText('-----BEGIN PRIVATE KEY-----').some(x=>x.id==='private-key'));
});
test('VS-10 scan denies traversal and external symlinks',t=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pes-sec-'));
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  fs.writeFileSync(path.join(tmp,'public.txt'),'No embedded secrets');
  assert.equal(scanFiles(['public.txt'],tmp).ok,true);
  assert.throws(()=>normalizeChangedPath('../private.txt'),/traversal/);
  const external=fs.mkdtempSync(path.join(os.tmpdir(),'pes-external-'));
  t.after(()=>fs.rmSync(external,{recursive:true,force:true}));
  fs.writeFileSync(path.join(external,'secret.txt'),'password = "examplepasswordexample"');
  fs.symlinkSync(path.join(external,'secret.txt'),path.join(tmp,'linked.txt'));
  assert.throws(()=>scanFiles(['linked.txt'],tmp),/outside repository/);
});
test('VS-11 starter emits web, API and Compose examples without prefilled secrets',t=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pes-starter-'));
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  assert.equal(inspectStarterPlan(tmp,'demo').approvalGranted,false);
  const result=generateStarter(tmp,'demo');
  assert.equal(result.productionReady,false);assert.equal(result.generated,true);
  assert.ok(fs.existsSync(path.join(tmp,'demo/apps/web/app/page.tsx')));
  assert.ok(fs.existsSync(path.join(tmp,'demo/apps/api/Api.csproj')));
  assert.ok(fs.readFileSync(path.join(tmp,'demo/compose.yaml'),'utf8').includes('POSTGRES_PASSWORD: ' + '$' + '{POSTGRES_PASSWORD'));
  assert.throws(()=>generateStarter(tmp,'demo'),/overwrite/);
});
test('VS-11 starter denies traversal and protected directory targets',t=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pes-starter-'));
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  assert.throws(()=>inspectStarterPlan(tmp,'../escape'),/inside working repository/);
  assert.throws(()=>inspectStarterPlan(tmp,'.git/hidden'),/protected/);
  assert.ok(Object.keys(STARTER_FILES).length>=8);
});
test('VS-12 knowledge export is allowlisted, integrity-hashed and never uploaded',t=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pes-knowledge-'));
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  fs.writeFileSync(path.join(tmp,'README.md'),'Public README content\n');
  fs.writeFileSync(path.join(tmp,'sensitive.txt'),'DO NOT EXPORT');
  const manifest=buildKnowledgeManifest(tmp,{generatedAt:'2026-12-08T00:00:00Z'});
  assert.equal(manifest.authoritative,false);
  assert.deepEqual(manifest.sources.map(x=>x.path),['README.md']);
  assert.match(manifest.sources[0].sha256,/^[a-f0-9]{64}$/);
  const result=exportKnowledge(tmp);
  assert.equal(result.uploaded,false);
  assert.ok(fs.existsSync(path.join(tmp,'dist/knowledge/SOURCE-MANIFEST.json')));
  assert.equal(fs.existsSync(path.join(tmp,'dist/knowledge/sensitive.txt')),false);
  assert.throws(()=>exportKnowledge(tmp),/already exists/);
  assert.ok(KNOWLEDGE_SOURCES.length>4);
});
