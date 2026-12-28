import { invariant } from './core.mjs';

export const JERRY_PRODUCT_DEPARTMENT = 'product';
export const JERRY_EXCLUDED_DEPARTMENTS = ['marketing','sales','customer-success','finance','operations'];

export function validateJerryProductConfig(config) {
  const jerry = config?.jerryProduct;
  const exactKeys = (value, expected, label) => invariant(
    JSON.stringify(Object.keys(value ?? {}).sort()) === JSON.stringify([...expected].sort()),
    `${label} schema is closed; unexpected or missing keys are rejected`);
  exactKeys(jerry, ['enabledByDefault','department','excludedDepartments','router','eliteTeam','modules','reporting','authority'], 'Jerry Product');
  exactKeys(jerry.router, ['mode','oneWorkerByDefault','maxModulesPerStage'], 'Jerry Product router');
  exactKeys(jerry.eliteTeam, ['roles','builderMaySignQa','triggers'], 'Jerry Product elite team');
  exactKeys(jerry.modules, ['grillSpec','blastRadius','superpowersTddDebug','browserQa','wikiLint'], 'Jerry Product modules');
  exactKeys(jerry.reporting, ['structuredVerdict','consumptionLedger','maxRepairAttempts'], 'Jerry Product reporting');
  exactKeys(jerry.authority, ['humanApprovalUnchanged','agentMaySelfApprove','multiAgentDefaultEnabled'], 'Jerry Product authority');
  invariant(config.authority?.agentMaySelfApprove === false, 'Canonical PES authority must forbid agent self-approval');
  invariant(JSON.stringify(config.authority?.humanApprovalRequired) === JSON.stringify(
    ['scope','policy','certification','release','production-enable']),
    'Canonical human approval authority must remain unchanged');
  invariant(jerry?.enabledByDefault === true, 'Jerry Product must be enabled by default');
  invariant(jerry.department === JERRY_PRODUCT_DEPARTMENT, 'Only Jerry Product department is default');
  invariant(JSON.stringify(jerry.excludedDepartments) === JSON.stringify(JERRY_EXCLUDED_DEPARTMENTS),
    'Marketing, Sales, Customer Success, Finance and Operations must remain excluded');
  invariant(jerry.router?.mode === 'lite' && jerry.router.oneWorkerByDefault === true,
    'Jerry Product router must default to Lite one-worker execution');
  invariant(jerry.router.maxModulesPerStage === 1, 'Jerry Product allows at most one module per stage');
  invariant(JSON.stringify(jerry.eliteTeam?.roles) === JSON.stringify(['architect','senior-engineer','independent-qa']),
    'Jerry Product elite roles must be architect, senior engineer and independent QA');
  invariant(jerry.eliteTeam.builderMaySignQa === false, 'Builder must not sign independent QA');
  invariant(JSON.stringify(jerry.eliteTeam.triggers) === JSON.stringify(
    ['high-risk','cross-module','truth-sensitive','complex','repeated-failure']),
    'Jerry Product elite triggers must remain pinned');
  invariant(!('departments' in jerry) && !('additionalDepartments' in jerry),
    'No additional Jerry departments may be configured');
  for (const module of ['grillSpec','blastRadius','superpowersTddDebug','browserQa','wikiLint']) {
    invariant(jerry.modules?.[module]?.defaultEnabled === false, `${module} must be trigger-only`);
    const expectedTriggers = {
      grillSpec: 'ambiguous-scope-or-truth',
      blastRadius: 'risky-or-cross-module-change',
      superpowersTddDebug: 'complex-implementation-or-debugging',
      browserQa: 'user-facing-flow',
      wikiLint: 'stale-or-contradictory-knowledge'
    };
    invariant(jerry.modules[module].trigger === expectedTriggers[module],
      `${module} trigger must remain pinned`);
    exactKeys(jerry.modules[module],
      module === 'superpowersTddDebug' ? ['trigger','defaultEnabled','optional'] : ['trigger','defaultEnabled'],
      `${module} module`);
  }
  invariant(jerry.modules.superpowersTddDebug.optional === true, 'Superpowers TDD/debug must remain optional');
  invariant(jerry.reporting?.structuredVerdict === true, 'Jerry Product requires structured verdicts');
  invariant(jerry.reporting.consumptionLedger === true, 'Jerry Product requires consumption accounting');
  invariant(jerry.reporting.maxRepairAttempts === 2, 'Jerry Product repair attempts must stop at two');
  invariant(jerry.authority?.humanApprovalUnchanged === true, 'Human approval authority must remain unchanged');
  invariant(jerry.authority.agentMaySelfApprove === false, 'Jerry Product agents must not self-approve');
  invariant(jerry.authority.multiAgentDefaultEnabled === false, 'Multi-agent must remain off by default');
  invariant(config.multiAgent?.defaultEnabled === false, 'PES multi-agent must remain off by default');
  return true;
}

export function routeJerryProduct(config, signals = {}) {
  validateJerryProductConfig(config);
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
    department: JERRY_PRODUCT_DEPARTMENT,
    excludedDepartments: [...JERRY_EXCLUDED_DEPARTMENTS],
    mode: elite ? 'elite-triggered' : 'lite',
    router: 'jerry-product',
    roles: elite ? ['architect','senior-engineer','independent-qa'] : ['jerry-product-router','single-worker'],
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

export function validateJerryProductVerdict(report) {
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
