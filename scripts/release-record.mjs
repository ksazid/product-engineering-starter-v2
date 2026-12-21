import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { approvalHash, loadApprovalVerifier } from '../src/approval-ledger.mjs';
import { verifyReleaseAuthorization, verifyReleaseEvidenceApproval } from '../src/release-authorization.mjs';
import { validateReleaseContract } from '../src/release-controls.mjs';
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
try {
  const [contractFile,bundleFile,evidenceApprovalFile]=process.argv.slice(2);
  if (!contractFile || !bundleFile || !evidenceApprovalFile) throw new Error('Usage: npm run release:record -- <contract.json> <certificate.json> <evidence-approval.json>');
  const config=read('.engineering/pes-v2.json'),contract=read(contractFile),bundle=read(bundleFile);
  const graph=read('state/graph.json'),governance=read('delivery/governance.json'),policy=read(config.certification.policyFile),authority=config.authority;
  const currentCommitSha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
  const verifier=loadApprovalVerifier();
  const verification=verifyReleaseAuthorization({contract,bundle,graph,governance,policy,authority,verifier,currentCommitSha});
  const evidence=validateReleaseContract({contract,certifications:{records:[bundle]},graph,governance,certificationPolicy:policy,authority});
  if(!verification.ok||!evidence.ok)throw new Error([...verification.errors,...evidence.errors].join('; '));
  if(!verifyReleaseEvidenceApproval(contract,read(evidenceApprovalFile),verifier))throw new Error('Independent post-release evidence approval not verified');
  const filename='delivery/releases.json',ledger=read(filename),contractHash=approvalHash(contract);
  if(!Array.isArray(ledger.records))throw new Error('Invalid release ledger');
  if(ledger.records.some(r=>r.id===contract.id))throw new Error('Release ID already recorded; cannot overwrite');
  const current=read('delivery/current-slice.json').activeSlice;
  if(current?.id!==contract.sliceId||current?.state!=='release-pending')throw new Error('Release must match active release-pending slice');
  ledger.records.push({id:contract.id,sliceId:contract.sliceId,status:'released',commitSha:currentCommitSha,certificationBundleId:bundle.bundleId,contractHash,evidenceApprovalVerified:true,recordedAt:new Date().toISOString()});
  const lock=filename+'.lock',temp=filename+'.tmp-'+process.pid;
  const fd=fs.openSync(lock,'wx');
  try {
    // Refuse to overwrite a concurrently edited ledger.
    if(read(filename).records.some(r=>r.id===contract.id)||JSON.stringify(read(filename).records)!==JSON.stringify(ledger.records.slice(0,-1)))throw new Error('Concurrent release ledger edit; retry');
    fs.writeFileSync(temp,JSON.stringify(ledger,null,2)+'\n',{flag:'wx',mode:0o600});
    fs.renameSync(temp,filename);
  } finally {fs.closeSync(fd);if(fs.existsSync(temp))fs.unlinkSync(temp);fs.unlinkSync(lock);}
  console.log(JSON.stringify({recorded:true,releaseId:contract.id,commitSha:currentCommitSha,deploymentPerformed:false}));
} catch(error){console.error('Release recording blocked: '+error.message);process.exitCode=1;}
