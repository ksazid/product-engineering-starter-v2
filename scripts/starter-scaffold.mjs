import { generateStarter,inspectStarterPlan } from '../src/starter-scaffold.mjs';
const args=process.argv.slice(2),idx=args.indexOf('--output'),output=idx>=0?args[idx+1]:null;
try {
  if(!output||output.startsWith('--'))throw new Error('Usage: npm run starter:generate -- --output <relative-dir> [--dry-run]');
  console.log(JSON.stringify(args.includes('--dry-run')?inspectStarterPlan(process.cwd(),output):generateStarter(process.cwd(),output),null,2));
}catch(error){console.error('Starter: '+error.message);process.exitCode=1;}
