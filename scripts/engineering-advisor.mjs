import fs from 'node:fs';
import {adviseEngineering,planDeliveryGraph} from '../src/engineering-advisor.mjs';
import {routeJerryProduct,validateJerryProductVerdict} from '../src/jerry-product.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const maybe=p=>fs.existsSync(p)?read(p):null;
try {
  const [operation,...args]=process.argv.slice(2);
  const config=read('.engineering/pes-v2.json'),current=read('delivery/current-slice.json');
  let result;
  if(operation==='advise') result=adviseEngineering({config,current,plan:maybe('planning/plan.json'),graph:read('state/graph.json'),runs:read('state/ratchet-runs.json'),paths:args});
  else if(operation==='graph') {
    const input=args[0]?read(args[0]):{};
    result=planDeliveryGraph({config,slice:current.activeSlice,paths:input.paths??[],requestedSpecialists:input.specialists??[],reviewCycles:input.reviewCycles??1});
  } else if(operation==='profile') result={mode:config.mode,budgets:config.budgets,jerryProduct:config.jerryProduct,multiAgent:config.multiAgent,approvalGranted:false};
  else if(operation==='jerry-route') result=routeJerryProduct(config,args[0]?read(args[0]):{});
  else if(operation==='jerry-verdict') result={valid:validateJerryProductVerdict(read(args[0])),approvalGranted:false};
  else if(operation==='status') result={mode:config.mode,activeSlice:current.activeSlice,plan:maybe('planning/plan.json')?.status??'not-generated',certifications:read('state/certifications.json').records.length,releases:read('delivery/releases.json').records.length};
  else throw new Error('Usage: advise [paths...] | graph [input.json] | profile | status | jerry-route [signals.json] | jerry-verdict report.json');
  console.log(JSON.stringify(result,null,2));
} catch(error){console.error('Engineering advisor: '+error.message);process.exitCode=1;}
