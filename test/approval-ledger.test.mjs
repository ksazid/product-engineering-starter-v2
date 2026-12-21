import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {approvalHash,canonicalJson,releasePlanHash,transitionApprovalSubject,verifyApprovalLedger,verifyCertificationApproval,loadApprovalVerifier} from '../src/approval-ledger.mjs';
import {verifyReleaseAuthorization} from '../src/release-authorization.mjs';
const {publicKey,privateKey}=generateKeyPairSync('ed25519');
const pem=publicKey.export({type:'spki',format:'pem'});
const now='2026-12-22T00:00:00Z',sha='a'.repeat(40),subject='b'.repeat(64),scopeId='VS-1';
const approval={type:'certification',scopeId,status:'approved',actorType:'human',actorId:'owner',commitSha:sha,candidateHash:subject};
const record=(overrides={})=>({id:'AP-1',type:'certification',scopeId,commitSha:sha,subjectHash:subject,approvalHash:approvalHash(approval),actorId:'owner',actorType:'human',status:'approved',...overrides});
const payload=(records=[record()],override={})=>({schemaVersion:1,project:'test-product',issuedAt:'2026-12-21T23:00:00Z',expiresAt:'2026-12-22T01:00:00Z',records,...override});
const signed=p=>({payload:p,signature:sign(null,Buffer.from(canonicalJson(p)),privateKey).toString('base64')});
const verifier=p=>verifyApprovalLedger(signed(p),{publicKey:pem,project:'test-product',now});
const input={type:'certification',scopeId,commitSha:sha,subjectHash:subject};
test('ledger verifies canonical signed approval only for its intended project, subject and SHA',()=>{
  const v=verifier(payload());
  assert.equal(v.verify(approval,input),true);
  assert.equal(v.verify({...approval,actorId:'someone'},input),false);
  assert.equal(v.verify({...approval,actorType:'agent'},input),false);
  assert.equal(v.verify(approval,{...input,commitSha:'c'.repeat(40)}),false);
  assert.equal(v.verify(approval,{...input,subjectHash:'c'.repeat(64)}),false);
  assert.equal(verifyCertificationApproval({certificationApproval:approval,sliceId:scopeId,commitSha:sha,candidateHash:subject},v),true);
});
test('forged ledger, wrong key and wrong project fail closed',()=>{
  const envelope=signed(payload()); envelope.payload.records[0].actorId='attacker';
  assert.throws(()=>verifyApprovalLedger(envelope,{publicKey:pem,project:'test-product',now}),/signature/);
  const wrong=generateKeyPairSync('ed25519').publicKey.export({type:'spki',format:'pem'});
  assert.throws(()=>verifyApprovalLedger(signed(payload()),{publicKey:wrong,project:'test-product',now}),/signature/);
  assert.throws(()=>verifyApprovalLedger(signed(payload()),{publicKey:pem,project:'wrong',now}),/project/);
});
test('expired, future or overly long ledger and ambiguous approvals rejected',()=>{
  assert.throws(()=>verifier(payload([record()],{expiresAt:'2026-12-21T23:30:00Z'})),/validity/);
  assert.throws(()=>verifier(payload([record()],{issuedAt:'2026-12-22T00:10:00Z'})),/validity/);
  assert.throws(()=>verifier(payload([record()],{expiresAt:'2026-12-24T00:00:00Z'})),/validity/);
  assert.throws(()=>verifier(payload([record(),record({id:'AP-2'})])),/Ambiguous/);
  assert.throws(()=>verifier(payload([record(),record()])),/Duplicate/);
  assert.equal(verifier(payload([record({status:'revoked'})])).verify(approval,input),false);
});
test('hash is canonical and scope includes current plan, transition and evidence',()=>{
  const slice={id:scopeId,objectiveId:'OBJ-1',state:'testing',riskLevel:'low',implementationPermission:'runtime-enabled'};
  const a=transitionApprovalSubject({title:'approved plan'},slice,'certification',{evidenceIds:['E-1'],approvals:[]});
  assert.equal(a,transitionApprovalSubject({title:'approved plan'},slice,'certification',{evidenceIds:['E-1'],approvals:[approval]}));
  assert.notEqual(a,transitionApprovalSubject({title:'changed plan'},slice,'certification',{evidenceIds:['E-1']}));
  assert.notEqual(a,transitionApprovalSubject({title:'approved plan'},slice,'certification',{evidenceIds:['E-2']}));
  assert.equal(approvalHash({a:1,b:2}),approvalHash({b:2,a:1}));
});
test('release plan hash binds recovery and exact intent but not later evidence',()=>{
  const contract={id:'R-1',sliceId:scopeId,commitSha:sha,certificationBundleId:'C-1',steps:[{name:'database',status:'pending'}],components:{database:{commitSha:sha,rollbackInstructions:'restore'}},migrations:[]};
  const hash=releasePlanHash(contract);
  assert.equal(hash,releasePlanHash({...contract,steps:[{name:'database',status:'passed',evidenceId:'EV'}]}));
  assert.notEqual(hash,releasePlanHash({...contract,components:{database:{commitSha:sha,rollbackInstructions:'delete'}}}));
  assert.notEqual(hash,releasePlanHash({...contract,id:'R-2'}));
});
test('missing outside trust never authorizes or issues anything',()=>{
  assert.throws(()=>loadApprovalVerifier({}),/trust configuration missing/);
  assert.equal(verifyReleaseAuthorization({}).ok,false);
});

test('rollback record refuses self-declared approvals and appends independently signed recovery once', async t=>{
  const fs=await import('node:fs');const os=await import('node:os');const path=await import('node:path');
  const {spawnSync}=await import('node:child_process');const {fileURLToPath}=await import('node:url');
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'pes-recovery-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  fs.mkdirSync(path.join(root,'delivery'));const write=(p,v)=>fs.writeFileSync(path.join(root,p),JSON.stringify(v));
  write('delivery/releases.json',{records:[{id:'REL-1',sliceId:scopeId,status:'released',commitSha:sha}]});
  write('delivery/rollbacks.json',{schemaVersion:1,records:[]});write('delivery/current-slice.json',{activeSlice:{id:scopeId}});
  const rollback={id:'RB-1',releaseId:'REL-1',commitSha:sha,actorType:'human',initiatedBy:'owner',reason:'failed operational smoke',
    components:Object.fromEntries(['database','api','frontend'].map(name=>[name,{status:'restored',evidenceId:'SIM-'+name}])),smokeTest:{passed:true,evidenceId:'SIM-SMOKE'}};
  const rollbackApproval={type:'rollback',scopeId,status:'approved',actorType:'human',actorId:'owner',commitSha:sha};
  write('rollback.json',rollback);write('approval.json',rollbackApproval);
  const script=fileURLToPath(new URL('../scripts/rollback-record.mjs',import.meta.url));
  const run=env=>spawnSync(process.execPath,[script,'rollback.json','approval.json'],{cwd:root,env,encoding:'utf8'});
  const no=run({...process.env,PES_APPROVAL_PROJECT:'',PES_APPROVAL_PUBLIC_KEY:'',PES_APPROVAL_LEDGER_JSON:''});
  assert.notEqual(no.status,0);
  const current=Date.now();
  const ledger=payload([record({id:'RB-APPROVAL',type:'rollback',subjectHash:approvalHash(rollback),approvalHash:approvalHash(rollbackApproval)})],
    {issuedAt:new Date(current-60000).toISOString(),expiresAt:new Date(current+600000).toISOString()});
  const env={...process.env,PES_APPROVAL_PROJECT:'test-product',PES_APPROVAL_PUBLIC_KEY:pem,PES_APPROVAL_LEDGER_JSON:JSON.stringify(signed(ledger))};
  const ok=run(env);assert.equal(ok.status,0,ok.stderr);
  assert.equal(JSON.parse(ok.stdout).deploymentPerformed,false);
  assert.notEqual(run(env).status,0);
  assert.equal(JSON.parse(fs.readFileSync(path.join(root,'delivery/rollbacks.json'))).records.length,1);
});

test('post-release evidence must be separately signed; later changed evidence cannot reuse approval', async ()=>{
  const {verifyReleaseEvidenceApproval}=await import('../src/release-authorization.mjs');
  const contract={id:'REL-1',sliceId:scopeId,commitSha:sha,steps:[{name:'database',status:'passed',evidenceId:'EV-1'}],productionVerification:{passed:true,evidenceId:'EV-2'}};
  const evidenceApproval={type:'release-evidence',scopeId,status:'approved',actorType:'human',actorId:'owner',commitSha:sha};
  const r=record({id:'SIGNED-EVIDENCE',type:'release-evidence',subjectHash:approvalHash(contract),approvalHash:approvalHash(evidenceApproval)});
  const v=verifier(payload([r]));
  assert.equal(verifyReleaseEvidenceApproval(contract,evidenceApproval,v),true);
  assert.equal(verifyReleaseEvidenceApproval({...contract,productionVerification:{passed:true,evidenceId:'FORGED'}},evidenceApproval,v),false);
  assert.equal(verifyReleaseEvidenceApproval(contract,evidenceApproval,verifier(payload([]))),false);
});
