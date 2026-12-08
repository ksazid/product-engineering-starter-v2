import { createHash } from 'node:crypto';
import { evaluateGate } from './gate-engine.mjs';

export const PRD_HEADINGS = [
  'product objective', 'target users', 'user roles', 'core journeys',
  'functional requirements', 'business rules', 'out of scope', 'release scope', 'open decisions'
];
export const TRD_HEADINGS = [
  'architecture', 'technology stack', 'modules and data ownership',
  'authentication', 'authorization', 'persistence and migrations',
  'external integrations', 'deployment', 'observability', 'security',
  'testing strategy', 'open decisions'
];

const hash = text => createHash('sha256').update(text).digest('hex');
const isRealContent = value => Boolean(value.trim()) && !/^(?:tbd|todo|placeholder|fill in|pending|n\/a|to be decided)[.!]?$/i.test(value.trim());
const unique = items => [...new Set(items)];
const safeStatus = text => /^Status:\s*Approved\s*$/im.test(text);

export function parseSections(markdown) {
  const re = /^##\s+(.+?)\s*$/gm;
  const matches = [...markdown.matchAll(re)];
  const sections = new Map();
  for (let i = 0; i < matches.length; i++) {
    const name = matches[i][1].trim().toLowerCase();
    const start = matches[i].index + matches[i][0].length;
    const end = i + 1 < matches.length ? matches[i + 1].index : markdown.length;
    if (sections.has(name)) throw new Error('Duplicate document section: ' + name);
    sections.set(name, markdown.slice(start, end).trim());
  }
  return sections;
}

export function validateProductDocuments(prd, trd) {
  const errors = [];
  const warnings = [];
  const documents = [['product/PRD.md', prd, PRD_HEADINGS], ['product/TRD.md', trd, TRD_HEADINGS]];
  const sections = {};
  for (const [file, text, expected] of documents) {
    if (typeof text !== 'string') {
      errors.push(file + ': document is missing');
      continue;
    }
    try { sections[file] = parseSections(text); }
    catch (error) { errors.push(file + ': ' + error.message); continue; }
    if (!safeStatus(text)) errors.push(file + ': must explicitly say Status: Approved');
    for (const heading of expected) {
      const body = sections[file].get(heading);
      if (body === undefined) errors.push(file + ': missing heading "' + heading + '"');
      else if (!isRealContent(body)) errors.push(file + ': empty or placeholder section "' + heading + '"');
    }
    const decisions = sections[file].get('open decisions');
    if (decisions && !/^(?:none|no open decisions|none open)[.!]?$/i.test(decisions.trim())) {
      errors.push(file + ': unresolved open decisions; resolve them or write "None"');
    }
  }

  const requirementBody = sections['product/PRD.md']?.get('functional requirements') ?? '';
  const requirements = [];
  const seen = new Set();
  for (const line of requirementBody.split(/\r?\n/)) {
    if (!/^\s*[-*]\s+/.test(line)) continue;
    const match = line.match(/^\s*[-*]\s+`?(REQ-[A-Z0-9]+(?:-[A-Z0-9]+)+)`?\s*:\s*(.+?)\s*$/);
    if (!match) {
      errors.push('product/PRD.md: functional requirement must use "- REQ-DOMAIN-001: Description": ' + line.trim());
      continue;
    }
    const [, id, description] = match;
    if (!isRealContent(description)) errors.push('product/PRD.md: requirement ' + id + ' is empty or a placeholder');
    if (seen.has(id)) errors.push('product/PRD.md: duplicate requirement ID ' + id);
    seen.add(id);
    requirements.push({ id, description, source: 'product/PRD.md#functional-requirements' });
  }
  if (!requirements.length) errors.push('product/PRD.md: at least one source-linked functional requirement is required');

  const known = new Set(requirements.map(item => item.id));
  const trdRefs = unique((trd?.match(/\bREQ-[A-Z0-9]+(?:-[A-Z0-9]+)+\b/g) ?? []));
  for (const id of trdRefs) if (!known.has(id)) errors.push('product/TRD.md: references unknown PRD requirement ' + id);
  const uncovered = requirements.map(item => item.id).filter(id => !trdRefs.includes(id));
  if (uncovered.length) warnings.push('TRD does not explicitly reference ' + uncovered.length + ' requirement(s): ' + uncovered.join(', ') + '; technical traceability needs review');

  return {
    approved: errors.length === 0,
    errors,
    warnings,
    requirements: requirements.sort((a, b) => a.id.localeCompare(b.id)),
    sourceHashes: { prd: hash(prd ?? ''), trd: hash(trd ?? '') }
  };
}

function groupForRequirement(id) {
  const parts = id.split('-');
  if (parts.length < 3) throw new Error('Requirement must have domain segment: ' + id);
  return parts.slice(1, -1).join('-');
}

export function buildProposedPlan(intake) {
  if (!intake?.approved || intake.errors?.length) throw new Error('Approved, conflict-free PRD/TRD intake required before planning');
  const requirements = structuredClone(intake.requirements);
  const groups = new Map();
  for (const req of requirements) {
    const group = groupForRequirement(req.id);
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(req);
  }
  const epics = [...groups].sort(([a],[b]) => a.localeCompare(b)).map(([domain, items]) => ({
    milestoneId: 'MS-' + domain,
    id: 'EPIC-' + domain,
    title: domain + ' requirements (review title)',
    requirementIds: items.map(x => x.id),
    status: 'proposed',
    reviewRequired: true
  }));
  const milestones = epics.map(epic => ({
    id: epic.milestoneId, title: epic.title, epicIds: [epic.id],
    status: 'proposed', targetDate: null, reviewRequired: true
  }));
  const slices = requirements.map(item => ({
    id: item.id.replace(/^REQ-/, 'VS-'),
    title: item.description,
    epicId: 'EPIC-' + groupForRequirement(item.id),
    requirementIds: [item.id],
    objectiveId: null,
    riskLevel: null,
    state: 'proposed',
    implementationPermission: 'specification-only',
    reviewRequired: true,
    approvals: [],
    source: item.source
  }));
  return {
    schemaVersion: 1,
    status: 'proposed',
    sourceHashes: structuredClone(intake.sourceHashes),
    requirements,
    milestones,
    epics,
    slices,
    reviewRequired: true,
    note: 'Deterministic grouping is a planning proposal, not a scope approval, architecture decision or executable implementation instruction.'
  };
}

export function validateProposedPlan(plan) {
  const errors = [];
  if (plan?.schemaVersion !== 1 || plan.status !== 'proposed') errors.push('Only schema v1 proposed plans are accepted');
  if (!Array.isArray(plan?.requirements) || !Array.isArray(plan?.milestones) || !Array.isArray(plan?.epics) || !Array.isArray(plan?.slices)) {
    return { ok: false, errors: [...errors, 'requirements, milestones, epics and slices arrays are required'] };
  }
  for (const kind of ['requirements', 'milestones', 'epics', 'slices']) {
    const list = plan[kind];
    const ids = list.map(x => x.id);
    if (ids.length !== new Set(ids).size) errors.push('Duplicate ' + kind + ' IDs');
  }
  if (!plan.reviewRequired || plan.slices.some(s => s.state !== 'proposed' || s.implementationPermission !== 'specification-only' || s.reviewRequired !== true || s.objectiveId !== null || s.approvals?.length)) errors.push('Generated slices must remain unapproved proposals');
  const reqIds = new Set(plan.requirements.map(x => x.id));
  const epicIds = new Set(plan.epics.map(x => x.id));
  const milestoneIds = new Set(plan.milestones.map(x => x.id));
  for (const epic of plan.epics) if (!milestoneIds.has(epic.milestoneId)) errors.push('Unknown milestone in ' + epic.id);
  for (const milestone of plan.milestones) if (milestone.status !== 'proposed' || !milestone.reviewRequired || milestone.targetDate !== null) errors.push('Generated milestones must remain undated review-only proposals');
  for (const slice of plan.slices) {
    if (!/^VS-[A-Z0-9]+(?:-[A-Z0-9]+)+$/.test(slice.id)) errors.push('Invalid slice id: ' + slice.id);
    if (!slice.requirementIds?.length || slice.requirementIds.some(id => !reqIds.has(id))) errors.push('Unknown or empty requirement link in ' + slice.id);
    if (!epicIds.has(slice.epicId)) errors.push('Unknown epic reference in ' + slice.id);
  }
  return { ok: errors.length === 0, errors };
}

export function roadmapMarkdown(plan) {
  const valid = validateProposedPlan(plan);
  if (!valid.ok) throw new Error(valid.errors.join('; '));
  const lines = [
    '# Proposed delivery roadmap', '',
    '> DRAFT PROPOSALS ONLY — no scope, policy, implementation or release approval has been granted.', '',
    'Source: approved product/PRD.md and product/TRD.md. Review grouping, dependencies, risk, acceptance criteria and objectives before use.', ''
  ];
  for (const epic of plan.epics) {
    lines.push('## ' + epic.milestoneId + ': ' + epic.title + ' (date pending approval)', '');
    lines.push('### ' + epic.id + ' (proposed)', '');
    for (const slice of plan.slices.filter(x => x.epicId === epic.id)) {
      lines.push('- **' + slice.id + '** — ' + slice.title + ' (' + slice.requirementIds.join(', ') + '); status: proposed, needs approval');
    }
    lines.push('');
  }
  return lines.join('\n');
}

export function activateProposedSlice(plan, id, objectiveId, riskLevel, graph, existing) {
  const valid = validateProposedPlan(plan);
  if (!valid.ok) throw new Error(valid.errors.join('; '));
  const target = plan.slices.find(s => s.id === id);
  if (!target) throw new Error('Unknown proposed slice ' + id);
  if (existing?.activeSlice) throw new Error('A slice is already active; resolve it before activating another');
  if (!['low', 'medium', 'high'].includes(riskLevel)) throw new Error('Explicit risk level low|medium|high required');
  if (typeof objectiveId !== 'string' || !graph?.nodes?.some(n => n.id === objectiveId && n.type === 'Objective' && ['verified','approved','active'].includes(n.status))) {
    throw new Error('Activation requires an existing accepted Objective node in graph memory; no objective will be invented');
  }
  return {
    id: target.id,
    title: target.title,
    objectiveId,
    state: 'proposed',
    riskLevel,
    implementationPermission: 'specification-only',
    requirementIds: structuredClone(target.requirementIds),
    epicId: target.epicId,
    sourceHashes: structuredClone(plan.sourceHashes)
  };
}

export function transitionActiveSlice(slice, target, input, governance, policy, graph, authority) {
  if (!slice) throw new Error('No active slice');
  const approvalItems = Array.isArray(input?.approvals) ? input.approvals : [];
  const result = evaluateGate({
    slice,
    requestedState: target,
    governance,
    policy,
    graph,
    authority,
    approvals: approvalItems,
    context: input?.context ?? null,
    evidenceIds: input?.evidenceIds ?? [],
    changedPaths: input?.changedPaths ?? [],
    deliveryGraph: input?.deliveryGraph ?? null
  });
  if (target === 'approved' && !approvalItems.some(a => a.type === 'scope' && a.scopeId === slice.id && a.status === 'approved' && a.actorType === 'human')) {
    result.allowed = false;
    result.blockers.push({ code: 'missing-human-scope-approval', message: 'A human scope approval is required to mark a slice approved' });
  }
  return { result, activeSlice: result.allowed ? { ...slice, state: target } : slice };
}
