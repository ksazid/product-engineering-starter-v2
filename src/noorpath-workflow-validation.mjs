import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import {
  PRD_HEADINGS,TRD_HEADINGS,validateProductDocuments,buildProposedPlan,validateProposedPlan,
  activateProposedSlice,transitionActiveSlice
} from './product-delivery.mjs';
import { describeNoorPathPackage } from '../test/fixtures/noorpath-package.mjs';
import { createRatchetRun,beginAttempt,attachArtifact,evaluateAttempt,finalizeAttempt,toGraphUpdate } from './ratchet-engine.mjs';
import { appendGraphUpdate } from './graph-memory.mjs';
import { buildRankedContext } from './context-engine.mjs';
import {
  buildCertificationCandidate,verifyCertificationCandidate,
  finalizeCertification,verifyCertifiedBundle,JsonCertificationStore
} from './certification-engine.mjs';
import { validateReleaseContract } from './release-controls.mjs';
import { buildDashboardData } from './dashboard-model.mjs';

const read = file => JSON.parse(fs.readFileSync(path.resolve(file),'utf8'));
const DOC_DATE='2026-12-08T21:00:00.000Z';
const EXACT_SHA = 'a'.repeat(40);
const OBJ='OBJ-NOORPATH-DISCLOSURE';
const SLICE='VS-CAT-001';
function doc(headings, content={}) {
  return '# NoorPath package disclosure: isolated CI scenario\n\nStatus: Approved\n\n'+
    '> SYNTHETIC TEST APPROVAL. Not an approval from the NoorPath project owner or production team.\n\n'+
    headings.map(section=>'## '+section+'\n\n'+
      (content[section]??(section==='open decisions'?'None':'Reviewed CI scenario: '+section))+'\n').join('\n');
}
function sampleDocs() {
  const prd=doc(PRD_HEADINGS,{
    'product objective':'Prove that a customer can inspect a package without mistaking provisional details for confirmed travel fulfilment.',
    'target users':'Prospective Umrah travellers and their family organisers.',
    'user roles':'Unauthenticated customer viewing public package information.',
    'core journeys':'Inspect inclusions, exclusions, operator identity and instalment amounts before booking.',
    'functional requirements':'- REQ-CAT-001: Show inclusions, exclusions, operator and price with provisional flags.\n- REQ-CAT-002: Show the remaining balance separately from the first instalment.',
    'business rules':'No card payment, funds transfer, document upload or confirmed booking occurs in this scenario.',
    'out of scope':'Production booking, payment processing, passports, visas, inventory and real operator access.',
    'release scope':'Read-only disclosure formatter and deterministic validation checks only.'
  });
  const trd=doc(TRD_HEADINGS,{
    'architecture':'Isolated pure read-only formatter with no network or data writes. Maps REQ-CAT-001 and REQ-CAT-002.',
    'technology stack':'Node.js 24 and its built-in test runner for PES CI.',
    'modules and data ownership':'Test fixture owns synthetic inputs only; NoorPath production modules and PostgreSQL are untouched. REQ-CAT-001 and REQ-CAT-002.',
    'authentication':'Public read-only test scenario; no real user authentication.',
    'authorization':'Cannot access personal or operator data.',
    'persistence and migrations':'No persistence or schema changes.',
    'external integrations':'No providers or network calls.',
    'deployment':'No deployment allowed from this test.',
    'observability':'CI result and deterministic evidence only.',
    'security':'No sensitive personal data, credentials, uploads or bookings.',
    'testing strategy':'Deterministic positive and negative checks on the sample package formatter.'
  });
  return {prd,trd};
}

function appEvidence() {
  const input={operator:'Example operator',totalInr:145000,firstInstalmentInr:25000,
    inclusions:['Hotel','Transfers'],exclusions:['Optional travel insurance'],provisional:['Flights pending confirmation']};
  const checks=[
    ()=>assert.equal(describeNoorPathPackage(input).operator,'Example operator'),
    ()=>assert.deepEqual(describeNoorPathPackage(input).exclusions,['Optional travel insurance']),
    ()=>assert.equal(describeNoorPathPackage(input).balanceInr,120000),
    ()=>assert.equal(describeNoorPathPackage(input).confirmed,false),
    ()=>assert.match(describeNoorPathPackage(input).label,/provisional/i),
    ()=>assert.throws(()=>describeNoorPathPackage({...input,operator:''}),/Operator identity/),
    ()=>assert.throws(()=>describeNoorPathPackage({...input,firstInstalmentInr:160000}),/within total/)
  ];
  for (const check of checks) check();
  return {checksPassed:checks.length,checksTotal:checks.length,score:checks.length/checks.length};
}

function humanFlag(type){
  // Synthetic actorType only: never treated as actual owner authorization.
  return {type,status:'approved',actorType:'human',scopeId:SLICE,
    recordedAt:DOC_DATE,evidenceId:'SIMULATED-EVIDENCE-'+type};
}
function transition(slice,to,policies,graph,context,evidenceIds,approvals) {
  const outcome=transitionActiveSlice(slice,to,{approvals,context,evidenceIds,changedPaths:[]},
    policies.governance,policies.gates,graph,policies.config.authority);
  assert.equal(outcome.result.allowed,true,
    'Isolated CI transition to '+to+' unexpectedly blocked: '+outcome.result.blockers.map(x=>x.code).join(','));
  return outcome;
}

export function runNoorPathPilotScenario() {
  const policies={
    governance:read('delivery/governance.json'),gates:read('delivery/gates.json'),
    certification:read('delivery/certification-policy.json'),config:read('.engineering/pes-v2.json')
  };
  const {prd,trd}=sampleDocs();
  const intake=validateProductDocuments(prd,trd);
  assert.equal(intake.approved,true,intake.errors.join(','));
  assert.equal(intake.warnings.length,0);
  const plan=buildProposedPlan(intake);
  assert.equal(validateProposedPlan(plan).ok,true);
  assert.deepEqual(plan.slices.map(s=>s.id),['VS-CAT-001','VS-CAT-002']);
  assert.ok(plan.slices.every(s=>s.state==='proposed' && s.approvals.length===0));
  let graph={schemaVersion:1,version:2,revision:0,
    nodes:[{id:OBJ,type:'Objective',status:'verified',title:'NoorPath read-only package disclosure CI simulation'}],
    edges:[],events:[]};
  let slice=activateProposedSlice(plan,SLICE,OBJ,'low',graph,{activeSlice:null});
  const premature=transitionActiveSlice(slice,'ready-for-implementation',{},
    policies.governance,policies.gates,graph,policies.config.authority);
  assert.equal(premature.result.allowed,false);
  assert.ok(premature.result.blockers.some(x=>x.code==='invalid-lifecycle-transition'));

  const checks=appEvidence();
  let ratchet=createRatchetRun({
    id:'RUN-NOOR-CI',objectiveId:OBJ,baselineScore:0.5,
    evaluator:{id:'EVAL-NOOR',type:'deterministic',metric:'fraction passing disclosure assertions',
      direction:'higher',rubricId:'RUBRIC-NOOR-CI',minEvidenceItems:1},
    budget:policies.config.budgets,maxAttempts:3,startedAt:DOC_DATE
  });
  ratchet=beginAttempt(ratchet,{id:'ATT-NOOR-FAILED',hypothesis:'A weaker candidate does not improve the test rubric',
    checkpointBefore:'fixture-before',startedAt:DOC_DATE});
  const failed=evaluateAttempt(ratchet,'ATT-NOOR-FAILED',{
    id:'EVAL-ATT-FAILED',rubricId:'RUBRIC-NOOR-CI',score:0.4,
    evidence:[{source:'synthetic-negative-control'}],evaluatedAt:DOC_DATE
  });
  assert.equal(failed.result.decision,'revert');
  ratchet=finalizeAttempt(failed.run,'ATT-NOOR-FAILED',{endedAt:DOC_DATE});
  ratchet=beginAttempt(ratchet,{id:'ATT-NOOR-KEPT',hypothesis:'The read-only disclosure formatter passes all declared checks',
    checkpointBefore:'fixture-before',startedAt:DOC_DATE});
  ratchet=attachArtifact(ratchet,'ATT-NOOR-KEPT',{
    id:'ART-NOOR-CAT',version:1,path:'test/fixtures/noorpath-package.mjs',
    digest:'fixture-source-verified-by-ci'
  });
  const evaluation=evaluateAttempt(ratchet,'ATT-NOOR-KEPT',{
    id:'EVAL-NOOR-CAT',rubricId:'RUBRIC-NOOR-CI',score:checks.score,
    evidence:[{source:'node-test-runner',checksPassed:checks.checksPassed}],evaluatedAt:DOC_DATE
  });
  assert.equal(evaluation.result.decision,'keep');
  ratchet=finalizeAttempt(evaluation.run,'ATT-NOOR-KEPT',{
    checkpointAfter:'fixture-verified',endedAt:DOC_DATE
  });
  assert.deepEqual(ratchet.attempts.map(x=>x.status),['reverted','kept']);
  const update=toGraphUpdate(ratchet,'ATT-NOOR-KEPT');
  update.nodes.push({id:'EVID-NOOR-01',type:'Evidence',status:'verified',
    summary:'Seven deterministic disclosure assertions passed in the isolated CI scenario'});
  update.edges.push(
    {id:'EDGE-ART-NOOR-ABOUT',type:'ABOUT',from:'ART-NOOR-CAT',to:OBJ},
    {id:'EDGE-EVAL-NOOR-ABOUT',type:'ABOUT',from:'EVAL-NOOR-CAT',to:OBJ},
    {id:'EDGE-EVID-NOOR-ABOUT',type:'ABOUT',from:'EVID-NOOR-01',to:OBJ}
  );
  graph=appendGraphUpdate(graph,update,{
    eventId:'GM-NOOR-CI-0001',actorId:'integration-test-simulator',
    reason:'Capture isolated test evidence; no real product approvals',recordedAt:DOC_DATE
  }).state;
  const {unchangedFrom,...context}=buildRankedContext(graph,[OBJ],policies.config.context);
  assert.equal(context.graphRevision,graph.revision);
  assert.ok(context.contextHash);
  assert.deepEqual(context.contradictions,[]);
  const scope=humanFlag('scope'),policy=humanFlag('policy');
  const implementation={...humanFlag('implementation'),actorType:'system'};
  const approvals=[scope,policy,implementation];
  const evidenceIds=['EVID-NOOR-01'];
  let outcome=transition(slice,'discovery',policies,graph,context,evidenceIds,approvals);
  slice=outcome.activeSlice;
  outcome=transition(slice,'decision-pending',policies,graph,context,evidenceIds,approvals);
  slice=outcome.activeSlice;
  const noApproval=transitionActiveSlice(slice,'approved',{approvals:[]},
    policies.governance,policies.gates,graph,policies.config.authority);
  assert.equal(noApproval.result.allowed,false);
  outcome=transition(slice,'approved',policies,graph,context,evidenceIds,approvals);
  slice={...outcome.activeSlice,implementationPermission:'contracts-only'};
  outcome=transition(slice,'ready-for-implementation',policies,graph,context,evidenceIds,approvals);
  slice={...outcome.activeSlice,implementationPermission:'runtime-disabled'};
  outcome=transition(slice,'implementing',policies,graph,context,evidenceIds,approvals);
  slice={...outcome.activeSlice,implementationPermission:'runtime-enabled'};
  outcome=transition(slice,'testing',policies,graph,context,evidenceIds,approvals);
  slice=outcome.activeSlice;
  const stale={...context,graphRevision:graph.revision+1};
  const staleBlocked=transitionActiveSlice(slice,'certification',
    {approvals,context:stale,evidenceIds},policies.governance,policies.gates,graph,policies.config.authority);
  assert.equal(staleBlocked.result.allowed,false);
  assert.ok(staleBlocked.result.blockers.some(x=>x.code==='stale-context'));
  const certGate=transition(slice,'certification',policies,graph,context,evidenceIds,approvals);
  slice=certGate.activeSlice;

  const candidate=buildCertificationCandidate({
    bundleId:'CERT-NOOR-CI',slice,commitSha:EXACT_SHA,graph,context,
    gateResult:certGate.result,approvals,artifactIds:['ART-NOOR-CAT'],
    evidenceIds,evaluationIds:['EVAL-NOOR-CAT'],unresolvedRisks:[],
    governance:policies.governance,policy:policies.certification,
    authority:policies.config.authority,createdAt:DOC_DATE
  });
  const badSha=verifyCertificationCandidate(candidate,{
    graph,context,gateResult:certGate.result,governance:policies.governance,
    policy:policies.certification,authority:policies.config.authority,
    currentCommitSha:'b'.repeat(40)
  });
  assert.equal(badSha.ok,false);
  const finalApproval={...humanFlag('certification'),commitSha:EXACT_SHA,
    candidateHash:candidate.candidateHash,approvedAt:DOC_DATE};
  assert.throws(()=>finalizeCertification(candidate,{...finalApproval,actorType:'agent'},{
    graph,governance:policies.governance,policy:policies.certification,
    authority:policies.config.authority,currentCommitSha:EXACT_SHA
  }),/must be human/);
  const certified=finalizeCertification(candidate,finalApproval,{
    graph,governance:policies.governance,policy:policies.certification,
    authority:policies.config.authority,currentCommitSha:EXACT_SHA,certifiedAt:DOC_DATE
  });
  assert.equal(verifyCertifiedBundle(certified,{
    graph,governance:policies.governance,policy:policies.certification,
    authority:policies.config.authority,currentCommitSha:EXACT_SHA
  }).ok,true);
  const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'pes-noor-ci-'));
  let certifiedStore;
  try{
    const store=new JsonCertificationStore(path.join(temporary,'certifications.json'));
    store.append(certified);
    certifiedStore=store.loadAll();
    assert.equal(certifiedStore.records.length,1);
  }finally{fs.rmSync(temporary,{recursive:true,force:true});}
  const withCertApprovals=[...approvals,finalApproval];
  outcome=transition(slice,'certified',policies,graph,context,evidenceIds,withCertApprovals);
  slice=outcome.activeSlice;
  outcome=transition(slice,'release-pending',policies,graph,context,evidenceIds,withCertApprovals);
  slice=outcome.activeSlice;
  const simulatedReleaseApproval=[
    {type:'release',status:'approved',actorType:'human',scopeId:SLICE,
      commitSha:EXACT_SHA,evidenceId:'SIMULATED-REL-APPROVAL'},
    {type:'production-enable',status:'approved',actorType:'human',scopeId:SLICE,
      commitSha:EXACT_SHA,evidenceId:'SIMULATED-PROD-APPROVAL'}
  ];
  const completeContract={
    id:'REL-NOOR-CI',sliceId:SLICE,certificationBundleId:certified.bundleId,
    commitSha:EXACT_SHA,
    steps:['database','api','frontend','smoke-test'].map(name=>({
      name,status:'passed',evidenceId:'SIMULATED-'+name
    })),
    components:Object.fromEntries(['database','api','frontend'].map(name=>[name,{
      commitSha:EXACT_SHA,rollbackInstructions:'SIMULATED-restore '+name
    }])),
    migrations:[],approvals:simulatedReleaseApproval,
    productionVerification:{passed:true,evidenceId:'SIMULATED-PROD-VERIFICATION'}
  };
  const report=validateReleaseContract({
    contract:completeContract,certifications:certifiedStore,graph,
    governance:policies.governance,certificationPolicy:policies.certification,
    authority:policies.config.authority
  });
  assert.equal(report.ok,true,report.errors.join(','));
  assert.equal(report.authorized,false,'CI cannot grant real release authorization');
  assert.equal(report.requiresIndependentHumanVerification,true);
  const rejectedRelease=validateReleaseContract({
    contract:{...completeContract,approvals:[]},certifications:certifiedStore,
    graph,governance:policies.governance,certificationPolicy:policies.certification,
    authority:policies.config.authority
  });
  assert.equal(rejectedRelease.ok,false);
  assert.equal(rejectedRelease.authorized,false);
  const dashboard=buildDashboardData({
    plan,current:{activeSlice:{...slice,approvals:withCertApprovals}},
    governance:policies.governance,gates:policies.gates,graph,
    certifications:certifiedStore,ratchetRuns:{schemaVersion:1,runs:[ratchet]},
    config:policies.config
  },{generatedAt:DOC_DATE});
  assert.equal(dashboard.summary.trackedSlices,2);
  assert.equal(dashboard.summary.activeSlices,1);
  assert.equal(dashboard.summary.storedCertifications,1);
  assert.equal(dashboard.summary.failedAttempts,1);
  assert.equal(dashboard.active.state,'release-pending');
  assert.ok(!JSON.stringify(dashboard).includes('SIMULATED-REL-APPROVAL'));
  return {
    scenario:'NoorPath public-package disclosure',
    source:'ksazid/NoorPath README; requirements condensed into ISOLATED TEST FIXTURE',
    realNoorPathPipelineValidated:false,
    simulatedApprovalsOnly:true,
    realProductionReleaseAuthorized:false,
    testResult:'pass',
    requirements:intake.requirements.length,
    proposedSlices:plan.slices.length,
    exercisedSlice:SLICE,
    disclosureAssertions:checks.checksPassed,
    ratchetAttempts:ratchet.attempts.map(a=>a.status),
    graphRevision:graph.revision,
    certifiedBundleInTemporaryStore:certifiedStore.records.length,
    dashboardSlices:dashboard.summary.trackedSlices,
    finalLifecycleState:slice.state,
    releaseContractStructurallyComplete:report.evidenceComplete,
    releaseAuthorized:report.authorized,
    blockedCases:['premature-lifecycle','missing-human-scope-flag','stale-context',
      'wrong-exact-SHA','agent-final-certification','missing-release-approval']
  };
}
