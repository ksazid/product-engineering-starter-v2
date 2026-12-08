import fs from 'node:fs';
import { validateReleaseContract, validateRollbackContract } from '../src/release-controls.mjs';
const [kind,file]=process.argv.slice(2);
const read=name=>JSON.parse(fs.readFileSync(name,'utf8'));
try {
  if(!file||!['release','rollback'].includes(kind))throw new Error('Usage: release|rollback <contract.json>');
  let result;
  if(kind==='release')result=validateReleaseContract({
    contract:read(file),certifications:read('state/certifications.json'),
    graph:read('state/graph.json'),governance:read('delivery/governance.json'),
    certificationPolicy:read('delivery/certification-policy.json'),
    authority:read('.engineering/pes-v2.json').authority
  });
  else result=validateRollbackContract({rollback:read(file),releases:read('delivery/releases.json')});
  console.log(JSON.stringify(result,null,2));
  if(!result.ok)process.exitCode=1;
} catch(error) {console.error('Release/rollback gate blocked: '+error.message);process.exitCode=1;}
