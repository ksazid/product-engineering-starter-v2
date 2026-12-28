import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { routeJerryProduct, validateJerryProductConfig, validateJerryProductVerdict } from '../src/jerry-product.mjs';

const config = JSON.parse(fs.readFileSync('.engineering/pes-v2.json', 'utf8'));

test('Jerry Product is the only default department', () => {
  assert.equal(validateJerryProductConfig(config), true);
  assert.equal(config.jerryProduct.enabledByDefault, true);
  assert.equal(config.jerryProduct.department, 'product');
  assert.deepEqual(config.jerryProduct.excludedDepartments,
    ['marketing','sales','customer-success','finance','operations']);
  assert.equal(config.multiAgent.defaultEnabled, false);
  assert.equal(config.authority.agentMaySelfApprove, false);
});

test('routine slice stays Lite with one worker and no trigger modules', () => {
  const route = routeJerryProduct(config, { riskLevel: 'low' });
  assert.equal(route.mode, 'lite');
  assert.deepEqual(route.roles, ['jerry-product-router','single-worker']);
  assert.deepEqual(route.modules, []);
  assert.equal(route.approvalGranted, false);
  assert.equal(route.multiAgentEnabled, false);
});

test('risky truth-sensitive user-facing slice triggers elite team and modules', () => {
  const route = routeJerryProduct(config, {
    riskLevel: 'high', crossModule: true, truthSensitive: true,
    complex: true, superpowersOptIn: true, userFacing: true, staleKnowledge: true
  });
  assert.equal(route.mode, 'elite-triggered');
  assert.deepEqual(route.roles, ['architect','senior-engineer','independent-qa']);
  assert.deepEqual(route.modules,
    ['grill-spec','blast-radius','superpowers-tdd-debug','browser-qa','wiki-lint']);
  assert.equal(route.builderMaySignQa, false);
  assert.equal(route.maxRepairAttempts, 2);
  assert.equal(route.structuredVerdict, true);
  assert.ok(route.consumptionLedger.includes('spend'));
});

test('validation rejects other departments and weakened authority', () => {
  const wrongDepartment = structuredClone(config);
  wrongDepartment.jerryProduct.department = 'marketing';
  assert.throws(() => validateJerryProductConfig(wrongDepartment), /Only Jerry Product/);

  const weakened = structuredClone(config);
  weakened.jerryProduct.authority.agentMaySelfApprove = true;
  assert.throws(() => validateJerryProductConfig(weakened), /must not self-approve/);
});

test('docs state Product-only default and unchanged human authority', () => {
  const docs = fs.readFileSync('docs/JERRY-PRODUCT.md', 'utf8');
  const readme = fs.readFileSync('README.md', 'utf8');
  const agents = fs.readFileSync('AGENTS.md', 'utf8');
  for (const text of [docs, readme, agents]) assert.match(text, /Jerry Product/);
  assert.match(docs, /Marketing, Sales, Customer Success,\nFinance and Operations are not added/);
  assert.match(docs, /Multi-agent\nexecution remains off by default/);
});

test('Superpowers requires opt-in and modules are stage-assigned', () => {
  const route = routeJerryProduct(config, { complex: true });
  assert.deepEqual(route.modules, []);
  const optedIn = routeJerryProduct(config, { complex: true, superpowersOptIn: true, userFacing: true });
  assert.deepEqual(optedIn.moduleStages, [
    { module: 'superpowers-tdd-debug', stage: 'implementation' },
    { module: 'browser-qa', stage: 'independent-qa' }
  ]);
});

test('structured verdict and consumption ledger are enforced', () => {
  assert.equal(validateJerryProductVerdict({
    verdict: 'PASS', implemented: 'x', flow: 'x', changedFiles: [],
    independentQa: 'PASS', missingPartial: [], nextDecision: 'push approval',
    consumption: { elapsedMinutes: 1, toolCalls: 2, inputEstimate: 3, outputEstimate: 4, spend: 0 }
  }), true);
  assert.throws(() => validateJerryProductVerdict({ verdict: 'PASS' }), /requires string implemented/);
});

test('closed schema and canonical authority reject smuggled defaults', () => {
  const smuggled = structuredClone(config);
  smuggled.jerryProduct.marketing = { enabledByDefault: true };
  assert.throws(() => validateJerryProductConfig(smuggled), /schema is closed/);
  const extraModule = structuredClone(config);
  extraModule.jerryProduct.modules.extra = { defaultEnabled: true };
  assert.throws(() => validateJerryProductConfig(extraModule), /schema is closed/);
  const weakened = structuredClone(config);
  weakened.authority.agentMaySelfApprove = true;
  assert.throws(() => validateJerryProductConfig(weakened), /Canonical PES authority/);
  const noHuman = structuredClone(config);
  noHuman.authority.humanApprovalRequired = [];
  assert.throws(() => validateJerryProductConfig(noHuman), /Canonical human approval/);
});

test('verdict validator rejects invalid enum and field types', () => {
  const base = {
    verdict: 'PASS', implemented: 'x', flow: 'x', changedFiles: [],
    independentQa: 'PASS', missingPartial: [], nextDecision: 'push approval',
    consumption: { elapsedMinutes: 1, toolCalls: 2, inputEstimate: 3, outputEstimate: 4, spend: 0 }
  };
  assert.throws(() => validateJerryProductVerdict({ ...base, verdict: 'banana' }), /PASS, FAIL or PARTIAL/);
  assert.throws(() => validateJerryProductVerdict({ ...base, implemented: 123 }), /string implemented/);
  assert.throws(() => validateJerryProductVerdict({ ...base, changedFiles: 'x' }), /array changedFiles/);
});
