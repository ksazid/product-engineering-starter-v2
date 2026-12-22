import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildDashboardData, assertPlanFresh } from '../src/dashboard-model.mjs';
import { PRD_HEADINGS, TRD_HEADINGS, validateProductDocuments, buildProposedPlan } from '../src/product-delivery.mjs';

const read = name => JSON.parse(fs.readFileSync(path.resolve(name), 'utf8'));
const input = overrides => ({
  plan: null,
  current: { activeSlice: null },
  governance: read('delivery/governance.json'),
  gates: read('delivery/gates.json'),
  // Dashboard scenarios use an explicit objective, not the product's mutable graph.
  graph: { revision: 0, nodes: [{ id: 'OBJ-001', type: 'Objective', status: 'verified' }], edges: [] },
  certifications: { schemaVersion: 1, records: [] },
  ratchetRuns: { schemaVersion: 1, runs: [] },
  config: read('.engineering/pes-v2.json'),
  ...overrides
});
const fixed = { generatedAt: '2026-12-08T00:00:00.000Z' };
const plan = {
  schemaVersion: 1, status: 'proposed', sourceHashes: { prd: 'A', trd: 'B' },
  requirements: [{ id:'REQ-ACC-001', description:'Create account', source:'product/PRD.md#functional-requirements' }],
  milestones: [{ id:'MS-ACC',title:'Account',epicIds:['EPIC-ACC'],status:'proposed',targetDate:null,reviewRequired:true }],
  epics: [{ id:'EPIC-ACC',title:'Account',milestoneId:'MS-ACC',requirementIds:['REQ-ACC-001'],status:'proposed',reviewRequired:true }],
  slices: [{ id:'VS-ACC-001',title:'Create account',epicId:'EPIC-ACC',requirementIds:['REQ-ACC-001'],objectiveId:null,riskLevel:null,state:'proposed',implementationPermission:'specification-only',reviewRequired:true,approvals:[],source:'product/PRD.md#functional-requirements' }],
  reviewRequired: true, note: 'review'
};

test('empty repository dashboard is honest, read-only and shows no false progress', () => {
  const result = buildDashboardData(input(), fixed);
  assert.equal(result.readOnly,true);
  assert.equal(result.summary.trackedSlices,0);
  assert.equal(result.summary.storedCertifications,0);
  assert.equal(result.summary.recordedApprovals,0);
  assert.equal(result.active,null);
  assert.ok(result.notifications.some(x => x.code === 'no-plan'));
  assert.ok(!JSON.stringify(result).includes('secret'));
  assert.equal(Object.hasOwn(result.summary,'progress'),false);
});

test('proposed milestones and unapproved slices remain labelled as proposals', () => {
  const result = buildDashboardData(input({plan}),fixed);
  assert.equal(result.summary.proposedMilestones,1);
  assert.equal(result.summary.trackedSlices,1);
  assert.equal(result.slices[0].state,'proposed');
  assert.equal(result.slices[0].isActive,false);
  assert.equal(result.milestones[0].targetDate,null);
  assert.equal(result.notifications[0].code,'review-plan');
});

test('active slice is projected from canonical registry, not plan guesses', () => {
  const active = { id:'VS-ACC-001', title:'Create account', objectiveId:'OBJ-001', state:'ready-for-implementation',
    riskLevel:'low',implementationPermission:'contracts-only', requirementIds:['REQ-ACC-001'],
    approvals:[{type:'scope',status:'approved',actorType:'human',by:'SENSITIVE PERSON'}] };
  const result=buildDashboardData(input({plan,current:{activeSlice:active}}),fixed);
  assert.equal(result.summary.activeSlices,1);
  assert.equal(result.active.state,'ready-for-implementation');
  assert.deepEqual(result.active.unrecordedApprovalTypes,['policy']);
  assert.ok(result.notifications.some(x=>x.code==='unrecorded-approvals'));
  assert.ok(!JSON.stringify(result).includes('SENSITIVE PERSON'));
  assert.equal(result.summary.recordedApproved,1);
});

test('unlinked active slice is not lost and is flagged', () => {
  const active={id:'VS-UNLINKED',objectiveId:'OBJ-001',title:'Independent task',state:'proposed',riskLevel:'low',implementationPermission:'specification-only'};
  const result=buildDashboardData(input({current:{activeSlice:active}}),fixed);
  assert.equal(result.summary.trackedSlices,1);
  assert.ok(result.notifications.some(x=>x.code==='unlinked-slice'));
});

test('certified count and failed attempts use recorded state only', () => {
  const active={id:'VS-ACC-001',objectiveId:'OBJ-001',state:'certified',riskLevel:'low',implementationPermission:'runtime-enabled'};
  const before=buildDashboardData(input({current:{activeSlice:active}}),fixed);
  assert.ok(before.notifications.some(x=>x.code==='missing-certificate'));
  const withEvidence=buildDashboardData(input({
    current:{activeSlice:active},
    certifications:{schemaVersion:1,records:[{status:'certified',bundleId:'CERT-1',sliceId:'VS-ACC-001',commitSha:'a'.repeat(40),riskLevel:'low',secret:'DO NOT EXPOSE'}]},
    ratchetRuns:{schemaVersion:1,runs:[{attempts:[{status:'failed'},{status:'accepted'},{decision:'revert'}]}]}
  }),fixed);
  assert.equal(withEvidence.summary.storedCertifications,1);
  assert.equal(withEvidence.summary.failedAttempts,2);
  assert.ok(!withEvidence.notifications.some(x=>x.code==='missing-certificate'));
  assert.ok(!JSON.stringify(withEvidence).includes('DO NOT EXPOSE'));
});

test('rejects invalid current state and malformed plan', () => {
  assert.throws(()=>buildDashboardData(input({current:{activeSlice:{id:'VS-X',objectiveId:'OBJ-X',state:'approved'}}}),fixed),/objective missing/);
  assert.throws(()=>buildDashboardData(input({plan:{schemaVersion:1,status:'approved'}}),fixed),/Invalid proposed plan/);
  assert.throws(()=>buildDashboardData(input(),{generatedAt:'invalid'}),/timestamp/);
});

function sourceDocument(headings, sections = {}) {
  return '# Dashboard fixture\n\nStatus: Approved\n\n' + headings.map(heading =>
    '## ' + heading + '\n\n' + (sections[heading] ?? (heading === 'open decisions' ? 'None' : 'Reviewed fixture content')) + '\n\n'
  ).join('');
}

test('dashboard source freshness refuses draft and unapproved source documents', () => {
  const prd=sourceDocument(PRD_HEADINGS,{'functional requirements':'- REQ-ACC-001: Create account'});
  const trd=sourceDocument(TRD_HEADINGS,{'modules and data ownership':'Account module implements REQ-ACC-001'});
  const approvedPlan=buildProposedPlan(validateProductDocuments(prd,trd));
  const draftPrd=prd.replace('Status: Approved','Status: Draft');
  assert.doesNotThrow(()=>assertPlanFresh(null,draftPrd,trd));
  assert.throws(()=>assertPlanFresh(approvedPlan,draftPrd,trd),/invalid or no longer approved/);
  assert.throws(()=>assertPlanFresh(approvedPlan,prd,trd.replace('Status: Approved','Status: Draft')),/invalid or no longer approved/);
});

test('dashboard source freshness accepts matching approved documents and rejects stale or altered plans', () => {
  const prd=sourceDocument(PRD_HEADINGS,{'functional requirements':'- REQ-ACC-001: Create account'});
  const trd=sourceDocument(TRD_HEADINGS,{'modules and data ownership':'Account module implements REQ-ACC-001'});
  const approvedPlan=buildProposedPlan(validateProductDocuments(prd,trd));
  assert.doesNotThrow(()=>assertPlanFresh(approvedPlan,prd,trd));
  assert.throws(()=>assertPlanFresh(approvedPlan,prd.replace('Create account','Create customer account'),trd),/plan is stale or no longer matches approved PRD\/TRD/);
  assert.throws(()=>assertPlanFresh(approvedPlan,prd,trd.replace('Account module','Customer module')),/plan is stale or no longer matches approved PRD\/TRD/);
  const tampered=structuredClone(approvedPlan);
  tampered.slices[0].title='Unapproved scope';
  assert.throws(()=>assertPlanFresh(tampered,prd,trd),/plan is stale or no longer matches approved PRD\/TRD/);
});

test('approval revocation and recorded blockers surface as signals rather than being silently counted approved', () => {
  const active = { id: 'VS-ACC-001', title: 'Create account', objectiveId:'OBJ-001', state:'blocked',
    riskLevel:'high', implementationPermission:'specification-only',
    approvals: [{type:'scope', status:'revoked',actorType:'human',reason:'SENSITIVE EVIDENCE'}] };
  const result=buildDashboardData(input({current:{activeSlice:active}}),fixed);
  assert.equal(result.summary.recordedApprovals,1);
  assert.equal(result.summary.recordedApproved,0);
  assert.ok(result.notifications.some(x=>x.code==='slice-attention'));
  assert.ok(result.notifications.some(x=>x.code==='approval-scope'));
  assert.ok(!JSON.stringify(result).includes('SENSITIVE EVIDENCE'));
});

test('release and rollback history shows only safe recorded fields and linked recovery',()=>{
  const commitSha='a'.repeat(40);
  const result=buildDashboardData(input({
    releases:{records:[{id:'REL-1',sliceId:'VS-1',commitSha,status:'released',secret:'NOT FOR DASHBOARD'}]},
    rollbacks:{records:[{id:'RB-1',releaseId:'REL-1',sliceId:'VS-1',commitSha,status:'rolled-back'},{id:'RB-2',releaseId:'MISSING',commitSha,status:'rolled-back'}]}
  }),fixed);
  assert.equal(result.summary.recordedReleases,1);
  assert.equal(result.summary.recordedRollbacks,1);
  assert.equal(result.rollbacks[0].releaseId,'REL-1');
  assert.ok(!JSON.stringify(result).includes('NOT FOR DASHBOARD'));
});
