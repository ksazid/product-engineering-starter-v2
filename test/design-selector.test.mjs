import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { classifyDesignProduct, buildDesignPickerModel, validateDesignCatalog, renderDesignPicker } from '../src/design-selector.mjs';
import { PRD_HEADINGS,TRD_HEADINGS } from '../src/product-delivery.mjs';

const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
const catalog=JSON.parse(read('design-picker/catalog.json'));
const template=read('design-picker/template.html');
const doc=(title,headings,overrides)=>'# '+title+'\n\nStatus: Approved\n\n'+headings.map(h=>'## '+h+'\n\n'+(overrides[h]??(h==='open decisions'?'None':'Reviewed content'))+'\n\n').join('');
const prd=doc('Team India Cricket',PRD_HEADINGS,{'product objective':'Compact mobile cricket widget for score and fixture updates','functional requirements':'- REQ-CRICKET-001: Show match scores on a mobile home screen'});
const trd=doc('Web architecture',TRD_HEADINGS,{'technology stack':'React and TypeScript web app','modules and data ownership':'Match module implements REQ-CRICKET-001'});
test('catalog source rights and HTTPS restrictions fail closed',()=>{
 assert.ok(validateDesignCatalog(catalog));
 for(const mutate of [
  x=>{x.entries[1].id=x.entries[0].id},
  x=>{x.entries[0].preview='javascript:alert(1)'},
  x=>{x.entries[0].repo=null},
  x=>{x.entries[0].license='unknown'},
  x=>{x.entries.find(e=>e.kind==='inspiration').rights='open-source-code'},
  x=>{x.entries[0].licenseUrl='https://user:password@example.com/'},
  x=>{x.entries[0].categories=['unknown-category']}
 ]){const bad=structuredClone(catalog);mutate(bad);assert.throws(()=>validateDesignCatalog(bad))}
});
test('product classification distinguishes React mobile, native, dashboard, film and unknown stack',()=>{
 const profile=classifyDesignProduct(prd,trd);
 assert.equal(profile.category,'mobile');assert.equal(profile.stack,'react');
 assert.equal(classifyDesignProduct(prd,trd.replace('React and TypeScript web app','SwiftUI and WidgetKit native iOS')).stack,'native');
 assert.equal(classifyDesignProduct('## Product objective\nDashboard monitoring analytics metrics','## Technology stack\nVue').category,'dashboard');
 assert.equal(classifyDesignProduct('## Product objective\nProduce a launch film and animated explainer','## Technology stack\nReact').category,'film');
 assert.deepEqual(classifyDesignProduct('# Draft','# Draft').stack,'unknown');
});
test('approved and draft documents produce proposals only with exact source hashes and no raw documents',()=>{
 const model=buildDesignPickerModel({prd,trd,catalog});
 assert.equal(model.project.sourceStatus,'approved');assert.match(model.project.sourceHashes.prd,/^[a-f0-9]{64}$/);assert.match(model.notice,/No design, scope, implementation or release approval/);
 const draft=buildDesignPickerModel({prd:prd.replace('Status: Approved','Status: Draft'),trd,catalog});
 assert.equal(draft.project.sourceStatus,'draft-or-invalid');assert.notEqual(draft.project.sourceHashes.prd,model.project.sourceHashes.prd);
 assert.ok(!JSON.stringify(model).includes('Reviewed content'));
 assert.equal(Object.hasOwn(model,'approvals'),false);
});
test('generated local picker escapes hostile titles and never injects executable data',()=>{
 const hostile=buildDesignPickerModel({prd:prd.replace('Team India Cricket','</script><img src=x onerror=alert(1)>'),trd,catalog});
 const html=renderDesignPicker(template,hostile);
 assert.ok(!html.includes('</script><img src=x onerror=alert(1)>'));
 const body=html.match(/<script type="application\/json" id="picker-data">([\s\S]*?)<\/script>/)[1];
 assert.equal(JSON.parse(body).project.title,'</script><img src=x onerror=alert(1)>');
 assert.throws(()=>renderDesignPicker('missing data marker',hostile));
 assert.throws(()=>renderDesignPicker('<!-- PES_DESIGN_DATA --><!-- PES_DESIGN_DATA -->',hostile));
 assert.match(html,/connect-src 'none'/);
});

test('review accepts user-owned references as proposals and rejects forged scope or stale docs',async()=>{
 const {reviewDesignProposal}=await import('../src/design-selector.mjs');
 const model=buildDesignPickerModel({prd,trd,catalog});
 const proposal={schemaVersion:1,status:'proposed',approvalGranted:false,implementationPermissionGranted:false,project:model.project,catalogReviewedOn:catalog.reviewedOn,profile:{userCategory:'mobile'},design:{concept:{id:'focus',name:'Score-first',description:'Match status'},primary:{kind:'user-design'},motion:null,notes:''},references:[{kind:'file',name:'mockup.png',type:'image/png',size:1024,sha256:'a'.repeat(64),rights:'owned-or-permission'},{kind:'link',name:'Figma',url:'https://www.figma.com/design/example',rights:'reference-only'}]};
 const good=reviewDesignProposal(proposal,model);
 assert.equal(good.status,'review-required');assert.equal(good.approved,false);assert.equal(good.referenceOnlyCount,1);
 for(const modify of [
  p=>{p.approvalGranted=true},
  p=>{p.implementationPermissionGranted=true},
  p=>{p.project.sourceHashes.trd='0'.repeat(64)},
  p=>{p.references=[]},
  p=>{p.references[0].type='image/svg+xml'},
  p=>{p.references[1].url='javascript:alert(1)'},
  p=>{p.references[0].rights='public-domain'}
 ]){const bad=structuredClone(proposal);modify(bad);assert.throws(()=>reviewDesignProposal(bad,model))}
});
test('review rejects changed catalogue URLs and rights; reports compatibility without installing',async()=>{
 const {reviewDesignProposal}=await import('../src/design-selector.mjs');
 const model=buildDesignPickerModel({prd,trd,catalog});
 const source=catalog.entries.find(x=>x.id==='shadcn');
 const proposal={schemaVersion:1,status:'proposed',approvalGranted:false,implementationPermissionGranted:false,project:model.project,catalogReviewedOn:catalog.reviewedOn,profile:{userCategory:'mobile'},design:{concept:{id:'focus',name:'Score-first',description:'Match status'},primary:source,motion:null,notes:''},references:[]};
 const result=reviewDesignProposal(proposal,model);
 assert.equal(result.sources[0].compatible,true);assert.equal(result.approved,false);
 for(const modify of [p=>{p.design.primary.preview='https://evil.example/'},p=>{p.design.primary.rights='reference-only'},p=>{p.design.motion=source}]) {
  const bad=structuredClone(proposal);modify(bad);assert.throws(()=>reviewDesignProposal(bad,model))
 }
});
