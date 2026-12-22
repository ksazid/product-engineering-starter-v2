import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PRD_HEADINGS, TRD_HEADINGS } from '../src/product-delivery.mjs';
import { appendGraphUpdate } from '../src/graph-memory.mjs';

const scriptPath = fileURLToPath(new URL('../scripts/product-delivery.mjs', import.meta.url));
const root = fileURLToPath(new URL('../', import.meta.url));

function document(headings, sections) {
  return '# Approved sample\n\nStatus: Approved\n\n' + headings.map(h => {
    const value = sections[h] ?? (h === 'open decisions' ? 'None' : 'Reviewed information for ' + h);
    return '## ' + h + '\n\n' + value + '\n';
  }).join('\n');
}

function fixture() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pes2-p0-'));
  for (const dir of ['product','planning','delivery','state','.engineering']) {
    fs.mkdirSync(path.join(temp,dir),{ recursive: true });
  }
  for (const file of ['delivery/governance.json','delivery/gates.json','.engineering/pes-v2.json']) {
    fs.copyFileSync(path.join(root,file),path.join(temp,file));
  }
  // Fixture ownership matters: the real workspace may already have an active
  // slice or a completely different objective graph.
  fs.writeFileSync(path.join(temp,'delivery/current-slice.json'),JSON.stringify({activeSlice:null}));
  const {state:graph}=appendGraphUpdate(
    {schemaVersion:1,version:2,revision:0,nodes:[],edges:[],events:[]},
    {nodes:[{id:'OBJ-001',type:'Objective',status:'verified',title:'Account fixture'}],edges:[]},
    {actorId:'test-fixture',reason:'Isolated CLI test objective'}
  );
  fs.writeFileSync(path.join(temp,'state/graph.json'),JSON.stringify(graph));
  fs.writeFileSync(path.join(temp,'product/PRD.md'),document(PRD_HEADINGS,{
    'functional requirements': '- REQ-ACC-001: Create customer account\n- REQ-ACC-002: Sign in',
    'open decisions': 'None'
  }));
  fs.writeFileSync(path.join(temp,'product/TRD.md'),document(TRD_HEADINGS,{
    'modules and data ownership': 'Account module owns customer records for REQ-ACC-001 and REQ-ACC-002',
    'open decisions': 'None'
  }));
  return temp;
}
// Do not inherit real operator signing configuration into synthetic tests.
const fixtureEnv = Object.fromEntries(Object.entries(process.env).filter(([name])=>!name.startsWith('PES_APPROVAL_')));
function cli(cwd,...args) {
  const result = spawnSync(process.execPath,[scriptPath,...args],{cwd,encoding:'utf8',env:fixtureEnv});
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

test('complete CLI workflow proposes plan and blocks unapproved implementation', t => {
  const tmp = fixture();
  t.after(() => fs.rmSync(tmp,{recursive:true,force:true}));
  assert.equal(cli(tmp,'intake').status,0);
  assert.equal(cli(tmp,'planning','generate').status,0);
  const plan=JSON.parse(fs.readFileSync(path.join(tmp,'planning/plan.json'),'utf8'));
  assert.equal(plan.status,'proposed');
  assert.equal(plan.milestones.length,1);
  assert.equal(plan.slices[0].id,'VS-ACC-001');
  assert.equal(cli(tmp,'planning','validate').status,0);
  assert.equal(cli(tmp,'slice','activate','VS-ACC-001','--objective','OBJ-001','--risk','low').status,0);
  assert.equal(cli(tmp,'slice','validate').status,0);
  const blocked=cli(tmp,'slice','transition','ready-for-implementation');
  assert.notEqual(blocked.status,0);
  assert.equal(JSON.parse(fs.readFileSync(path.join(tmp,'delivery/current-slice.json'),'utf8')).activeSlice.state,'proposed');
  assert.equal(cli(tmp,'slice','transition','discovery').status,0);
  assert.equal(cli(tmp,'slice','transition','decision-pending').status,0);
  assert.notEqual(cli(tmp,'slice','transition','approved').status,0);
  assert.equal(JSON.parse(fs.readFileSync(path.join(tmp,'delivery/current-slice.json'),'utf8')).activeSlice.state,'decision-pending');
});

test('activation refuses a second slice without changing the existing active registry', t => {
  const tmp = fixture();
  t.after(() => fs.rmSync(tmp,{recursive:true,force:true}));
  assert.equal(cli(tmp,'planning','generate').status,0);
  assert.equal(cli(tmp,'slice','activate','VS-ACC-001','--objective','OBJ-001','--risk','low').status,0);
  const registry=path.join(tmp,'delivery/current-slice.json');
  const before=fs.readFileSync(registry,'utf8');
  const second=cli(tmp,'slice','activate','VS-ACC-002','--objective','OBJ-001','--risk','low');
  assert.notEqual(second.status,0);
  assert.match(second.stderr,/A slice is already active/);
  assert.equal(fs.readFileSync(registry,'utf8'),before);
});

test('plan freshness and canonical content prevent silent scope expansion', t => {
  const tmp=fixture();
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  assert.equal(cli(tmp,'planning','generate').status,0);
  const file=path.join(tmp,'planning/plan.json');
  const plan=JSON.parse(fs.readFileSync(file,'utf8'));
  plan.slices[0].title='Invented scope';
  fs.writeFileSync(file,JSON.stringify(plan,null,2)+'\n');
  const bad=cli(tmp,'planning','validate');
  assert.notEqual(bad.status,0);
  assert.match(bad.stderr,/does not match approved source documents/i);
});

test('generator cannot overwrite a governed plan even with --force', t => {
  const tmp=fixture();
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  assert.equal(cli(tmp,'planning','generate').status,0);
  const file=path.join(tmp,'planning/plan.json');
  const plan=JSON.parse(fs.readFileSync(file,'utf8'));
  plan.status='approved';
  fs.writeFileSync(file,JSON.stringify(plan,null,2)+'\n');
  const result=cli(tmp,'planning','generate','--force');
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/refusing to overwrite an approved or governed plan/i);
  assert.equal(JSON.parse(fs.readFileSync(file,'utf8')).status,'approved');
});

test('changing approved documents invalidates the plan until regenerated', t => {
  const tmp=fixture();
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  assert.equal(cli(tmp,'planning','generate').status,0);
  const documentPath = path.join(tmp,'product/TRD.md');
  const original = fs.readFileSync(documentPath,'utf8');
  fs.writeFileSync(documentPath,original.replace('## observability\n\n','## observability\n\nAdditional approved observability details.\n\n'));
  assert.notEqual(cli(tmp,'planning','validate').status,0);
  assert.equal(cli(tmp,'planning','generate','--force').status,0);
  assert.equal(cli(tmp,'planning','validate').status,0);
});

test('mutable CLI refuses self-asserted approval and accepts a matching independently signed transition', async t=>{
  const temp=fixture();
  t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
  assert.equal(cli(temp,'planning','generate').status,0);
  assert.equal(cli(temp,'slice','activate','VS-ACC-001','--objective','OBJ-001','--risk','low').status,0);
  assert.equal(cli(temp,'slice','transition','discovery').status,0);
  assert.equal(cli(temp,'slice','transition','decision-pending').status,0);
  const approval={type:'scope',scopeId:'VS-ACC-001',actorType:'human',actorId:'test-owner',status:'approved'};
  const input={approvals:[approval]};
  const inputFile=path.join(temp,'gate-input.json');fs.writeFileSync(inputFile,JSON.stringify(input));
  const no=cli(temp,'slice','transition','approved','--input',inputFile);
  assert.notEqual(no.status,0);
  assert.match(no.stderr,/Independent approval trust configuration missing/);
  const git=(...args)=>{const r=spawnSync('git',args,{cwd:temp,encoding:'utf8'});assert.equal(r.status,0,r.stderr);return r.stdout.trim();};
  git('init','-q');git('-c','user.name=CI','-c','user.email=ci@example.invalid','commit','--allow-empty','-qm','isolated fixture');
  const commitSha=git('rev-parse','HEAD');
  const {generateKeyPairSync,sign}=await import('node:crypto');
  const {canonicalJson,approvalHash,transitionApprovalSubject}=await import('../src/approval-ledger.mjs');
  const read=p=>JSON.parse(fs.readFileSync(path.join(temp,p),'utf8'));
  const subjectHash=transitionApprovalSubject(read('planning/plan.json'),read('delivery/current-slice.json').activeSlice,'approved',input);
  const {publicKey,privateKey}=generateKeyPairSync('ed25519');
  const now=Date.now();
  const payload={schemaVersion:1,project:'cli-fixture',issuedAt:new Date(now-60000).toISOString(),expiresAt:new Date(now+600000).toISOString(),records:[{
    id:'A-1',type:'scope',scopeId:approval.scopeId,commitSha,subjectHash,approvalHash:approvalHash(approval),actorId:'test-owner',actorType:'human',status:'approved'}]};
  const env={...fixtureEnv,PES_APPROVAL_PROJECT:'cli-fixture',PES_APPROVAL_PUBLIC_KEY:publicKey.export({type:'spki',format:'pem'}),PES_APPROVAL_LEDGER_JSON:JSON.stringify({payload,signature:sign(null,Buffer.from(canonicalJson(payload)),privateKey).toString('base64')})};
  const run=spawnSync(process.execPath,[scriptPath,'slice','transition','approved','--input',inputFile],{cwd:temp,env,encoding:'utf8'});
  assert.equal(run.status,0,run.stderr);
  assert.equal(read('delivery/current-slice.json').activeSlice.state,'approved');
  assert.equal(JSON.parse(run.stdout).independentApprovalVerified,true);
});
