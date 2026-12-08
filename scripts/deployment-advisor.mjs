import fs from 'node:fs';
import { adviseDeployment } from '../src/deployment-advisor.mjs';
const arg=process.argv.indexOf('--profile');
const file=arg>=0 ? process.argv[arg+1] : 'deployment/PROFILE.json';
try {
  if(!file || file.startsWith('--')) throw new Error('Expected --profile <JSON file>');
  const profile=JSON.parse(fs.readFileSync(file,'utf8'));
  const result=adviseDeployment(profile);
  console.log(JSON.stringify(result,null,2));
  if(!result.ok) process.exitCode=1;
} catch(error){console.error('Deployment advisor: '+error.message);process.exitCode=1;}
