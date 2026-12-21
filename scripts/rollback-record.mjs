import fs from 'node:fs';
import {approvalHash,loadApprovalVerifier} from '../src/approval-ledger.mjs';
import {validateRollbackContract} from '../src/release-controls.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
try {
  const [file,approvalFile]=process.argv.slice(2);
  if(!file||!approvalFile)throw new Error('Usage: npm run rollback:record -- <rollback.json> <approval.json>');
  const rollback=read(file),approval=read(approvalFile),releases=read('delivery/releases.json');
  const structural=validateRollbackContract({rollback,releases});
  if(!structural.ok)throw new Error(structural.errors.join('; '));
  const release=releases.records.find(r=>r.id===rollback.releaseId&&r.status==='released');
  const current=read('delivery/current-slice.json').activeSlice;
  if(!current||current.id!==release.sliceId)throw new Error('Rollback must match active slice and original release');
  const subjectHash=approvalHash(rollback), verifier=loadApprovalVerifier();
  if(approval.actorId!==rollback.initiatedBy || !verifier.verify(approval,{type:'rollback',scopeId:release.sliceId,commitSha:release.commitSha,subjectHash}))throw new Error('Independent rollback approval not verified');
  const filename='delivery/rollbacks.json',lock=filename+'.lock',temp=filename+'.tmp-'+process.pid;
  const fd=fs.openSync(lock,'wx');
  try {
    const ledger=read(filename);
    if(!Array.isArray(ledger.records)||ledger.records.some(r=>r.id===rollback.id||r.releaseId===rollback.releaseId))throw new Error('Existing rollback or invalid registry');
    ledger.records.push({id:rollback.id,releaseId:release.id,sliceId:release.sliceId,status:'rolled-back',commitSha:release.commitSha,contractHash:subjectHash,recordedAt:new Date().toISOString()});
    fs.writeFileSync(temp,JSON.stringify(ledger,null,2)+'\n',{flag:'wx',mode:0o600});fs.renameSync(temp,filename);
  }finally{fs.closeSync(fd);if(fs.existsSync(temp))fs.unlinkSync(temp);fs.unlinkSync(lock);}
  console.log(JSON.stringify({recorded:true,rollbackId:rollback.id,deploymentPerformed:false}));
}catch(error){console.error('Rollback recording blocked: '+error.message);process.exitCode=1;}
