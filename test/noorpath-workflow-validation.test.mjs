import test from 'node:test';
import assert from 'node:assert/strict';
import {runNoorPathPilotScenario} from '../src/noorpath-workflow-validation.mjs';

test('NoorPath source-grounded reference scenario: intake through release readiness, no real authorization',()=>{
  const result=runNoorPathPilotScenario();
  assert.equal(result.testResult,'pass');
  assert.equal(result.disclosureAssertions,7);
  assert.equal(result.finalLifecycleState,'release-pending');
  assert.equal(result.releaseContractStructurallyComplete,true);
  assert.equal(result.releaseAuthorized,false);
  assert.equal(result.simulatedApprovalsOnly,true);
  assert.equal(result.realNoorPathPipelineValidated,false);
});
