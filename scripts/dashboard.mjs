import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { buildDashboardData, assertPlanFresh } from '../src/dashboard-model.mjs';

const root = process.cwd();
const checkOnly = process.argv.includes('--check');
const file = name => path.join(root, name);
const read = name => JSON.parse(fs.readFileSync(file(name), 'utf8'));
const maybe = name => fs.existsSync(file(name)) ? read(name) : null;

const requiredAssets = ['dashboard/index.html','dashboard/app.js','dashboard/styles.css'];
try {
  for (const name of requiredAssets) if (!fs.existsSync(file(name))) throw new Error('Missing dashboard asset ' + name);
  // Fail preflight on broken client JavaScript or accidental unsafe HTML insertion.
  const client = fs.readFileSync(file('dashboard/app.js'), 'utf8');
  const layout = fs.readFileSync(file('dashboard/index.html'), 'utf8');
  if (/\b(?:innerHTML|outerHTML)\b|document\.write\s*\(/.test(client)) throw new Error('Dashboard must use safe DOM text construction');
  for (const id of ['metrics','milestone-list','slice-list','active-details','approval-list','certification-list','release-list','notification-list']) {
    if (!layout.includes('id="' + id + '"')) throw new Error('Missing dashboard DOM element ' + id);
  }
  const parse = spawnSync(process.execPath, ['--check', file('dashboard/app.js')], { encoding: 'utf8' });
  if (parse.status !== 0) throw new Error('Invalid dashboard JavaScript: ' + (parse.stderr || parse.stdout));

  const plan = maybe('planning/plan.json');
  if (plan) assertPlanFresh(plan, fs.readFileSync(file('product/PRD.md'),'utf8'), fs.readFileSync(file('product/TRD.md'),'utf8'));
  const dashboard = buildDashboardData({
    plan,
    current: read('delivery/current-slice.json'),
    governance: read('delivery/governance.json'),
    gates: read('delivery/gates.json'),
    graph: read('state/graph.json'),
    certifications: read('state/certifications.json'),
    releases: read('delivery/releases.json'),rollbacks: read('delivery/rollbacks.json'),
    ratchetRuns: read('state/ratchet-runs.json'),
    config: read('.engineering/pes-v2.json')
  });
  if (!checkOnly) {
    const target = file('dashboard/data.json');
    const temp = target + '.tmp-' + process.pid;
    try {
      fs.writeFileSync(temp, JSON.stringify(dashboard, null, 2) + '\n', { mode: 0o600 });
      fs.renameSync(temp, target);
    } finally { if (fs.existsSync(temp)) fs.unlinkSync(temp); }
  }
  console.log('PES v2 dashboard ' + (checkOnly ? 'check' : 'build') + ' passed (' + dashboard.summary.trackedSlices + ' slices, ' + dashboard.notifications.length + ' notifications)');
} catch (error) {
  console.error('PES v2 dashboard blocked: ' + error.message);
  process.exitCode = 1;
}
