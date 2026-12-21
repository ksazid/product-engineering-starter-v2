import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { approvalHash, loadApprovalVerifier, transitionApprovalSubject, verifyCertificationApproval } from '../src/approval-ledger.mjs';
import { verifyCertifiedBundle } from '../src/certification-engine.mjs';
import { verifyReleaseAuthorization } from '../src/release-authorization.mjs';
import { validateReleaseContract, validateRollbackContract } from '../src/release-controls.mjs';
import {
  validateProductDocuments, buildProposedPlan, validateProposedPlan,
  roadmapMarkdown, activateProposedSlice, transitionActiveSlice
} from '../src/product-delivery.mjs';

const root = process.cwd();
const [area, operation, ...args] = process.argv.slice(2);
const read = file => fs.readFileSync(path.resolve(root, file), 'utf8');
const readJson = file => JSON.parse(read(file));
const exists = file => fs.existsSync(path.join(root, file));
const has = flag => args.includes(flag);
const value = key => { const i = args.indexOf(key); return i >= 0 ? args[i + 1] : null; };
const print = data => console.log(JSON.stringify(data, null, 2));
const fail = message => { console.error(message); process.exitCode = 1; };
function atomicWrite(file, content) {
  const absolute = path.join(root, file);
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
  const temp = absolute + '.tmp-' + process.pid;
  try {
    fs.writeFileSync(temp, content);
    fs.renameSync(temp, absolute);
  } finally { if (fs.existsSync(temp)) fs.unlinkSync(temp); }
}
function intake() {
  const result = validateProductDocuments(read('product/PRD.md'), read('product/TRD.md'));
  return result;
}
function currentPlan() {
  if (!exists('planning/plan.json')) throw new Error('No plan: run npm run planning:generate after approving PRD and TRD');
  const plan = readJson('planning/plan.json');
  const result = validateProposedPlan(plan);
  if (!result.ok) throw new Error(result.errors.join('\n'));
  const check = intake();
  if (!check.approved) throw new Error('Source PRD/TRD is no longer approved or valid: ' + check.errors.join('; '));
  if (check.sourceHashes.prd !== plan.sourceHashes.prd || check.sourceHashes.trd !== plan.sourceHashes.trd) throw new Error('Plan is stale: PRD/TRD changed. Regenerate and review the plan.');
  if (JSON.stringify(plan) !== JSON.stringify(buildProposedPlan(check))) throw new Error('Proposed plan does not match approved source documents. Regenerate and review the plan.');
  return plan;
}

try {
  if (area === 'intake') {
    const result = intake();
    print(result);
    if (!result.approved) process.exitCode = 1;
  } else if (area === 'planning' && operation === 'generate') {
    const result = intake();
    if (!result.approved) throw new Error('Intake blocked:\n' + result.errors.join('\n'));
    const plan = buildProposedPlan(result);
    const serialized = JSON.stringify(plan, null, 2) + '\n';
    if (exists('planning/plan.json') && readJson('planning/plan.json').status !== 'proposed') {
      throw new Error('Existing plan is not a proposal; refusing to overwrite an approved or governed plan');
    }
    if (exists('planning/plan.json') && read('planning/plan.json') !== serialized && !has('--force')) {
      throw new Error('Plan differs from existing file. Review and pass --force to replace proposals (never approvals).');
    }
    atomicWrite('planning/plan.json', serialized);
    atomicWrite('planning/ROADMAP.md', roadmapMarkdown(plan) + '\n');
    print({ status: 'proposed', requirements: plan.requirements.length, milestones: plan.milestones.length, epics: plan.epics.length, slices: plan.slices.length, approvalGranted: false });
  } else if (area === 'planning' && operation === 'validate') {
    if (!exists('planning/plan.json')) {
      print({ status: 'not-generated', ok: true });
    } else {
      const plan = currentPlan();
      print({ ok: true, sourceHashes: plan.sourceHashes, proposedSlices: plan.slices.length });
    }
  } else if (area === 'slice' && operation === 'status') {
    print(readJson('delivery/current-slice.json'));
  } else if (area === 'slice' && operation === 'activate') {
    const id = args[0];
    const plan = currentPlan();
    const state = readJson('delivery/current-slice.json');
    const activeSlice = activateProposedSlice(plan, id, value('--objective'), value('--risk'), readJson('state/graph.json'), state);
    atomicWrite('delivery/current-slice.json', JSON.stringify({ activeSlice }, null, 2) + '\n');
    print({ activated: true, activeSlice, approved: false });
  } else if (area === 'slice' && operation === 'validate') {
    const plan = currentPlan();
    const active = readJson('delivery/current-slice.json').activeSlice;
    if (!active) throw new Error('No active slice');
    if (!plan.slices.some(s => s.id === active.id)) throw new Error('Active slice not found in source plan');
    const graph = readJson('state/graph.json');
    if (!graph.nodes.some(n => n.id === active.objectiveId && n.type === 'Objective')) throw new Error('Active slice objective missing from graph');
    print({ ok: true, sliceId: active.id, state: active.state });
  } else if (area === 'slice' && operation === 'transition') {
    const target = args[0];
    if (!target) throw new Error('Target lifecycle state required');
    const plan = currentPlan();
    const state = readJson('delivery/current-slice.json');
    if (!state.activeSlice || !plan.slices.some(s => s.id === state.activeSlice.id)) throw new Error('No valid active slice');
    const inputFile = value('--input');
    const input = inputFile ? readJson(inputFile) : {};
    const config = readJson('.engineering/pes-v2.json');
    const governanceModel=readJson('delivery/governance.json');
    const proposedPermission=input.implementationPermission??state.activeSlice.implementationPermission;
    if(!governanceModel.implementationPermissions.includes(proposedPermission))throw new Error('Invalid implementation permission');
    const permissionChanged=proposedPermission!==state.activeSlice.implementationPermission;
    if(permissionChanged && proposedPermission==='production-enabled' && target!=='released')throw new Error('Production permission requires release transition');
    const candidateSlice={...state.activeSlice,implementationPermission:proposedPermission};
    const outcome = transitionActiveSlice(
      candidateSlice, target, input, governanceModel,
      readJson('delivery/gates.json'), readJson('state/graph.json'), config.authority
    );
    if (outcome.result.allowed) {
      // Core evaluators remain usable in isolated simulations. Mutable CLI transitions
      // require independent verification wherever a human approval is required.
      const types = new Set(outcome.result.requiredApprovals);
      if (target === 'approved') types.add('scope');
      if (permissionChanged) types.add('policy');
      if (outcome.result.deliveryGraph.required && !outcome.result.deliveryGraph.blocking && outcome.result.deliveryGraph.status==='ready') types.add('delivery-graph');
      if (target === 'rolled-back') types.add('rollback');
      const finalStates = ['certified','release-pending','released','rolled-back'];
      if (types.size || finalStates.includes(target)) {
        const verifier=loadApprovalVerifier();
        const commitSha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
        const subjectHash=transitionApprovalSubject(plan,state.activeSlice,target,input);
        const verified=[];
        for (const type of types) {
          const approval=(input.approvals??[]).find(a=>verifier.verify(a,{type,scopeId:state.activeSlice.id,commitSha,subjectHash}));
          if(!approval) throw new Error('Independent transition approval missing for '+type);
          verified.push(approval);
        }
        if (['certified','release-pending','released'].includes(target)) {
          const graph=readJson('state/graph.json'),governance=readJson('delivery/governance.json'),policy=readJson(config.certification.policyFile),authority=config.authority;
          const bundleFile=value('--certificate');
          if (!bundleFile) throw new Error('Exact-SHA certificate required (--certificate)');
          const bundle=readJson(bundleFile);
          if(bundle.sliceId!==state.activeSlice.id || !verifyCertifiedBundle(bundle,{graph,governance,policy,authority,currentCommitSha:commitSha}).ok || !verifyCertificationApproval(bundle,verifier))
            throw new Error('Certificate or independent certification approval failed verification');
          if (target==='released') {
            const contractFile=value('--release-contract');
            if(!contractFile) throw new Error('Complete release evidence required (--release-contract)');
            const contract=readJson(contractFile);
            if(input.releaseContractHash!==approvalHash(contract))throw new Error('Release evidence hash does not match signed transition');
            const authorization=verifyReleaseAuthorization({contract,bundle,graph,governance,policy,authority,verifier,currentCommitSha:commitSha});
            const evidence=validateReleaseContract({contract,certifications:{records:[bundle]},graph,governance,certificationPolicy:policy,authority});
            if(!authorization.ok || !evidence.ok) throw new Error('Release approval or evidence verification failed');
            if(!readJson('delivery/releases.json').records.some(r=>r.id===contract.id&&r.status==='released'&&r.commitSha===commitSha&&r.contractHash===approvalHash(contract)&&r.evidenceApprovalVerified===true)) throw new Error('Record the verified release evidence first with release:record');
          }
        }
        if(target==='rolled-back'){
          const rollbackFile=value('--rollback-contract');
          if(!rollbackFile)throw new Error('Complete rollback evidence required (--rollback-contract)');
          // Bind exact rollback input into the independently approved transition.
          const rollback=readJson(rollbackFile);
          if(input.rollbackContractHash!== approvalHash(rollback))throw new Error('Rollback contract hash does not match signed transition');
          if(!validateRollbackContract({rollback,releases:readJson('delivery/releases.json')}).ok)throw new Error('Rollback evidence validation failed');
          if(!readJson('delivery/releases.json').records.some(r=>r.id===rollback.releaseId&&r.sliceId===state.activeSlice.id))throw new Error('Rollback belongs to another slice');
          if(!readJson('delivery/rollbacks.json').records.some(r=>r.id===rollback.id&&r.releaseId===rollback.releaseId&&r.sliceId===state.activeSlice.id&&r.contractHash===approvalHash(rollback)))throw new Error('Record verified recovery evidence with rollback:record first');
        }
        outcome.result.independentApprovalVerified=true;
        const previous=outcome.activeSlice.approvals??[];
        outcome.activeSlice.approvals=[...previous.filter(a=>!verified.some(v=>v.type===a.type)),...verified];
      }
    }
    print(outcome.result);
    if (!outcome.result.allowed) process.exitCode = 1;
    else atomicWrite('delivery/current-slice.json', JSON.stringify({ activeSlice: outcome.activeSlice }, null, 2) + '\n');
  } else {
    throw new Error('Usage: intake | planning generate [--force] | planning validate | slice status | slice activate VS-ACC-001 --objective OBJ-001 --risk low | slice validate | slice transition <state> --input gate-input.json');
  }
} catch (error) {
  fail('PES v2 product delivery: ' + error.message);
}
