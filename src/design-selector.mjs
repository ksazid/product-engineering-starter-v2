import { createHash } from 'node:crypto';
import { parseSections, validateProductDocuments } from './product-delivery.mjs';

export const categories = ['mobile','dashboard','marketing','commerce','film','general'];
export const stacks = ['react','web','native','unknown'];
const kinds = ['component-library','motion-library','design-skill','video-skill','inspiration'];
const hash = text => createHash('sha256').update(text).digest('hex');
const isHttps = value => {
  try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password; } catch { return false; }
};

export function validateDesignCatalog(catalog) {
  if(catalog?.schemaVersion !== 1 || !/^\d{4}-\d{2}-\d{2}$/.test(catalog.reviewedOn ?? '') || !Array.isArray(catalog.entries) || !catalog.entries.length) throw new Error('Invalid design catalog');
  const ids = new Set();
  for(const item of catalog.entries) {
    if(!/^[a-z0-9-]+$/.test(item.id??'') || ids.has(item.id)) throw new Error('Duplicate or invalid design catalog ID');
    ids.add(item.id);
    if(!['name','license','scope','summary'].every(key => typeof item[key] === 'string' && item[key].trim()) || !kinds.includes(item.kind) || !['dashboard','mobile','motion','editorial'].includes(item.specimen)) throw new Error('Incomplete design catalog entry: ' + item.id);
    if(!isHttps(item.preview) || !isHttps(item.licenseUrl) || (item.repo !== null && !isHttps(item.repo))) throw new Error('Invalid HTTPS catalog URL: ' + item.id);
    if(!['open-source-code','reference-only'].includes(item.rights) || (item.rights === 'open-source-code' && (!item.repo || !/^MIT(?:\s|$)/.test(item.license)))) throw new Error('Unreviewed source rights: ' + item.id);
    if(item.kind === 'inspiration' && item.rights !== 'reference-only') throw new Error('An inspiration gallery cannot be treated as reusable code');
    if(!Array.isArray(item.categories) || !item.categories.length || !item.categories.every(c=>categories.includes(c)) || !Array.isArray(item.stacks) || !item.stacks.length || !item.stacks.every(s=>stacks.includes(s))) throw new Error('Invalid catalog classification: ' + item.id);
  }
  return catalog;
}
const sections = text => { try { return parseSections(text); } catch { return new Map(); } };
const matchCount = (str,re) => (str.match(re) || []).length;

export function classifyDesignProduct(prd,trd) {
  const product=sections(prd), technical=sections(trd);
  const scope=['product objective','core journeys','functional requirements','target users','release scope'].map(k=>product.get(k)??'').join(' ').toLowerCase();
  const tech=['architecture','technology stack'].map(k=>technical.get(k)??'').join(' ').toLowerCase();
  const profiles=[
    ['mobile',/\b(?:mobile|iphone|android|smartphone|widget|home screen|pwa|phone|mobile-first)\b/g],
    ['dashboard',/\b(?:dashboard|analytics|metrics|reporting|data table|monitoring|admin|score|tracker)\b/g],
    ['marketing',/\b(?:landing page|marketing site|portfolio|brand site|hero section|promotional)\b/g],
    ['commerce',/\b(?:e-commerce|ecommerce|shopping cart|storefront|checkout|product catalogue|shopping)\b/g],
    ['film',/\b(?:launch film|motion film|video production|animated explainer|render video|storyboard|showreel)\b/g]
  ].map(([category,re])=>({category,matches:matchCount(scope,re)})).sort((a,b)=>b.matches-a.matches);
  const stack=/\b(?:react|next\.?js|nextjs)\b/.test(tech)?'react':/\b(?:swiftui|widgetkit|swift|native ios|kotlin|jetpack compose)\b/.test(tech)?'native':/\b(?:html|vue|svelte|web app|tailwind|angular|javascript|css)\b/.test(tech)?'web':'unknown';
  const category=profiles[0].matches ? profiles[0].category : 'general';
  return {category,stack,signals:profiles.filter(x=>x.matches>0),method:'keyword-heuristic; user may override product category for exploration only'};
}

export function buildDesignPickerModel({prd,trd,catalog}) {
  validateDesignCatalog(catalog);
  const intake=validateProductDocuments(prd,trd);
  const profile=classifyDesignProduct(prd,trd);
  const title=(prd.match(/^#\s+(.+)$/m)?.[1]??'Untitled product').slice(0,120);
  return {schemaVersion:1,project:{title,sourceStatus:intake.approved?'approved':'draft-or-invalid',sourceHashes:{prd:hash(prd),trd:hash(trd)}},profile,catalog:structuredClone(catalog),notice:'Exploration only. No design, scope, implementation or release approval.'};
}
export function renderDesignPicker(template,model) {
  const marker='<!-- PES_DESIGN_DATA -->';
  if(template.split(marker).length!==2) throw new Error('Design picker template requires exactly one data marker');
  // Encode data inside an inert script; never make filenames, document titles or URLs executable.
  const safe=JSON.stringify(model).replace(/[<>&]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
  return template.replace(marker,()=>'<script type="application/json" id="picker-data">'+safe+'</script>');
}

export function reviewDesignProposal(proposal,model) {
  const fail=message=>{throw new Error(message)};
  const nonempty=(v,max=1600)=>typeof v==='string'&&v.trim()&&v.length<=max;
  if(proposal?.schemaVersion!==1||proposal.status!=='proposed'||proposal.approvalGranted!==false||proposal.implementationPermissionGranted!==false) fail('Only an unsigned design proposal is accepted; no approval may be asserted');
  if(proposal.project?.sourceHashes?.prd!==model.project.sourceHashes.prd||proposal.project?.sourceHashes?.trd!==model.project.sourceHashes.trd||proposal.project?.title!==model.project.title) fail('Design proposal source documents changed; regenerate and review');
  if(proposal.catalogReviewedOn!==model.catalog.reviewedOn||!categories.includes(proposal.profile?.userCategory)) fail('Design catalog or classification is stale or invalid');
  if(!nonempty(proposal.design?.concept?.id,40)||!nonempty(proposal.design?.concept?.name,120)||!nonempty(proposal.design?.concept?.description,400)||typeof proposal.design?.notes!=='string'||proposal.design.notes.length>1600) fail('Missing or invalid layout or notes');
  const references=proposal.references;
  if(!Array.isArray(references)||references.length>5) fail('Invalid reference collection');
  for(const ref of references) {
    if(!['file','link'].includes(ref.kind)||!nonempty(ref.name,1600)||!['reference-only','owned-or-permission'].includes(ref.rights)) fail('Invalid user reference or rights declaration');
    if(ref.kind==='link'&&!isHttps(ref.url)) fail('Invalid HTTPS reference');
    if(ref.kind==='file'&&(!['image/png','image/jpeg','image/webp','image/gif','video/mp4','video/webm'].includes(ref.type)||!Number.isInteger(ref.size)||ref.size<1||ref.size>15*1024*1024||!(ref.sha256===null||/^[a-f0-9]{64}$/.test(ref.sha256??'')))) fail('Invalid local file metadata');
  }
  const sources=[];
  function checkSource(source,role) {
    const entry=model.catalog.entries.find(x=>x.id===source?.id);
    if(!entry) fail('Unknown '+role+' source');
    for(const field of ['name','kind','rights','license','scope','preview','repo','licenseUrl']) if(source[field]!==entry[field]) fail('Changed '+role+' source metadata; regenerate the proposal');
    if(role==='motion'&&entry.kind!=='motion-library') fail('Optional motion must be a motion library');
    sources.push({role,id:entry.id,name:entry.name,rights:entry.rights,compatible:model.profile.stack!=='unknown'&&entry.stacks.includes(model.profile.stack)});
  }
  if(proposal.design.primary?.kind==='user-design') {if(!references.length) fail('User design requires a reference');}
  else checkSource(proposal.design.primary,'primary');
  if(proposal.design.motion!==null) checkSource(proposal.design.motion,'motion');
  return {status:'review-required',approved:false,implementationPermissionGranted:false,sourceDocumentsApproved:model.project.sourceStatus==='approved',sources,userReferenceCount:references.length,referenceOnlyCount:references.filter(r=>r.rights==='reference-only').length,fingerprintsMissing:references.filter(r=>r.kind==='file'&&!r.sha256).length,next:'Review original assets, licence, exact upstream revisions, compatibility and final mockups. Record the human-approved design in product/DESIGN.md; use existing PES2 lifecycle gates.'};
}
