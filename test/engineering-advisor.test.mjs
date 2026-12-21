import test from 'node:test';
import assert from 'node:assert/strict';
import {adviseEngineering,planDeliveryGraph} from '../src/engineering-advisor.mjs';
const config=(mode='lite',maxSubAgents=0)=>({mode,budgets:{maxSubAgents,maxRetries:2,maxConcurrentWorkers:1}});
test('advisor recommends upgrades only on evidence, never changes configuration',()=>{
  assert.equal(adviseEngineering({config:config()}).recommendations.length,0);
  const result=adviseEngineering({config:config(),plan:{requirements:Array(40),slices:Array(8)},current:{activeSlice:{riskLevel:'high'}},paths:['src/auth/login.cs']});
  assert.deepEqual(result.recommendations.map(x=>x.capability),['standard-mode','maker-checker','targeted-security']);
  assert.equal(result.configurationChanged,false);
  assert.equal(result.approvalGranted,false);
});
test('delivery graph remains disabled in Lite and without risk trigger',()=>{
  const slice={id:'VS-1',riskLevel:'high'};
  assert.ok(planDeliveryGraph({config:config(),slice}).blockers.includes('lite-mode'));
  assert.ok(planDeliveryGraph({config:config('standard',1),slice:{id:'VS-1',riskLevel:'low'}}).blockers.includes('no-reviewed-risk-trigger'));
});
test('risk-triggered Standard/Enterprise topology respects caps and cannot execute',()=>{
  const slice={id:'VS-1',riskLevel:'high'};
  const result=planDeliveryGraph({config:config('standard',1),slice,requestedSpecialists:['security']});
  assert.equal(result.eligible,true);assert.equal(result.executionStarted,false);assert.equal(result.parallelExecution,false);
  assert.equal(result.requiresHumanApproval,true);assert.equal(result.requiresMeasuredMultiAgentAssessment,true);
  assert.ok(planDeliveryGraph({config:config('standard',1),slice,requestedSpecialists:['security','data']}).blockers.includes('specialist-budget'));
  assert.ok(planDeliveryGraph({config:config('enterprise',3),slice,reviewCycles:3}).blockers.includes('review-cycle-budget'));
});
