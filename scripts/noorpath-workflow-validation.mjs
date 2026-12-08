import {runNoorPathPilotScenario} from '../src/noorpath-workflow-validation.mjs';
try{
  const result=runNoorPathPilotScenario();
  console.log(JSON.stringify(result,null,2));
}catch(error){
  console.error('PES v2 end-to-end validation failed: '+error.stack);
  process.exitCode=1;
}
