import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { validateBudget, validateRunUsage } from '../src/core.mjs';

const nonempty = value => typeof value === 'string' && value.trim().length > 0;
const sha = value => typeof value === 'string' && /^[0-9a-f]{40}$/.test(value);
const digest = value => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
const departments = new Set(['Product', 'Marketing', 'Sales', 'Customer Success', 'Finance', 'Operations', 'Development', 'QA']);
const usageKeys = ['modelCalls','subAgents','concurrentWorkers','toolCalls','tokens','financialCost','wallClockMinutes','retries','graphWrites'];

// This checker is deliberately read-only and advisory. The real PES gates
// validate linked graph evidence and independently signed approvals.
export function checkOperatingEvidence(packet, { budgetCeiling, root = process.cwd() }) {
  const blockers = [];
  const check = (condition, message) => { if (!condition) blockers.push(message); };
  const requireFields = (object, fields, label) => {
    for (const field of fields) check(nonempty(object?.[field]), `${label}.${field} is required`);
  };
  const uniqueIds = (items, label) => {
    check(Array.isArray(items) && items.every(nonempty), `${label} must contain nonempty IDs`);
    if (Array.isArray(items)) check(new Set(items).size === items.length, `${label} contains duplicates`);
  };
  const readLocal = (file, label) => {
    try {
      if (!nonempty(file) || path.isAbsolute(file)) throw Error('expected relative path');
      const base = fs.realpathSync(root);
      const full = fs.realpathSync(path.resolve(base, file));
      if (!full.startsWith(base + path.sep) || !fs.statSync(full).isFile()) throw Error('outside workspace or not a file');
      return full;
    } catch { blockers.push(`${label} must reference a local regular file within the project`); return null; }
  };

  check(packet?.schemaVersion === 1, 'schemaVersion must be 1');
  requireFields(packet, ['id','runId','artifactVersion','objectiveId','sliceId','builderId','stopCondition'], 'packet');
  check(sha(packet?.baselineSha) && sha(packet?.candidateSha) && packet.baselineSha !== packet.candidateSha,
    'baselineSha and candidateSha must be distinct exact SHAs');
  uniqueIds(packet?.liveFailureIds, 'liveFailureIds');
  const regressions = packet?.regressions;
  check(Array.isArray(regressions), 'regressions must be an array');
  const records = Array.isArray(regressions) ? regressions : [];
  uniqueIds(records.map(item => item?.id), 'regression IDs');
  const liveIds = records.filter(item => item?.sourceKind === 'live').map(item => item.id);
  if (Array.isArray(packet?.liveFailureIds)) {
    check(liveIds.length === packet.liveFailureIds.length && liveIds.every(id => packet.liveFailureIds.includes(id)),
      'every declared live failure must have exactly one regression record');
  }
  const regressionEvidenceRefs = new Set();
  for (const record of records) {
    const before = blockers.length;
    const label = `regression ${record?.id ?? '?'}`;
    requireFields(record, ['id','sourceEvidenceId','observedFailure','expectedBehavior','replayCommand','rubricId'], label);
    check(['fixture','live'].includes(record?.sourceKind), `${label}.sourceKind must be fixture or live`);
    check(sha(record?.sourceSha), `${label}.sourceSha must be an exact SHA`);
    readLocal(record?.testPath, `${label}.testPath`);
    const fixture = readLocal(record?.fixturePath, `${label}.fixturePath`);
    check(digest(record?.fixtureSha256), `${label}.fixtureSha256 must be a SHA-256 digest`);
    if (fixture) {
      check(createHash('sha256').update(fs.readFileSync(fixture)).digest('hex') === record.fixtureSha256,
        `${label} fixture digest does not match local bytes`);
    }
    for (const [phase, expected] of [['baseline','fail'],['candidate','pass']]) {
      const result = record?.[phase];
      check(result?.status === expected, `${label} ${phase} must record ${expected}`);
      check(result?.commitSha === packet?.[`${phase}Sha`] && sha(result?.commitSha),
        `${label} ${phase} must reference the packet SHA`);
      check(result?.fixtureSha256 === record?.fixtureSha256 && digest(result?.fixtureSha256),
        `${label} ${phase} must use the same fixture digest`);
      requireFields(result, ['evidenceId','rubricId'], `${label}.${phase}`);
      check(nonempty(result?.rubricId) && result.rubricId === record?.rubricId,
        `${label} ${phase} must use the same rubric ID`);
    }
    check(nonempty(record?.baseline?.evidenceId) && nonempty(record?.candidate?.evidenceId) &&
      record.baseline.evidenceId.trim() !== record.candidate.evidenceId.trim(),
      `${label} must distinguish baseline and candidate evidence`);
    // Count only nonempty distinct references from structurally complete
    // regression rows, not unrelated reused hints or takeover artifacts.
    if (blockers.length === before) {
      for (const ref of [record.sourceEvidenceId, record.baseline.evidenceId, record.candidate.evidenceId]) {
        regressionEvidenceRefs.add(ref.trim());
      }
    }
  }

  uniqueIds(packet?.reusedEvidenceIds, 'reusedEvidenceIds');
  let budgetCheck = null;
  const evidenceFloor = { declared: null, distinctRegressionReferences: regressionEvidenceRefs.size, structurallySatisfied: false, independentEvidenceVerified: false };
  try {
    validateBudget(packet?.budget ?? {});
    validateBudget(budgetCeiling);
    for (const key of Object.keys(budgetCeiling).filter(key => key.startsWith('max'))) {
      check(packet.budget[key] <= budgetCeiling[key], `run budget exceeds configured ceiling: ${key}`);
    }
    check(packet.budget.minEvidenceItems >= budgetCeiling.minEvidenceItems, 'run evidence floor is below configured minimum');
    evidenceFloor.declared = packet.budget.minEvidenceItems;
    evidenceFloor.structurallySatisfied = Number.isInteger(evidenceFloor.declared) &&
      evidenceFloor.declared >= budgetCeiling.minEvidenceItems &&
      evidenceFloor.distinctRegressionReferences >= evidenceFloor.declared;
    check(evidenceFloor.structurallySatisfied, 'run evidence floor is not backed by enough distinct regression evidence references');
    // Evidence from an unreported dimension cannot silently count as zero.
    const completeUsage = usageKeys.every(key => typeof packet.usage?.[key] === 'number' &&
      Number.isFinite(packet.usage[key]) && packet.usage[key] >= 0);
    check(completeUsage, 'usage must report every PES budget dimension as a nonnegative finite number');
    if (completeUsage) {
      budgetCheck = validateRunUsage(packet.usage, packet.budget);
      check(budgetCheck.ok, 'declared run budget exceeded; stop');
    }
    check(packet.budget.maxFinancialCost === 0, 'shadow evidence budget must be $0; separate approval required for spend');
  } catch (error) { blockers.push(`invalid budget: ${error.message}`); }

  // This is a takeover plan only. Claiming a completed review requires evidence,
  // but even a recorded PASS cannot authorize takeover or any project transition.
  const takeover = packet?.takeover;
  requireFields(takeover, ['workflow','outcome','approvalRequirement'], 'takeover');
  check(departments.has(takeover?.department), 'takeover.department is unsupported');
  check(takeover?.approvalRequirement === 'independent-human-approval-required', 'takeover must require independent human approval');
  const criteria = takeover?.criteria;
  check(Array.isArray(criteria) && criteria.length > 0, 'takeover requires acceptance criteria');
  if (Array.isArray(criteria)) {
    uniqueIds(criteria.map(item => item?.id), 'takeover criterion IDs');
    for (const item of criteria) requireFields(item, ['id','measure','expected'], 'criterion');
  }
  const review = takeover?.review;
  check(['pending','pass','fail','partial'].includes(review?.verdict), 'takeover review needs a pending/pass/fail/partial verdict');
  if (review?.verdict !== 'pending') {
    requireFields(review, ['reviewerId','evidenceId'], 'takeover.review');
    check(nonempty(review?.reviewerId) && nonempty(packet?.builderId) && review.reviewerId.trim() !== packet.builderId.trim(), 'builder cannot sign own QA');
    check(review?.candidateSha === packet?.candidateSha && sha(review?.candidateSha), 'takeover review must bind exact candidate SHA');
    if (review?.verdict === 'pass') {
      check(Array.isArray(criteria) && criteria.every(item => nonempty(item?.evidenceId)), 'PASS requires evidence for each criterion');
    }
  }

  return {
    structurallyComplete: blockers.length === 0,
    readyForIndependentReview: blockers.length === 0,
    budgetCheck,
    evidenceFloor,
    regressionCount: records.length,
    recordedTakeoverVerdict: review?.verdict ?? 'unknown',
    takeoverAuthorized: false,
    independentApprovalVerified: false,
    productionProofVerified: false,
    blockers
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const packetPath = process.argv[2];
    if (!packetPath) throw Error('Usage: npm run operating-evidence:check -- <packet.json>');
    const packet = JSON.parse(fs.readFileSync(packetPath, 'utf8'));
    const config = JSON.parse(fs.readFileSync('.engineering/pes-v2.json', 'utf8'));
    const result = checkOperatingEvidence(packet, { budgetCeiling: config.budgets });
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    process.exitCode = result.structurallyComplete ? 0 : 1;
  } catch (error) { console.error(error.message); process.exitCode = 2; }
}
