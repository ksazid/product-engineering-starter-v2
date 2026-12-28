import { invariant } from './core.mjs';

export const ENGINEER_TEAM_DEPARTMENT = 'engineering';
export const ENGINEER_TEAM_EXCLUDED_DEPARTMENTS = ['marketing','sales','customer-success','finance','operations'];

export function validateEngineerTeamConfig(config) {
  const team = config?.engineerTeam;
  const exactKeys = (value, expected, label) => invariant(
    JSON.stringify(Object.keys(value ?? {}).sort()) === JSON.stringify([...expected].sort()),
    `${label} schema is closed; unexpected or missing keys are rejected`);
  exactKeys(team, ['enabledByDefault','department','excludedDepartments','router','eliteTeam','modules','reporting','authority'], 'Engineer Team');
  exactKeys(team.router, ['mode','oneWorkerByDefault','maxModulesPerStage'], 'Engineer Team router');
  exactKeys(team.eliteTeam, ['roles','builderMaySignQa','triggers'], 'Engineer Team elite team');
  exactKeys(team.modules, ['grillSpec','blastRadius','superpowersTddDebug','browserQa','wikiLint'], 'Engineer Team modules');
  exactKeys(team.reporting, ['structuredVerdict','consumptionLedger','maxRepairAttempts'], 'Engineer Team reporting');
  exactKeys(team.authority, ['humanApprovalUnchanged','agentMaySelfApprove','multiAgentDefaultEnabled'], 'Engineer Team authority');
  invariant(config.authority?.agentMaySelfApprove === false, 'Canonical PES authority must forbid agent self-approval');
  invariant(JSON.stringify(config.authority?.humanApprovalRequired) === JSON.stringify(
    ['scope','policy','certification','release','production-enable']),
    'Canonical human approval authority must remain unchanged');
  invariant(team?.enabledByDefault === true, 'Engineer Team must be enabled by default');
  invariant(team.department === ENGINEER_TEAM_DEPARTMENT, 'Only Engineer Team is default');
  invariant(JSON.stringify(team.excludedDepartments) === JSON.stringify(ENGINEER_TEAM_EXCLUDED_DEPARTMENTS),
    'Marketing, Sales, Customer Success, Finance and Operations must remain excluded');
  invariant(team.router?.mode === 'lite' && team.router.oneWorkerByDefault === true,
    'Engineer Team router must default to Lite one-worker execution');
  invariant(team.router.maxModulesPerStage === 1, 'Engineer Team allows at most one module per stage');
  invariant(JSON.stringify(team.eliteTeam?.roles) === JSON.stringify(['architect','senior-engineer','independent-qa']),
    'Engineer Team elite roles must be architect, senior engineer and independent QA');
  invariant(team.eliteTeam.builderMaySignQa === false, 'Builder must not sign independent QA');
  invariant(JSON.stringify(team.eliteTeam.triggers) === JSON.stringify(
    ['high-risk','cross-module','truth-sensitive','complex','repeated-failure']),
    'Engineer Team elite triggers must remain pinned');
  invariant(!('departments' in team) && !('additionalDepartments' in team),
    'No additional departments may be configured');
  for (const module of ['grillSpec','blastRadius','superpowersTddDebug','browserQa','wikiLint']) {
    invariant(team.modules?.[module]?.defaultEnabled === false, `${module} must be trigger-only`);
    const expectedTriggers = {
      grillSpec: 'ambiguous-scope-or-truth',
      blastRadius: 'risky-or-cross-module-change',
      superpowersTddDebug: 'complex-implementation-or-debugging',
      browserQa: 'user-facing-flow',
      wikiLint: 'stale-or-contradictory-knowledge'
    };
    invariant(team.modules[module].trigger === expectedTriggers[module],
      `${module} trigger must remain pinned`);
    exactKeys(team.modules[module],
      module === 'superpowersTddDebug' ? ['trigger','defaultEnabled','optional'] : ['trigger','defaultEnabled'],
      `${module} module`);
  }
  invariant(team.modules.superpowersTddDebug.optional === true, 'Superpowers TDD/debug must remain optional');
  invariant(team.reporting?.structuredVerdict === true, 'Engineer Team requires structured verdicts');
  invariant(team.reporting.consumptionLedger === true, 'Engineer Team requires consumption accounting');
  invariant(team.reporting.maxRepairAttempts === 2, 'Engineer Team repair attempts must stop at two');
  invariant(team.authority?.humanApprovalUnchanged === true, 'Human approval authority must remain unchanged');
  invariant(team.authority.agentMaySelfApprove === false, 'Engineer Team agents must not self-approve');
  invariant(team.authority.multiAgentDefaultEnabled === false, 'Multi-agent must remain off by default');
  invariant(config.multiAgent?.defaultEnabled === false, 'PES multi-agent must remain off by default');
  return true;
}

export function routeEngineerTeam(config, signals = {}) {
  validateEngineerTeamConfig(config);
  const eliteTriggers = [];
  if (signals.riskLevel === 'high') eliteTriggers.push('high-risk');
  if (signals.crossModule) eliteTriggers.push('cross-module');
  if (signals.truthSensitive) eliteTriggers.push('truth-sensitive');
  if (signals.complex) eliteTriggers.push('complex');
  if ((signals.repeatedFailureCount ?? 0) >= 2) eliteTriggers.push('repeated-failure');

  const modules = [];
  if (signals.ambiguousScope || signals.truthSensitive) modules.push('grill-spec');
  if (signals.riskLevel === 'high' || signals.crossModule) modules.push('blast-radius');
  if (signals.complex && signals.superpowersOptIn) modules.push('superpowers-tdd-debug');
  if (signals.userFacing) modules.push('browser-qa');
  if (signals.staleKnowledge || signals.contradictoryKnowledge) modules.push('wiki-lint');

  const elite = eliteTriggers.length > 0;
  return {
    department: ENGINEER_TEAM_DEPARTMENT,
    excludedDepartments: [...ENGINEER_TEAM_EXCLUDED_DEPARTMENTS],
    mode: elite ? 'elite-triggered' : 'lite',
    router: 'engineer-team',
    roles: elite ? ['architect','senior-engineer','independent-qa'] : ['engineer-team-router','single-worker'],
    eliteTriggers,
    modules,
    moduleStages: modules.map(module => ({
      module,
      stage: {
        'grill-spec': 'intake',
        'blast-radius': 'architecture',
        'superpowers-tdd-debug': 'implementation',
        'browser-qa': 'independent-qa',
        'wiki-lint': 'memory'
      }[module]
    })),
    maxModulesPerStage: 1,
    maxRepairAttempts: 2,
    builderMaySignQa: false,
    structuredVerdict: true,
    consumptionLedger: ['time','tool-calls','input-estimate','output-estimate','spend'],
    approvalGranted: false,
    multiAgentEnabled: false,
    executionStarted: false
  };
}

export function validateEngineerTeamVerdict(report) {
  invariant(['PASS','FAIL','PARTIAL'].includes(report?.verdict), 'Structured verdict must be PASS, FAIL or PARTIAL');
  for (const field of ['implemented','flow','independentQa','nextDecision']) {
    invariant(typeof report?.[field] === 'string' && report[field], `Structured verdict requires string ${field}`);
  }
  for (const field of ['changedFiles','missingPartial']) {
    invariant(Array.isArray(report?.[field]), `Structured verdict requires array ${field}`);
  }
  const consumption = report.consumption;
  invariant(consumption && typeof consumption === 'object', 'Structured verdict requires consumption ledger');
  for (const field of ['elapsedMinutes','toolCalls','inputEstimate','outputEstimate','spend']) {
    invariant(Number.isFinite(consumption[field]) && consumption[field] >= 0,
      `Consumption ledger requires non-negative ${field}`);
  }
  return true;
}
