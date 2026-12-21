// The trust root and the current signed ledger must be administered outside the
// agent-controlled repository. Verification is not an approval-issuing operation.
import { createHash, createPublicKey, verify } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const MAX_VALIDITY_MS = 24 * 60 * 60 * 1000;
const SHA = /^[a-f0-9]{40}$/;
const HASH = /^[a-f0-9]{64}$/;
const text = x => typeof x === 'string' && x.trim().length > 0;
const check = (condition, message) => { if (!condition) throw new Error(message); };
const timestamp = x => {
  check(typeof x === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(x), 'Expected UTC timestamp');
  const n = Date.parse(x); check(Number.isFinite(n), 'Invalid timestamp'); return n;
};
export function canonicalJson(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  check(value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype, 'Expected plain JSON');
  return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonicalJson(value[key])).join(',') + '}';
}
export const approvalHash = value => createHash('sha256').update(canonicalJson(value)).digest('hex');
const subjectKey = r => canonicalJson([r.type, r.scopeId, r.commitSha, r.subjectHash]);
export function verifyApprovalLedger(envelope, { publicKey, project, now = new Date() }) {
  check(text(project), 'Expected independently configured project ID');
  check(envelope && envelope.payload && typeof envelope.signature === 'string', 'Signed ledger envelope required');
  const key = createPublicKey(publicKey);
  check(key.asymmetricKeyType === 'ed25519', 'Approval ledger requires an Ed25519 trust anchor');
  const signature = Buffer.from(envelope.signature, 'base64');
  check(signature.length === 64 && verify(null, Buffer.from(canonicalJson(envelope.payload)), key, signature), 'Invalid ledger signature');
  const { schemaVersion, project: ledgerProject, issuedAt, expiresAt, records } = envelope.payload;
  check(schemaVersion === 1 && ledgerProject === project, 'Ledger schema/project mismatch');
  const start = timestamp(issuedAt), end = timestamp(expiresAt), current = +new Date(now);
  check(Number.isFinite(current) && start <= current && current < end && end > start && end - start <= MAX_VALIDITY_MS, 'Ledger is expired, future-dated or exceeds its validity window');
  check(Array.isArray(records), 'Ledger records must be an array');
  const decisions = new Map(), ids = new Set();
  for (const r of records) {
    check(r && text(r.id) && text(r.scopeId) && text(r.actorId) && r.actorType === 'human' &&
      ['scope','policy','implementation','certification','release','production-enable','release-evidence','rollback','delivery-graph'].includes(r.type) &&
      ['approved','revoked','rejected'].includes(r.status) && SHA.test(r.commitSha) && HASH.test(r.subjectHash) && HASH.test(r.approvalHash), 'Invalid signed approval record');
    check(!ids.has(r.id), 'Duplicate signed approval ID'); ids.add(r.id);
    const subject = subjectKey(r);
    check(!decisions.has(subject), 'Ambiguous signed decisions for the same subject');
    decisions.set(subject, Object.freeze({...r}));
  }
  return Object.freeze({
    project, issuedAt, expiresAt,
    verify(approval, { type, scopeId, commitSha, subjectHash }) {
      if (!approval || approval.actorType !== 'human' || !text(approval.actorId) || approval.status !== 'approved' || approval.type !== type || approval.scopeId !== scopeId) return false;
      const r = decisions.get(subjectKey({type, scopeId, commitSha, subjectHash}));
      return r?.status === 'approved' && r.actorId === approval.actorId && r.approvalHash === approvalHash(approval);
    }
  });
}
function readOutsideRepo(file, root) {
  const resolved = fs.realpathSync(file), workspace = fs.realpathSync(root);
  check(resolved !== workspace && !resolved.startsWith(workspace + path.sep), 'Approval trust inputs must be outside the repository');
  return fs.readFileSync(resolved, 'utf8');
}
export function loadApprovalVerifier(env = process.env, root = process.cwd()) {
  // The protected CI environment can inject the signed envelope and key directly.
  // Local operators can instead use files outside the checkout.
  const pem = env.PES_APPROVAL_PUBLIC_KEY || (env.PES_APPROVAL_PUBLIC_KEY_FILE && readOutsideRepo(env.PES_APPROVAL_PUBLIC_KEY_FILE, root));
  const json = env.PES_APPROVAL_LEDGER_JSON || (env.PES_APPROVAL_LEDGER_FILE && readOutsideRepo(env.PES_APPROVAL_LEDGER_FILE, root));
  check(pem && json && env.PES_APPROVAL_PROJECT, 'Independent approval trust configuration missing (PES_APPROVAL_PROJECT, public key and signed ledger)');
  return verifyApprovalLedger(JSON.parse(json), {publicKey: pem, project: env.PES_APPROVAL_PROJECT});
}
export function verifyCertificationApproval(bundle, verifier) {
  return verifier.verify(bundle.certificationApproval, {type:'certification',scopeId:bundle.sliceId,commitSha:bundle.commitSha,subjectHash:bundle.candidateHash});
}
export function releasePlanHash(contract) {
  // Approval binds deployment intent, recovery plans and migration strategy.
  // Evidence and status recorded after approval are verified separately.
  return approvalHash({
    id:contract.id, sliceId:contract.sliceId, commitSha:contract.commitSha,
    certificationBundleId:contract.certificationBundleId,
    steps:contract.steps.map(step=>step.name), components:contract.components,
    migrations:contract.migrations
  });
}
export function transitionApprovalSubject(plan, slice, target, input) {
  // Bind scope and risk plus the exact gate inputs, excluding the approvals being signed.
  const gateInput = {...input};
  delete gateInput.approvals;
  return approvalHash({plan, slice:{id:slice.id,objectiveId:slice.objectiveId,state:slice.state,
    riskLevel:slice.riskLevel,implementationPermission:slice.implementationPermission},target,gateInput});
}
