import { verifyCertifiedBundle } from './certification-engine.mjs';
import { approvalHash, releasePlanHash, verifyCertificationApproval } from './approval-ledger.mjs';

const text = x => typeof x === 'string' && x.trim().length > 0;
const SHA = /^[a-f0-9]{40}$/;
export function verifyReleaseAuthorization({contract,bundle,graph,governance,policy,authority,verifier,currentCommitSha}) {
  const errors = [];
  if (!contract || !bundle || !verifier || !SHA.test(currentCommitSha ?? '')) return {ok:false,errors:['Release contract, certificate, trusted approval ledger and actual Git SHA required'],deploymentPerformed:false};
  if (!text(contract.id) || !text(contract.sliceId) || contract.commitSha !== currentCommitSha ||
      bundle.commitSha !== currentCommitSha || bundle.sliceId !== contract.sliceId || bundle.bundleId !== contract.certificationBundleId)
    errors.push('Release, certificate, slice and actual Git SHA must match');
  const certification = verifyCertifiedBundle(bundle,{graph,governance,policy,authority,currentCommitSha});
  if (!certification.ok) errors.push('Invalid certification bundle');
  else if (!verifyCertificationApproval(bundle,verifier)) errors.push('Certification approval not independently verified');
  if (!Array.isArray(contract.steps) || contract.steps.map(s=>s?.name).join(',')!=='database,api,frontend,smoke-test') errors.push('Release stages must be database, API, frontend, smoke-test');
  for (const name of ['database','api','frontend']) {
    const component=contract.components?.[name];
    if (component?.commitSha!==currentCommitSha || !text(component?.rollbackInstructions)) errors.push('Missing exact-SHA recovery plan for '+name);
  }
  if (!Array.isArray(contract.migrations) || contract.migrations.some(m=>!text(m?.id)||!text(m?.recovery)||(m.destructive===true&&m.recoveryApproved!==true))) errors.push('Migration and destructive recovery plan required');
  if (!Array.isArray(contract.approvals)) errors.push('Release approvals missing');
  if (!errors.length) {
    const subjectHash = releasePlanHash(contract);
    for(const type of ['release','production-enable']) {
      const match = contract.approvals.some(a=>a?.commitSha===currentCommitSha && text(a.evidenceId) &&
        verifier.verify(a,{type,scopeId:contract.sliceId,commitSha:currentCommitSha,subjectHash}));
      if (!match) errors.push('No independently verified '+type+' approval for exact release plan');
    }
  }
  return {ok:errors.length===0,approvalVerified:errors.length===0,errors,deploymentPerformed:false,
    message:errors.length?'Release approval gate blocked':'Verified exact-SHA release plan and human approvals; external environment and operational checks still apply'};
}

// Approval of a plan is not approval of later claimed production evidence.
export function verifyReleaseEvidenceApproval(contract,approval,verifier) {
  return verifier.verify(approval,{type:'release-evidence',scopeId:contract.sliceId,commitSha:contract.commitSha,subjectHash:approvalHash(contract)});
}
