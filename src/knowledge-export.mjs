import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
export const KNOWLEDGE_SOURCES=Object.freeze([
  'README.md','AGENTS.md','CONTRIBUTING.md','docs/PES-V2-DESIGN.md',
  'docs/P0-PRODUCT-DELIVERY.md','docs/VS-05-PES-GATE-INTEGRATION.md',
  'docs/VS-06-CERTIFICATION.md','docs/MIGRATION-FROM-V1.md','docs/ENGINEERING-WORKFLOW.md','docs/APPROVALS-AND-RELEASE.md','docs/PARITY-BENCHMARK.md'
]);
const SHA=data=>createHash('sha256').update(data).digest('hex');
export function buildKnowledgeManifest(root,{generatedAt=new Date().toISOString()}={}) {
  const workspace=fs.realpathSync(root),sources=[];
  for(const name of KNOWLEDGE_SOURCES) {
    const file=path.resolve(workspace,name);
    if(!fs.existsSync(file))continue;
    const real=fs.realpathSync(file);
    if(!real.startsWith(workspace+path.sep))throw new Error('Curated source escapes workspace: '+name);
    const stat=fs.statSync(real);
    if(!stat.isFile()||stat.size>1024*1024)throw new Error('Source exceeds safe knowledge export limit: '+name);
    const content=fs.readFileSync(real);
    sources.push({path:name,sha256:SHA(content),bytes:content.length});
  }
  return {schemaVersion:1,generatedAt,authoritative:false,
    notice:'Review selected content before sharing with NotebookLM or any third party; repository documents remain authoritative.',
    sources};
}
export function exportKnowledge(root,output='dist/knowledge') {
  const workspace=fs.realpathSync(root),destination=path.resolve(workspace,output);
  if(!destination.startsWith(workspace+path.sep)||destination===workspace)
    throw new Error('Knowledge export must stay within workspace');
  if(fs.existsSync(destination))throw new Error('Knowledge output already exists; review or remove it explicitly before regenerating');
  const manifest=buildKnowledgeManifest(root);
  if(!manifest.sources.length)throw new Error('No approved knowledge sources found');
  const parent=path.dirname(destination);
  fs.mkdirSync(parent,{recursive:true});
  if(fs.realpathSync(parent)!==path.resolve(parent))throw new Error('Knowledge output parent is a symlink');
  const tmp=fs.mkdtempSync(path.join(parent,'.knowledge-'));let completed=false;
  try{
    for(const item of manifest.sources){
      const target=path.join(tmp,item.path);
      fs.mkdirSync(path.dirname(target),{recursive:true});
      fs.copyFileSync(path.join(workspace,item.path),target);
    }
    fs.writeFileSync(path.join(tmp,'SOURCE-MANIFEST.json'),JSON.stringify(manifest,null,2)+'\n');
    fs.writeFileSync(path.join(tmp,'START-HERE.md'),'# PES v2 Knowledge Bundle\n\n'+manifest.notice+'\n\nOffline export. No external service has received these files.\n');
    fs.renameSync(tmp,destination);completed=true;
    return {exported:true,destination,files:manifest.sources.length,uploaded:false};
  }finally{if(!completed)fs.rmSync(tmp,{recursive:true,force:true});}
}
export function probeOptionalCommand(command,args=['--version']) {
  if(command!=='mempalace')throw new Error('Unsupported optional command');
  const result=spawnSync(command,args,{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:5000});
  return {available:!result.error&&result.status===0,required:false,
    message:result.error?.code==='ENOENT'?'Optional MemPalace not installed':result.status===0?'MemPalace installed; index nothing until reviewed':'MemPalace probe failed; inspect local installation'};
}
