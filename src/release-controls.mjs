import { certificationBundleHash, verifyCertifiedBundle } from './certification-engine.mjs';

const SHA=/^[a-f0-9]{40}$/i;
const STAGES=['database','api','frontend','smoke-test'];
const hasText = text => typeof text==='string' && text.trim().length>0;
const APPROVALS=['release','production-enable'];
export function validateReleaseContract({contract,certifications,graph,governance,certificationPolicy,authority}) {
  const errors=[];
  if(!contract||typeof contract!=='object')return {ok:false,errors:['Release contract is required'],authorized:false};
  if(!hasText(contract.id))errors.push('Release ID required');
  if(!hasText(contract.sliceId))errors.push('Slice ID required');
  if(!SHA.test(contract.commitSha??''))errors.push('Exact 40-character commit SHA required');
  if(!hasText(contract.certificationBundleId))errors.push('Certification bundle ID required');
  const stored=(Array.isArray(certifications?.records)?certifications.records:[]).find(x=>x.bundleId===contract.certificationBundleId);
  if(!stored) errors.push('No stored certificate matches this bundle ID');
  else {
    if(stored.sliceId!==contract.sliceId||stored.commitSha!==contract.commitSha)
      errors.push('Stored certificate does not match release slice and exact SHA');
    // Do not accept a superficially certified record or an invented hash.
    if(stored.certifiedHash!==certificationBundleHash(stored))errors.push('Stored certificate content hash mismatch');
    else if(graph&&governance&&certificationPolicy&&authority) {
      const check=verifyCertifiedBundle(stored,{graph,governance,policy:certificationPolicy,authority,currentCommitSha:contract.commitSha});
      if(!check.ok)errors.push('Stored certificate failed PES verification: '+check.blockers.map(x=>x.code).join(', '));
    } else errors.push('Release requires complete PES verification context');
  }
  if(!Array.isArray(contract.steps) || contract.steps.length!==STAGES.length ||
      contract.steps.some((step,index)=>step?.name!==STAGES[index]||step?.status!=='passed'||!hasText(step?.evidenceId)))
    errors.push('Required release stages must pass in order: '+STAGES.join(' → '));
  for(const component of ['database','api','frontend']) {
    const item=contract.components?.[component];
    if(!item||item.commitSha!==contract.commitSha) errors.push(component+' component must bind the certified SHA');
    if(!hasText(item?.rollbackInstructions))errors.push(component+' must have explicit rollback/recovery instructions');
  }
  if(!Array.isArray(contract.migrations)) errors.push('Migration manifest required (empty array allowed)');
  else for(const m of contract.migrations) {
    if(!hasText(m.id)||!hasText(m.recovery))errors.push('Every migration needs an ID and recovery strategy');
    if(m.destructive===true&&m.recoveryApproved!==true)errors.push('Destructive migration requires explicit recovery approval evidence');
  }
  if(!Array.isArray(contract.approvals))errors.push('Human release and production-enable approvals required');
  for(const type of APPROVALS) {
    const found=(Array.isArray(contract.approvals)?contract.approvals:[]).some(a=>a?.type===type&&a.status==='approved'&&
      a.actorType==='human'&&a.scopeId===contract.sliceId&&a.commitSha===contract.commitSha&&hasText(a.evidenceId));
    if(!found)errors.push('Missing matching human '+type+' approval evidence');
  }
  if(contract.productionVerification?.passed!==true||!hasText(contract.productionVerification?.evidenceId))
    errors.push('Production verification evidence required');
  return {ok:errors.length===0,evidenceComplete:errors.length===0,authorized:false,
    requiresIndependentHumanVerification:true,errors,
    message:errors.length?'Release contract blocked; no deployment performed':'Release evidence is structurally complete but independently verified human authorization is still required; no deployment performed'};
}
export function validateRollbackContract({rollback,releases}) {
  const errors=[];
  if(!rollback||typeof rollback!=='object')return {ok:false,errors:['Rollback contract required']};
  const source=(Array.isArray(releases?.records)?releases.records:[]).find(x=>x.id===rollback.releaseId&&x.status==='released');
  if(!source) errors.push('Rollback must reference an existing recorded released contract');
  if(!hasText(rollback.id)||!hasText(rollback.reason)||!hasText(rollback.initiatedBy))
    errors.push('Rollback ID, reason and initiating human required');
  if(rollback.actorType!=='human')errors.push('Human rollback initiator required');
  if(rollback.commitSha!==source?.commitSha)errors.push('Rollback SHA must match original release');
  for(const component of ['database','api','frontend']){
    const step=rollback.components?.[component];
    if(!step||!['restored','forward-recovered'].includes(step.status)||!hasText(step.evidenceId))
      errors.push(component+' requires confirmed restoration or forward recovery evidence');
  }
  if(rollback.smokeTest?.passed!==true||!hasText(rollback.smokeTest?.evidenceId))
    errors.push('Post-recovery smoke test evidence required');
  return {ok:errors.length===0,evidenceComplete:errors.length===0,authorized:false,
    requiresIndependentHumanVerification:true,errors,
    message:errors.length?'Rollback contract incomplete; no deployment performed':'Rollback evidence is structurally complete; independent operational verification required, no deployment performed'};
}
