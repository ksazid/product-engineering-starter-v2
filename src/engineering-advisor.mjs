import { classifyChangedPaths } from './security-review.mjs';
export function adviseEngineering({config, plan=null, graph, runs, current, paths=[]}) {
  const count=plan?.requirements?.length??0, slices=plan?.slices?.length??0;
  const attempts=(runs?.runs??[]).flatMap(r=>r.attempts??[]).filter(a=>['revert','failed','crashed'].includes(a.decision)||['failed','reverted','recovered-reverted','crashed'].includes(a.status)).length;
  const risk=current?.activeSlice?.riskLevel??null;
  const security=classifyChangedPaths(paths);
  const rec=[];
  if(config.mode==='lite'&&(count>=40||slices>=8)) rec.push({capability:'standard-mode',reason:'Scale (at least 40 requirements or 8 slices) justifies review of governance budget'});
  if(attempts>=3||risk==='high') rec.push({capability:'maker-checker',reason:'Repeated failed attempts or high risk justify an independent reviewer'});
  if(attempts>=3) rec.push({capability:'worktrees',reason:'Isolate repeated reversible repair attempts'});
  if(security.reviewRequired||risk==='high') rec.push({capability:'targeted-security',reason:'Sensitive paths or high-risk slice require focused review'});
  if(count>=150 && (graph?.nodes?.length??0)>=120) rec.push({capability:'retrieval-review',reason:'Scale warrants evaluating context retrieval performance'});
  return {mode:config.mode,requirements:count,slices,failedAttempts:attempts,recommendations:rec,
    guidance:rec.length?'Review recommendations and budgets with a human':'Keep current mode; no evidence-based change recommended',
    approvalGranted:false,configurationChanged:false};
}
export function planDeliveryGraph({config,slice=null,paths=[],requestedSpecialists=[],reviewCycles=1}) {
  const risk=classifyChangedPaths(paths);
  const triggers=[];
  if(slice?.riskLevel==='high') triggers.push('high-risk');
  if(slice?.crossModule) triggers.push('cross-module');
  if(slice?.securitySensitive||risk.reviewRequired) triggers.push('security-sensitive');
  if((slice?.repeatedFailureCount??0)>=2)triggers.push('repeated-failure');
  if(['certification','certified','release-pending'].includes(slice?.state))triggers.push('release-candidate');
  const mode=config.mode, budget=config.budgets;
  const limits=mode==='enterprise'?{specialists:3,cycles:2}:mode==='standard'?{specialists:1,cycles:1}:{specialists:0,cycles:0};
  const known=new Set(['researcher','architect','security','data','builder']);
  const blockers=[];
  if(!['lite','standard','enterprise'].includes(mode))blockers.push('invalid-mode');
  if(!slice?.id)blockers.push('no-active-slice');
  if(mode==='lite')blockers.push('lite-mode');
  if(!triggers.length)blockers.push('no-reviewed-risk-trigger');
  if(!Array.isArray(requestedSpecialists)||requestedSpecialists.some(s=>!known.has(s))||new Set(requestedSpecialists).size!==requestedSpecialists.length)blockers.push('invalid-specialists');
  else if(requestedSpecialists.length>limits.specialists||requestedSpecialists.length>budget.maxSubAgents)blockers.push('specialist-budget');
  if(!Number.isInteger(reviewCycles)||reviewCycles<1||reviewCycles>limits.cycles||reviewCycles>budget.maxRetries+1)blockers.push('review-cycle-budget');
  const stages=mode==='enterprise'?['router','selected specialists','integrator','deterministic checks','independent reviewer','human checkpoint']:
    mode==='standard'?['router','implementer','deterministic checks','reviewer','human checkpoint']:['single implementer','deterministic checks','human checkpoint'];
  return {mode, sliceId:slice?.id??null,triggers:[...new Set(triggers)],stages,limits,requestedSpecialists,reviewCycles,
    eligible:blockers.length===0,blockers,parallelExecution:false,requiresHumanApproval:true,
    requiresMeasuredMultiAgentAssessment:requestedSpecialists.length>0,approvalGranted:false,executionStarted:false};
}
