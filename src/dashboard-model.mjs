import { validateProposedPlan, validateProductDocuments, buildProposedPlan } from './product-delivery.mjs';

const STATES = new Set(['proposed','discovery','decision-pending','approved','ready-for-implementation','implementing','testing','certification','certified','release-pending','released','observed','validated','blocked','rejected','deferred','superseded','rolled-back']);
const STATUS = new Set(['approved','pending','rejected','changes-requested','revoked','not-required']);
const number = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
const safeText = value => typeof value === 'string' ? value.slice(0,300) : '';
const unique = items => [...new Set(items)];
const sorted = items => [...items].sort((a,b) => a.id.localeCompare(b.id));
const asArray = value => Array.isArray(value) ? value : [];

export function validateDashboardInputs({ plan = null, current, governance, graph, certifications, ratchetRuns, config }) {
  if (!governance || !Array.isArray(governance.lifecycle) || !Array.isArray(governance.approvalTypes)) throw new Error('Invalid governance model');
  if (!current || !Object.hasOwn(current,'activeSlice')) throw new Error('Invalid current-slice registry');
  if (!graph || !Number.isInteger(graph.revision) || !Array.isArray(graph.nodes)) throw new Error('Invalid graph registry');
  if (!certifications || !Array.isArray(certifications.records)) throw new Error('Invalid certification registry');
  if (!ratchetRuns || !Array.isArray(ratchetRuns.runs)) throw new Error('Invalid Ratchet run registry');
  if (!config || !['lite','standard','enterprise'].includes(config.mode)) throw new Error('Invalid PES operating mode');
  if (plan) {
    const validation = validateProposedPlan(plan);
    if (!validation.ok) throw new Error('Invalid proposed plan: ' + validation.errors.join('; '));
  }
  if (current.activeSlice) {
    const s = current.activeSlice;
    if (!s.id || !s.objectiveId || !STATES.has(s.state)) throw new Error('Invalid active slice');
    if (!graph.nodes.some(n => n.id === s.objectiveId && n.type === 'Objective')) throw new Error('Active slice objective missing in graph');
  }
  return true;
}

export function assertPlanFresh(plan, prd, trd) {
  if (!plan) return;
  const intake = validateProductDocuments(prd, trd);
  if (!intake.approved) throw new Error('Dashboard blocked: source PRD/TRD invalid or no longer approved');
  if (JSON.stringify(buildProposedPlan(intake)) !== JSON.stringify(plan)) throw new Error('Dashboard blocked: plan is stale or no longer matches approved PRD/TRD');
}

export function buildDashboardData(input, { generatedAt = new Date().toISOString() } = {}) {
  validateDashboardInputs(input);
  const { plan, current, governance, graph, certifications, ratchetRuns, config, releases={records:[]}, rollbacks={records:[]} } = input;
  if (!Number.isFinite(Date.parse(generatedAt))) throw new Error('Invalid generation timestamp');

  // Never publish the raw graph, approvals, source documents, private artefacts or run logs.
  const active = current.activeSlice;
  const milestones = sorted(asArray(plan?.milestones)).map(item => ({
    id: safeText(item.id), title: safeText(item.title), status: 'proposed',
    targetDate: null, epicIds: asArray(item.epicIds).map(safeText), needsReview: true
  }));
  const epics = sorted(asArray(plan?.epics)).map(item => ({
    id: safeText(item.id), title: safeText(item.title),
    milestoneId: safeText(item.milestoneId), requirementCount: asArray(item.requirementIds).length,
    status: 'proposed'
  }));
  const proposed = sorted(asArray(plan?.slices)).map(item => ({
    id: safeText(item.id), title: safeText(item.title), epicId: safeText(item.epicId),
    requirementIds: asArray(item.requirementIds).map(safeText),
    state: 'proposed', riskLevel: null, permission: 'specification-only',
    isActive: false, needsReview: true
  }));
  const list = proposed.map(s => active?.id === s.id ? {
    ...s, state: active.state, permission: safeText(active.implementationPermission),
    riskLevel: safeText(active.riskLevel), isActive: true, needsReview: active.state === 'proposed'
  } : s);
  if (active && !list.some(s => s.id === active.id)) list.unshift({
    id: safeText(active.id), title: safeText(active.title || 'Active slice'),
    epicId: safeText(active.epicId), requirementIds: asArray(active.requirementIds).map(safeText),
    state: safeText(active.state), riskLevel: safeText(active.riskLevel),
    permission: safeText(active.implementationPermission), isActive: true, needsReview: false
  });

  const approvals = asArray(active?.approvals)
    .filter(x => x && governance.approvalTypes.includes(x.type) && STATUS.has(x.status))
    .map(x => ({ type: safeText(x.type), status: safeText(x.status) }));
  const requiredTypes = active ? asArray(input.gates?.approvalsByState?.[active.state]).filter(x => governance.approvalTypes.includes(x)) : [];
  const recordedTypes = new Set(approvals.filter(a => a.status === 'approved').map(x => x.type));
  const pendingApprovalTypes = unique(requiredTypes.filter(x => !recordedTypes.has(x)));
  const approvedCount = approvals.filter(x => x.status === 'approved').length;

  const certified = sorted(asArray(certifications.records)
    .filter(r => r?.status === 'certified' && typeof r.commitSha === 'string' && /^[a-f0-9]{40}$/i.test(r.commitSha))
    .map(r => ({
      id: safeText(r.bundleId), sliceId: safeText(r.sliceId),
      commitSha: r.commitSha, status: 'certified', riskLevel: safeText(r.riskLevel)
    })));
  const released = sorted(asArray(releases.records).filter(r=>r?.status==='released'&&typeof r.id==='string'&&/^[a-f0-9]{40}$/i.test(r.commitSha??''))
    .map(r=>({id:safeText(r.id),sliceId:safeText(r.sliceId),commitSha:r.commitSha,status:'released'})));
  const recovered = sorted(asArray(rollbacks.records).filter(r=>r?.status==='rolled-back'&&typeof r.id==='string'&&released.some(release=>release.id===r.releaseId&&release.commitSha===r.commitSha))
    .map(r=>({id:safeText(r.id),releaseId:safeText(r.releaseId),sliceId:safeText(r.sliceId),commitSha:r.commitSha,status:'rolled-back'})));
  const attempts = asArray(ratchetRuns.runs).flatMap(r => asArray(r?.attempts));
  const failedAttempts = attempts.filter(a => ['failed','reverted','revert'].includes(a?.status) || a?.decision === 'revert').length;
  const alerts = [];
  if (plan?.reviewRequired && !active) alerts.push({
    severity: 'info', code: 'review-plan', title: 'Review proposed delivery plan',
    message: 'Generated milestones and slices are proposals, not approved scope.'
  });
  if (!plan && !active) alerts.push({
    severity: 'info', code: 'no-plan', title: 'No delivery plan generated',
    message: 'Approve PRD/TRD, run product:intake, then planning:generate.'
  });
  if (active && !proposed.some(s => s.id === active.id)) alerts.push({
    severity: 'warning', code: 'unlinked-slice', title: 'Active slice not found in current plan',
    message: 'Inspect the source plan and current-slice registry before using this slice.'
  });
  if (active && pendingApprovalTypes.length) alerts.push({
    severity: 'warning', code: 'unrecorded-approvals', title: 'Required approvals not recorded with active slice',
    message: pendingApprovalTypes.join(', ') + '. Approval may exist in separate evidence; the dashboard cannot confirm it.'
  });
  if (active && ['blocked','rejected','rolled-back'].includes(active.state)) alerts.push({
    severity: 'critical', code: 'slice-attention', title: 'Active slice requires attention',
    message: 'Current recorded lifecycle state: ' + active.state
  });
  if (active && ['certified','release-pending','released','observed','validated'].includes(active.state)
      && !certified.some(c => c.sliceId === active.id)) alerts.push({
    severity: 'critical', code: 'missing-certificate', title: 'No matching stored certification',
    message: 'The current lifecycle indicates certification but no matching bundle is recorded.'
  });
  if (active && ['released','observed','validated'].includes(active.state) && !released.some(r=>r.sliceId===active.id)) alerts.push({
    severity:'critical',code:'missing-release-record',title:'No matching release evidence record',message:'Lifecycle status alone does not prove a verified production release.'
  });
  if(active?.state==='rolled-back'&&!recovered.some(r=>r.sliceId===active.id)) alerts.push({
    severity:'critical',code:'missing-rollback-record',title:'No matching rollback evidence record',message:'Verify recovery evidence independently.'
  });
  for (const record of approvals.filter(x => ['rejected','revoked','changes-requested'].includes(x.status))) {
    alerts.push({
      severity: 'warning', code: 'approval-' + record.type, title: 'Approval requires review',
      message: record.type + ' is ' + record.status + '.'
    });
  }
  if (failedAttempts) alerts.push({
    severity: 'info', code: 'failed-attempts', title: 'Recorded failed/reverted attempts',
    message: failedAttempts + ' attempt(s) remain in immutable execution history.'
  });

  return {
    schemaVersion: 1, readOnly: true, generatedAt, mode: config.mode,
    sources: ['planning/plan.json (when present)', 'delivery/current-slice.json', 'delivery/governance.json',
      'delivery/gates.json', 'delivery/releases.json', 'delivery/rollbacks.json', 'state/graph.json', 'state/certifications.json', 'state/ratchet-runs.json'],
    graphRevision: graph.revision,
    summary: {
      proposedMilestones: milestones.length, proposedEpics: epics.length,
      trackedSlices: list.length, activeSlices: active ? 1 : 0,
      recordedApprovals: approvals.length, recordedApproved: approvedCount,
      storedCertifications: certified.length, recordedReleases:released.length, recordedRollbacks:recovered.length, failedAttempts
    },
    milestones, epics, slices: list,
    active: active ? {
      id: safeText(active.id), title: safeText(active.title), state: safeText(active.state),
      objectiveId: safeText(active.objectiveId), riskLevel: safeText(active.riskLevel),
      implementationPermission: safeText(active.implementationPermission),
      requirementIds: asArray(active.requirementIds).map(safeText),
      approvalRecords: approvals, requiredApprovalTypes: requiredTypes,
      unrecordedApprovalTypes: pendingApprovalTypes
    } : null,
    certifications: certified, releases:released, rollbacks:recovered, notifications: alerts,
    lifecycle: governance.lifecycle.filter(x => typeof x === 'string')
  };
}
