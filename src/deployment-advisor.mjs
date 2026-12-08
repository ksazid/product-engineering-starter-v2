const STAGES = new Set(['prototype','pilot','production']);
const MODES = new Set(['advisor-recommended','single-provider','split']);
const FRONT = new Set(['nextjs','static','spa']);
const BACK = new Set(['aspnet-container','container','none']);
const DBS = new Set(['postgresql','none']);
const APPS = ['cloudflare','netlify','render','vercel'];
const DATABASES = ['neon','render-postgres','supabase','provider-managed-postgres'];
const RELEASE_FLAGS = ['sameCertifiedSha','apiFirst','requireApiHealthCheck','requireEndToEndSmokeTest','requireRollbackPlan'];

export function validateDeploymentProfile(profile) {
  const errors = [];
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) return ['Deployment profile must be an object'];
  for (const [name, allowed] of [['stage',STAGES],['deploymentMode',MODES],['frontend',FRONT],['backend',BACK],['database',DBS]])
    if (!allowed.has(profile[name])) errors.push('Invalid or missing '+name);
  if (!Number.isFinite(profile.monthlyBudgetUsd) || profile.monthlyBudgetUsd < 0)
    errors.push('monthlyBudgetUsd must be a non-negative number');
  if (typeof profile.approvedSelection !== 'boolean') errors.push('approvedSelection must be boolean');
  if (profile.approvedSelection) {
    // A boolean in a profile is not itself evidence of human approval.
    if (profile.deploymentMode === 'advisor-recommended') errors.push('An approved selection must name an explicit deployment mode');
    if (profile.deploymentMode === 'single-provider' && !APPS.includes(profile.singleProvider))
      errors.push('Approved single-provider selection must name a supported provider');
    if (profile.deploymentMode === 'split') {
      if (!profile.splitProviders || !['frontend','api'].every(k => APPS.includes(profile.splitProviders[k])) ||
          !DATABASES.includes(profile.splitProviders.database))
        errors.push('Approved split selection must name supported frontend, API and database providers');
    }
  }
  for (const name of RELEASE_FLAGS) if (profile.releasePolicy?.[name] !== true)
    errors.push('Release policy requires '+name+'=true');
  if (profile.databaseRequirements?.dataResidencyRequired && !Array.isArray(profile.regionRequirements))
    errors.push('regionRequirements must be supplied when residency is required');
  return errors;
}

function rank(values) {
  return values.sort((a,b)=>b.score-a.score || a.provider.localeCompare(b.provider));
}
export function adviseDeployment(profile) {
  const errors=validateDeploymentProfile(profile);
  if (errors.length) return { ok:false, errors, recommendations:[], nonProvisioning:true };
  const apps=APPS.map(provider=>({provider,score:0,reasons:[]}));
  const dbs=DATABASES.map(provider=>({provider,score:0,reasons:[]}));
  const add=(arr,provider,score,reason)=>{
    const x=arr.find(x=>x.provider===provider);
    x.score+=score;x.reasons.push(reason);
  };
  if (profile.frontend==='nextjs') {
    add(apps,'vercel',5,'Framework alignment for Next.js deployment');
    add(apps,'netlify',2,'Supports Next.js with runtime compatibility review');
  } else {
    add(apps,'cloudflare',4,'Static and edge asset delivery');
    add(apps,'netlify',3,'Static site deployment and previews');
  }
  if (['aspnet-container','container'].includes(profile.backend))
    add(apps,'render',6,'Container-based API and worker hosting');
  if (profile.previewDeploymentsRequired) {
    add(apps,'vercel',2,'Pull-request previews');
    add(apps,'netlify',2,'Preview deployments');
  }
  if (profile.backgroundJobsRequired) add(apps,'render',3,'Background worker capabilities');
  if (profile.edgeExecutionRequired) add(apps,'cloudflare',4,'Edge execution consideration');
  if (profile.database==='postgresql') {
    for(const [p,points] of [['neon',4],['supabase',3],['render-postgres',3],['provider-managed-postgres',1]])
      add(dbs,p,points,'PostgreSQL candidate; verify region, backups and current terms');
  }
  if (profile.databaseRequirements?.connectionPooling) {
    add(dbs,'neon',1,'Connection-pooling compatibility to confirm');
    add(dbs,'supabase',1,'Connection-pooling compatibility to confirm');
  }
  if (profile.databaseRequirements?.sameProviderPreferred)
    add(dbs,'render-postgres',2,'Same-provider operations when API is on Render');
  const appRanking=rank(apps), databaseRanking=rank(dbs);
  const preferredFrontend=appRanking.find(x=>['vercel','cloudflare','netlify'].includes(x.provider));
  const preferredApi=profile.backend==='none' ? preferredFrontend : appRanking.find(x=>x.provider==='render');
  const preferredDatabase=profile.database==='none'?null:databaseRanking[0];
  const split={
    mode:'split', score:(preferredFrontend?.score??0)+(preferredApi?.score??0)+(preferredDatabase?.score??0)-3,
    selection:{frontend:preferredFrontend?.provider??null,api:preferredApi?.provider??null,database:preferredDatabase?.provider??null},
    caveats:['Cross-provider egress, regional latency, CORS, secrets and coordinated rollback require independent review']
  };
  const single={
    mode:'single-provider',score:Math.max(...appRanking.map(x=>x.score)) - 2,
    selection:{provider:appRanking[0].provider,database:profile.database==='none'?null:'provider-managed-postgres'},
    caveats:['Check that this provider supports the required API and managed database; no compatibility is guaranteed']
  };
  const recommendations=[single,split].sort((a,b)=>b.score-a.score || a.mode.localeCompare(b.mode));
  return {
    ok:true,nonProvisioning:true,selectedMode:profile.deploymentMode,
    selectionRecorded:Boolean(profile.approvedSelection),
    selectionRequiresIndependentHumanEvidence:true,
    applications:appRanking,databases:databaseRanking,recommendations,
    requiredChecks:['Current official pricing and commercial terms','Regional residency and backup/PITR support',
      'CPU, concurrency, storage and egress quotas','Health checks and recovery drills',
      'Cross-service identity, secrets and CORS','Same certified SHA across deployed components'],
    releaseOrder:['database-migrations','api-deploy','api-health-check','frontend-deploy','end-to-end-smoke-test','human-production-approval'],
    warning:'Fit scores are heuristics, not live price quotes, provider availability confirmation or deployment permission.'
  };
}
