import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { loadApprovalVerifier, verifyCertificationApproval } from '../src/approval-ledger.mjs';
import {
  buildCertificationCandidate,
  finalizeCertification,
  JsonCertificationStore,
  verifyCertifiedBundle
} from '../src/certification-engine.mjs';

const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const writeStdout = value => process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
const command = process.argv[2];
const actualSha = () => execFileSync('git', ['rev-parse','HEAD'], {encoding:'utf8'}).trim();
const requireVerifiedApproval = bundle => {
  if (!verifyCertificationApproval(bundle,loadApprovalVerifier())) throw new Error('Independent certification approval not verified');
};
const config = read('.engineering/pes-v2.json');
const governance = read('delivery/governance.json');
const policy = read(config.certification.policyFile);
const graph = read('state/graph.json');

if (command === 'candidate') {
  const inputPath = process.argv[3];
  if (!inputPath) usage();
  const input = read(inputPath);
  const candidate = buildCertificationCandidate({
    ...input,
    graph,
    governance,
    policy,
    authority: config.authority
  });
  writeStdout(candidate);
} else if (command === 'finalize') {
  const candidatePath = process.argv[3];
  const approvalPath = process.argv[4];
  const currentCommitSha = process.argv[5];
  if (!candidatePath || !approvalPath || !currentCommitSha) usage();
  const candidate = read(candidatePath);
  const approval = read(approvalPath);
  if (currentCommitSha !== actualSha()) throw new Error('Certification SHA does not match checked-out Git HEAD');
  requireVerifiedApproval({...candidate,certificationApproval:approval});
  const certified = finalizeCertification(candidate, approval, {
    graph,
    governance,
    policy,
    authority: config.authority,
    currentCommitSha
  });
  writeStdout(certified);
} else if (command === 'verify' || command === 'verify-strict') {
  const bundlePath = process.argv[3];
  const currentCommitSha = process.argv[4] ?? null;
  if (!bundlePath) usage();
  const bundle = read(bundlePath);
  const result = verifyCertifiedBundle(bundle, {
    graph,
    governance,
    policy,
    authority: config.authority,
    currentCommitSha
  });
  if (command === 'verify-strict' || process.env.PES_REQUIRE_VERIFIED_APPROVAL === 'true') {
    if (bundle.commitSha !== actualSha()) throw new Error('Certificate SHA does not match checked-out Git HEAD');
    requireVerifiedApproval(bundle);
    result.independentApprovalVerified = true;
  } else result.independentApprovalVerified = false;
  writeStdout(result);
  process.exitCode = result.ok ? 0 : 1;
} else if (command === 'store') {
  const bundlePath = process.argv[3];
  if (!bundlePath) usage();
  const bundle = read(bundlePath);
  const verification = verifyCertifiedBundle(bundle, {
    graph,
    governance,
    policy,
    authority: config.authority
  });
  if (!verification.ok) {
    writeStdout(verification);
    process.exitCode = 1;
  } else {
    requireVerifiedApproval(bundle);
    const store = new JsonCertificationStore(policy.storeFile);
    store.append(bundle);
    writeStdout({ stored: true, bundleId: bundle.bundleId, commitSha: bundle.commitSha });
  }
} else {
  usage();
}

function usage() {
  console.error('Usage:');
  console.error('  npm run cert -- candidate <input.json>');
  console.error('  npm run cert -- finalize <candidate.json> <approval.json> <current-commit-sha>');
  console.error('  npm run cert -- verify <bundle.json> [current-commit-sha]');
  console.error('  npm run cert -- verify-strict <bundle.json>');
  console.error('  npm run cert -- store <bundle.json>');
  process.exit(2);
}
