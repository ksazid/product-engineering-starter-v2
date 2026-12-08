import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateProductDocuments, buildProposedPlan, validateProposedPlan,
  roadmapMarkdown, activateProposedSlice, transitionActiveSlice
} from '../src/product-delivery.mjs';
import { PRD_HEADINGS, TRD_HEADINGS } from '../src/product-delivery.mjs';

function approvedDoc(headings, overrides = {}) {
  const content = headings.map(h => '## ' + h[0].toUpperCase() + h.slice(1) + '\n\n' + (overrides[h] ?? (h === 'open decisions' ? 'None' : 'Approved content for ' + h)) + '\n').join('\n');
  return '# Sample\n\nStatus: Approved\n\n' + content;
}
const prd = () => approvedDoc(PRD_HEADINGS, {
  'functional requirements': '- REQ-ACC-001: Allow account creation\n- REQ-ACC-002: Sign in with email\n- REQ-PAY-001: Display payment status',
  'open decisions': 'None'
});
const trd = () => approvedDoc(TRD_HEADINGS, {
  'modules and data ownership': 'Account and payment contexts own their data; REQ-ACC-001, REQ-ACC-002, REQ-PAY-001',
  'open decisions': 'None'
});
const intake = () => validateProductDocuments(prd(), trd());
const plan = () => buildProposedPlan(intake());

const graph = { schemaVersion: 1, version: 2, revision: 0, nodes: [{ id: 'OBJ-1', type: 'Objective', status: 'verified' }], edges: [], events: [] };
const governance = {
  approvalTypes: ['scope','policy','implementation','certification','release','production-enable'],
  approvalStatuses: ['pending','approved','rejected','changes-requested','revoked','not-required'],
  lifecycle: ['proposed','discovery','decision-pending','approved','ready-for-implementation','implementing','testing','certification','certified','release-pending','released','observed','validated'],
  exceptionStates: ['blocked','rejected','deferred','superseded','rolled-back'],
  implementationPermissions: ['specification-only','contracts-only','runtime-disabled','runtime-enabled','production-enabled'],
  riskLevels: ['low','medium','high']
};
const policy = {
  version: 1,
  requireContextFrom: ['ready-for-implementation','implementing','testing'],
  requireEvidenceFrom: ['testing'],
  minEvidenceByRisk: { low: 1, medium: 2, high: 3 },
  approvalsByState: { 'ready-for-implementation': ['scope','policy'] },
  minimumPermissionByState: { 'ready-for-implementation': 'contracts-only' },
  blockContradictionsFrom: ['certification'],
  protectedPaths: [],
  deliveryGraph: { triggerRiskLevels: ['high'], triggerSignals: [], repeatedFailureThreshold: 2, requiredFromStates: ['implementing'] }
};
const authority = { agentMaySelfApprove: false, humanApprovalRequired: ['scope','policy','certification','release','production-enable'] };
const approval = type => ({ type, status: 'approved', actorType: 'human', scopeId: 'VS-ACC-001' });

test('approved, source-linked PRD/TRD generates deterministic requirement intake', () => {
  const result = intake();
  assert.equal(result.approved, true);
  assert.deepEqual(result.requirements.map(r => r.id), ['REQ-ACC-001','REQ-ACC-002','REQ-PAY-001']);
  assert.equal(result.warnings.length, 0);
});

test('missing headings, draft state and empty sections block intake', () => {
  const result = validateProductDocuments(prd().replace('Status: Approved','Status: Draft'), '# TRD\nStatus: Draft');
  assert.equal(result.approved, false);
  assert.ok(result.errors.some(x => x.includes('must explicitly say')));
  assert.ok(result.errors.some(x => x.includes('missing heading')));
});

test('unresolved decisions, missing descriptions, and duplicate IDs block intake', () => {
  const broken = prd().replace('## Open decisions\n\nNone', '## Open decisions\n\nPayment provider choice pending')
    .replace('- REQ-ACC-002: Sign in with email', '- REQ-ACC-001: TBD');
  const result = validateProductDocuments(broken, trd());
  assert.equal(result.approved, false);
  assert.ok(result.errors.some(x => x.includes('unresolved open decisions')));
  assert.ok(result.errors.some(x => x.includes('duplicate requirement')));
});

test('unknown TRD requirement references fail rather than being fabricated', () => {
  const result = validateProductDocuments(prd(), trd() + '\nREQ-MISSING-999');
  assert.equal(result.approved, false);
  assert.ok(result.errors.some(x => x.includes('unknown PRD requirement')));
});

test('planner produces review-only deterministic epics and vertical slices', () => {
  const first = plan(), second = plan();
  assert.deepEqual(first, second);
  assert.equal(validateProposedPlan(first).ok, true);
  assert.equal(first.epics.length, 2);
  assert.equal(first.milestones.length, 2);
  assert.ok(first.milestones.every(m => m.targetDate === null && m.reviewRequired));
  assert.equal(first.slices.length, 3);
  assert.deepEqual(first.slices.map(s => s.id), ['VS-ACC-001','VS-ACC-002','VS-PAY-001']);
  assert.ok(first.slices.every(s => s.reviewRequired && s.objectiveId === null && s.approvals.length === 0));
  assert.match(roadmapMarkdown(first), /no scope, policy, implementation or release approval/i);
});

test('no planning from unresolved intake and no forged approvals', () => {
  assert.throws(() => buildProposedPlan({ approved: false }), /Approved/);
  const changed = plan();
  changed.slices[0].state = 'approved';
  assert.equal(validateProposedPlan(changed).ok, false);
});

test('activation requires an accepted existing objective and explicit risk', () => {
  assert.throws(() => activateProposedSlice(plan(),'VS-ACC-001','OBJ-UNKNOWN','low',graph,{ activeSlice: null }),/existing accepted Objective/);
  assert.throws(() => activateProposedSlice(plan(),'VS-ACC-001','OBJ-1',null,graph,{ activeSlice: null }),/Explicit risk level/);
  const active = activateProposedSlice(plan(),'VS-ACC-001','OBJ-1','low',graph,{ activeSlice: null });
  assert.equal(active.state, 'proposed');
  assert.equal(active.implementationPermission,'specification-only');
  assert.deepEqual(active.requirementIds, ['REQ-ACC-001']);
  assert.throws(() => activateProposedSlice(plan(),'VS-ACC-001','OBJ-1','low',graph,{ activeSlice: active }),/already active/);
});

test('transitions enforce ordered states and human approval at approved boundary', () => {
  const active = activateProposedSlice(plan(),'VS-ACC-001','OBJ-1','low',graph,{ activeSlice: null });
  const jump = transitionActiveSlice(active,'approved',{},governance,policy,graph,authority);
  assert.equal(jump.result.allowed,false);
  assert.equal(jump.activeSlice.state,'proposed');
  let step = transitionActiveSlice(active,'discovery',{},governance,policy,graph,authority);
  assert.equal(step.result.allowed,true);
  step = transitionActiveSlice(step.activeSlice,'decision-pending',{},governance,policy,graph,authority);
  assert.equal(step.result.allowed,true);
  const denied = transitionActiveSlice(step.activeSlice,'approved',{},governance,policy,graph,authority);
  assert.equal(denied.result.allowed,false);
  assert.ok(denied.result.blockers.some(x => x.code === 'missing-human-scope-approval'));
  const allowed = transitionActiveSlice(step.activeSlice,'approved',{approvals:[approval('scope')]},governance,policy,graph,authority);
  assert.equal(allowed.result.allowed,true);
  const blocked = transitionActiveSlice({...allowed.activeSlice,implementationPermission:'contracts-only'},'ready-for-implementation',{approvals:[approval('scope'),approval('policy')]},governance,policy,graph,authority);
  assert.equal(blocked.result.allowed,false);
  assert.ok(blocked.result.blockers.some(x => x.code === 'missing-context'));
});

test('stable slice identifiers survive an additional requirement', () => {
  const updated = validateProductDocuments(prd().replace('## Business rules', '- REQ-AAA-001: Another requirement\n\n## Business rules'), trd());
  assert.equal(updated.approved, true);
  assert.ok(buildProposedPlan(updated).slices.some(s => s.id === 'VS-ACC-001'));
});

test('cannot turn milestone proposals into approved dates', () => {
  const altered = plan();
  altered.milestones[0].targetDate = '2027-01-01';
  assert.equal(validateProposedPlan(altered).ok, false);
});
