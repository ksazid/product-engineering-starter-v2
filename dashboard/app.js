const get = id => document.getElementById(id);
const label = value => String(value ?? 'Not recorded').replaceAll('-', ' ');
function node(tag, className = '', contents = null) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (contents !== null) item.textContent = String(contents);
  return item;
}
const clear = element => element.replaceChildren();
const addEmpty = (element, message) => element.append(node('p','empty',message));
const badge = (value,tone='') => node('span','pill ' + tone,value ?? 'Not recorded');
const info = (text,tone='') => node('span','pill '+tone,text);
function record(id, title, meta, badges = []) {
  const element=node('article','record');
  const top=node('div','record-top');
  top.append(node('span','id',id));
  if (badges[0]) top.append(badge(badges[0][0],badges[0][1]??''));
  element.append(top,node('h3','',title));
  if(meta) element.append(node('p','meta',meta));
  if(badges.length>1){
    const row=node('div','pills');
    for (const [v,tone] of badges.slice(1)) row.append(badge(v,tone));
    element.append(row);
  }
  return element;
}
const toneOf = state => ['approved','certified','released','validated'].includes(state)?'good':
  ['blocked','failed','rejected','rolled-back','revoked'].includes(state)?'bad':
  ['pending','changes-requested','decision-pending','proposed'].includes(state)?'warn':'';
let snapshot;

function renderMetrics(data){
  const values=[
    ['Milestones',data.summary.proposedMilestones],
    ['Epics',data.summary.proposedEpics],
    ['Tracked slices',data.summary.trackedSlices],
    ['Active',data.summary.activeSlices],
    ['Approval records',data.summary.recordedApprovals],
    ['Certificates',data.summary.storedCertifications]
  ];
  const container=get('metrics');clear(container);
  for(const [name,value] of values){
    const card=node('article','metric');card.append(node('span','',name),node('b','',value));
    container.append(card);
  }
}
function renderMilestones(data){
  const list=get('milestone-list');clear(list);
  if(!data.milestones.length){addEmpty(list,'No proposed milestones recorded. Create a reviewed plan from approved PRD/TRD.');return;}
  for(const m of data.milestones){
    const epicCount=data.epics.filter(x=>x.milestoneId===m.id).length;
    const r=record(m.id,m.title,epicCount+' linked epic(s) · No approved target date',[['Needs review','warn'],['Undated','']]);
    list.append(r);
  }
}
function renderSlices(data) {
  const search=get('slice-search').value.trim().toLowerCase();
  const state=get('slice-filter').value;
  const items=data.slices.filter(x=>(state==='all'||x.state===state)&&
    (x.id.toLowerCase().includes(search)||x.title.toLowerCase().includes(search)||x.requirementIds.some(id=>id.toLowerCase().includes(search))));
  const list=get('slice-list');clear(list);
  get('slice-count').textContent=items.length+' shown';
  if(!items.length){addEmpty(list,data.slices.length?'No slices match these filters.':'No tracked slices yet.');return;}
  for(const s of items){
    const tags=[[s.state,toneOf(s.state)]];
    if(s.isActive) tags.push(['Active','good']);
    if(s.riskLevel) tags.push([s.riskLevel+' risk',toneOf(s.riskLevel==='high'?'blocked':'')]);
    if(s.needsReview) tags.push(['Review required','warn']);
    list.append(record(s.id,s.title,s.requirementIds.join(', ')||'No source requirement recorded',tags));
  }
}
function renderAlerts(data) {
  const list=get('notification-list');clear(list);
  get('notice-count').textContent=String(data.notifications.length);
  if(!data.notifications.length){addEmpty(list,'No action signals derived from current repository state.');return;}
  for(const a of data.notifications){
    const card=node('article','record notice '+(a.severity==='critical'?'critical':a.severity==='warning'?'warning':''));
    card.append(node('h3','',a.title),node('p','',a.message));
    list.append(card);
  }
}
function renderActive(data) {
  const list=get('active-details'),stages=get('lifecycle');
  clear(list);clear(stages);
  if(!data.active){addEmpty(list,'No active vertical slice in delivery/current-slice.json.');return;}
  const s=data.active;
  list.append(record(s.id,s.title||'Active work','Objective: '+s.objectiveId,[[s.state,toneOf(s.state)],[s.implementationPermission,''],[s.riskLevel+' risk',s.riskLevel==='high'?'bad':'']]));
  for(const stage of data.lifecycle) stages.append(node('span','stage '+(stage===s.state?'current':''),label(stage)));
}
function renderApprovals(data){
  const list=get('approval-list');clear(list);
  if(!data.active){addEmpty(list,'No active slice; no associated approval records.');return;}
  if(data.active.approvalRecords.length){
    for(const a of data.active.approvalRecords)
      list.append(record(a.type,'Recorded '+label(a.type),'Stored status only; identity and evidence omitted',[[a.status,toneOf(a.status)]]));
  } else addEmpty(list,'No approval records in the active slice. This does not establish whether approval exists elsewhere.');
  if(data.active.unrecordedApprovalTypes.length)
    list.append(node('p','meta','Required at current stage, but not recorded here: '+data.active.unrecordedApprovalTypes.join(', ')));
}
function renderCertifications(data){
  const list=get('certification-list');clear(list);
  if(!data.certifications.length){addEmpty(list,'No certified bundles stored. A lifecycle label alone is not proof of certification.');return;}
  for(const c of data.certifications) list.append(record(c.id,c.sliceId,'Commit '+c.commitSha.slice(0,12)+'…',[[c.status,'good']]));
}
function renderReleases(data){
  const list=get('release-list');clear(list);
  const items=[...(data.releases??[]),...(data.rollbacks??[])];
  if(!items.length){addEmpty(list,'No release or rollback records.');return;}
  for(const item of items) list.append(record(item.id,item.sliceId||item.releaseId,'Commit '+item.commitSha.slice(0,12)+'…',[[item.status,toneOf(item.status)]]));
}
function renderEvidence(data){
  const facts=get('evidence-stats');clear(facts);
  for(const [labelText,value] of [
    ['Graph revision',data.graphRevision],
    ['Certified bundles',data.summary.storedCertifications],
    ['Recorded releases',data.summary.recordedReleases??0],
    ['Recorded rollbacks',data.summary.recordedRollbacks??0],
    ['Approved records',data.summary.recordedApproved],
    ['Failed/reverted attempts',data.summary.failedAttempts],
    ['Source files',data.sources.length]
  ]){
    facts.append(node('dt','',labelText),node('dd','',value));
  }
}
function populateFilter(data){
  const filter=get('slice-filter');
  const states=[...new Set(data.slices.map(s=>s.state))].sort();
  for(const state of states){
    const option=node('option','',label(state));
    option.value=state;filter.append(option);
  }
}
async function start(){
  try{
    const response=await fetch('./data.json',{cache:'no-store'});
    if(!response.ok)throw new Error('Dashboard snapshot unavailable ('+response.status+'). Run npm run dashboard:build first.');
    const data=await response.json();
    if(data?.schemaVersion!==1||data.readOnly!==true||!data.summary||!Array.isArray(data.slices))throw new Error('Unexpected dashboard data schema');
    snapshot=data;
    get('generated-at').textContent='Generated '+new Date(data.generatedAt).toLocaleString();
    get('mode-label').textContent=label(data.mode);
    renderMetrics(data);renderMilestones(data);renderAlerts(data);renderActive(data);
    renderApprovals(data);renderCertifications(data);renderReleases(data);renderEvidence(data);
    populateFilter(data);renderSlices(data);
    get('slice-search').addEventListener('input',()=>renderSlices(snapshot));
    get('slice-filter').addEventListener('change',()=>renderSlices(snapshot));
  }catch(error){
    const notice=get('load-error');
    notice.hidden=false;
    notice.textContent=error instanceof Error?error.message:'Unable to load dashboard snapshot';
    get('generated-at').textContent='Unavailable';
  }
}
start();
