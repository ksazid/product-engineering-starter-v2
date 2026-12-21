import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { loadApprovalVerifier } from '../src/approval-ledger.mjs';
import { verifyReleaseAuthorization } from '../src/release-authorization.mjs';
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
try {
  const [contractFile,bundleFile]=process.argv.slice(2);
  if (!contractFile || !bundleFile) throw new Error('Usage: npm run release:verify-approvals -- <contract.json> <certificate.json>');
  const config=read('.engineering/pes-v2.json');
  const result=verifyReleaseAuthorization({contract:read(contractFile),bundle:read(bundleFile),
    graph:read('state/graph.json'),governance:read('delivery/governance.json'),policy:read(config.certification.policyFile),authority:config.authority,
    verifier:loadApprovalVerifier(),currentCommitSha:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()});
  console.log(JSON.stringify(result,null,2));
  process.exitCode=result.ok?0:1;
} catch(error){console.error('Release approval gate blocked: '+error.message);process.exitCode=1;}
