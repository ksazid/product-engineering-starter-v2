import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { routeEngineerTeam, validateEngineerTeamConfig, validateEngineerTeamVerdict } from '../src/engineer-team.mjs';

const config = JSON.parse(fs.readFileSync('.engineering/pes-v2.json', 'utf8'));

test('Engineer Team is the only default department', () => {
  assert.equal(validateEngineerTeamConfig(config), true);
  assert.equal(config.engineerTeam.enabledByDefault, true);
  assert.equal(config.engineerTeam.department, 'engineering');
  assert.deepEqual(config.engineerTeam.excludedDepartments,
    ['marketing','sales','customer-success','finance','operations']);
  assert.equal(config.multiAgent.defaultEnabled, false);
  assert.equal(config.authority.agentMaySelfApprove, false);
});

test('routine slice stays Lite with one worker and no trigger modules', () => {
  const route = routeEngineerTeam(config, { riskLevel: 'low' });
  assert.equal(route.mode, 'lite');
  assert.deepEqual(route.roles, ['engineer-team-router','single-worker']);
  assert.deepEqual(route.modules, []);
  assert.equal(route.approvalGranted, false);
  assert.equal(route.multiAgentEnabled, false);
});

test('risky truth-sensitive user-facing slice triggers elite team and modules', () => {
  const route = routeEngineerTeam(config, {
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
  wrongDepartment.engineerTeam.department = 'marketing';
  assert.throws(() => validateEngineerTeamConfig(wrongDepartment), /Only Engineer Team/);

  const weakened = structuredClone(config);
  weakened.engineerTeam.authority.agentMaySelfApprove = true;
  assert.throws(() => validateEngineerTeamConfig(weakened), /must not self-approve/);
});

test('docs state Product-only default and unchanged human authority', () => {
  const docs = fs.readFileSync('docs/ENGINEER-TEAM.md', 'utf8');
  const readme = fs.readFileSync('README.md', 'utf8');
  const agents = fs.readFileSync('AGENTS.md', 'utf8');
  for (const text of [docs, readme, agents]) assert.match(text, /Engineer Team/);
  assert.match(docs, /Marketing, Sales, Customer Success,\nFinance and Operations are not added/);
  assert.match(docs, /Multi-agent\nexecution remains off by default/);
});

test('Superpowers requires opt-in and modules are stage-assigned', () => {
  const route = routeEngineerTeam(config, { complex: true });
  assert.deepEqual(route.modules, []);
  const optedIn = routeEngineerTeam(config, { complex: true, superpowersOptIn: true, userFacing: true });
  assert.deepEqual(optedIn.moduleStages, [
    { module: 'superpowers-tdd-debug', stage: 'implementation' },
    { module: 'browser-qa', stage: 'independent-qa' }
  ]);
});

test('structured verdict and consumption ledger are enforced', () => {
  assert.equal(validateEngineerTeamVerdict({
    verdict: 'PASS', implemented: 'x', flow: 'x', changedFiles: [],
    independentQa: 'PASS', missingPartial: [], nextDecision: 'push approval',
    consumption: { elapsedMinutes: 1, toolCalls: 2, inputEstimate: 3, outputEstimate: 4, spend: 0 }
  }), true);
  assert.throws(() => validateEngineerTeamVerdict({ verdict: 'PASS' }), /requires string implemented/);
});

test('closed schema and canonical authority reject smuggled defaults', () => {
  const smuggled = structuredClone(config);
  smuggled.engineerTeam.marketing = { enabledByDefault: true };
  assert.throws(() => validateEngineerTeamConfig(smuggled), /schema is closed/);
  const extraModule = structuredClone(config);
  extraModule.engineerTeam.modules.extra = { defaultEnabled: true };
  assert.throws(() => validateEngineerTeamConfig(extraModule), /schema is closed/);
  const weakened = structuredClone(config);
  weakened.authority.agentMaySelfApprove = true;
  assert.throws(() => validateEngineerTeamConfig(weakened), /Canonical PES authority/);
  const noHuman = structuredClone(config);
  noHuman.authority.humanApprovalRequired = [];
  assert.throws(() => validateEngineerTeamConfig(noHuman), /Canonical human approval/);
});

test('verdict validator rejects invalid enum and field types', () => {
  const base = {
    verdict: 'PASS', implemented: 'x', flow: 'x', changedFiles: [],
    independentQa: 'PASS', missingPartial: [], nextDecision: 'push approval',
    consumption: { elapsedMinutes: 1, toolCalls: 2, inputEstimate: 3, outputEstimate: 4, spend: 0 }
  };
  assert.throws(() => validateEngineerTeamVerdict({ ...base, verdict: 'banana' }), /PASS, FAIL or PARTIAL/);
  assert.throws(() => validateEngineerTeamVerdict({ ...base, implemented: 123 }), /string implemented/);
  assert.throws(() => validateEngineerTeamVerdict({ ...base, changedFiles: 'x' }), /array changedFiles/);
});
