import fs from 'node:fs';
import { approvalHash, releasePlanHash, transitionApprovalSubject, loadApprovalVerifier } from '../src/approval-ledger.mjs';
const [operation,file,inputPath]=process.argv.slice(2);
try {
  if(operation==='verify') {
    const verifier=loadApprovalVerifier();
    console.log(JSON.stringify({ok:true,project:verifier.project,issuedAt:verifier.issuedAt,expiresAt:verifier.expiresAt,approvalIssued:false},null,2));
  } else if (operation==='transition-hash' && file) {
    const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
    console.log(transitionApprovalSubject(read('planning/plan.json'),read('delivery/current-slice.json').activeSlice,file,inputPath?read(inputPath):{}));
  } else if (['hash','release-plan-hash'].includes(operation)&&file) {
    const value=JSON.parse(fs.readFileSync(file,'utf8'));
    console.log(operation==='hash'?approvalHash(value):releasePlanHash(value));
  } else throw new Error('Usage: approval:ledger -- verify | hash <approval.json> | release-plan-hash <release.json> | transition-hash <state> [gate-input.json]');
} catch(error){console.error('Approval ledger: '+error.message);process.exitCode=1;}
